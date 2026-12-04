# Association rules inside Ward families: method documentation

**DrugScope AI, association model 2 of 2.** This document records what the notebook
`notebooks/09_association_clusters_and_repurposing.ipynb` does, why, what it produced, and what its limits are.
Every number below comes from the real dataset (54,949 parent compounds, 35,263 with biology data).

---

## 1. Goal

The first association model mines rules over all molecules at once. This model mines rules **separately inside each
chemical family** found by the Ward clustering, so that the biology that defines each family becomes visible. The rules
are then used, together with the nearest-neighbour hypotheses, to build a table of **repurposing leads**
(project document, Section 8), and are tested on unseen scaffolds.

| | First model | This model |
| :--- | :--- | :--- |
| Where rules are mined | all molecules together | inside each of the 24 good Ward families |
| Algorithm | own exact sparse itemset miner + `mlxtend` rules | FP-Growth (`mlxtend`) |
| Main output | rules, statistics, hold-out accuracy | rules per family, distinct findings, leads table |

Apriori and FP-Growth return the **same frequent patterns** for the same thresholds; FP-Growth only gets there faster
by reading the data once and storing it in a compact tree. The difference between the two models is therefore not the
algorithm but **where** the rules are mined.

---

## 2. Inputs

| File | Content |
| :--- | :--- |
| `data/processed_association/assoc_db_bio.npz` | baskets: 35,263 molecules x 981 facts (chemistry and biology) |
| `data/processed_association/assoc_db_structure.npz` | baskets: 54,949 molecules x 276 chemistry facts |
| `data/processed_association/assoc_items_catalog.csv` | names and types of the 1,866 facts (981 are columns of the bio table) |
| `data/processed_association/assoc_parents.csv` | one row per parent molecule, with row numbers into both tables |
| `data/processed_association/assoc_tested_kinases.npz` | which molecule was measured on which kinase |
| `data/results/clustering/ward/ward_labels.csv` | Ward family of every molecule and the leftover flag |
| `data/results/clustering/hdbscan/repurposing_hypotheses_knn_top.csv` | 500 hypotheses: candidate molecule similar to a known drug |
| `data/reports/assoc_v2_*.csv` | rule files of the first model (used only in the comparison) |

Facts have a type: `FG:` functional group, `RING:` ring system, `PROP:` property range, `TARGET:` potent on a kinase,
`DIS:` disease, `MOA:` mechanism, `POTENCY:`, `BREADTH:`, `PHASE:`. Rules are only allowed to go
**chemistry -> biology**, so biology is never predicted from biology.

---

## 3. Method

### 3.1 Choosing the families
The Ward clustering gives 30 families. Six of them (0, 1, 2, 3, 7, 9, 45% of the molecules) are flagged as loose
"leftovers": their molecules are barely more similar than random ones. They are skipped. The 24 good families hold
21,396 molecules with biology data (smallest family 287, largest 2,261).

### 3.2 Mining inside a family
For every good family:
1. take the baskets of its molecules;
2. run FP-Growth with `max_len = 3` and `min_support = max(0.05, 20 / family size)`, so a rule is always backed by at
   least 20 molecules;
3. build rules with `lift >= 1.5`;
4. keep only chemistry -> biology rules.

### 3.3 Collapsing repeated rules into findings
Many rules end in the same biological result and describe the same molecules in different words. Rules are grouped by
their consequent, and each group is kept as one **finding**: the strongest rule, its best chemistry, and the number of
rules in the group. Example, family 5: 402 rules collapse to 10 findings, and 240 of the rules are about one kinase
(LRRK2). The number of rules in a finding counts variants, not independent confirmations.

### 3.4 The repurposing leads table
Starting from the 500 hypotheses ("candidate X is very similar to known drug D used for illness C"):
1. attach the Ward family of the candidate and of the drug (96% are in the same family);
2. keep hypotheses whose candidate is in a good family (331);
3. look for a **shared rule**: a rule of that family ending in a kinase, whose chemistry is present in both the
   candidate and the drug, and where the drug is recorded as potent on that kinase;
4. check the candidate on that kinase using the tested-kinase table: *tested and potent*, *not tested*, or
   *tested and not potent*;
5. keep the first two, merge rows with the same candidate and drug, and add the limits of the evidence.

Tier **A**: the candidate has a recorded potency on the shared target. Tier **B**: the candidate was never measured on it,
so the lead is a prediction to test. Hypotheses where the candidate was measured and is not potent are dropped
(evidence against).

### 3.5 Side check: do the rules predict?
- molecules split 80/20 **by Murcko scaffold** (`GroupShuffleSplit`, `random_state = 42`), so no scaffold is on both
  sides: 17,038 training and 4,358 test molecules;
- rules are mined **on the training molecules only**, with the consequent `POTENCY:best_pchembl>=8`;
- each rule becomes a yes/no column (does the molecule match it?);
- compared: a simple rule score (sum of log(lift) x confidence), Random Forest (and XGBoost, when it can load) on the rule columns, the same
  with global rules (no families), and Random Forest on the raw chemistry facts as a reference.

---

## 4. Results

### 4.1 Rules and findings
| Measure | Value |
| :--- | ---: |
| Good families used | 24 |
| Chemistry -> biology rules | 7,382 |
| Distinct findings (after collapsing) | 317 |
| Runtime for all 24 families | about 6 s |

Strong, specific links appear that global mining hides, for example B-raf in family 10 (lift 14.3), Src in family 19
(lift 13.4) and Nek1 in family 4 (lift 11.4).

### 4.2 Leads
| Step | Count |
| :--- | ---: |
| Hypotheses | 500 |
| Candidate in a good family | 331 |
| Shared rule target, candidate measured and potent | 138 |
| Shared rule target, candidate not measured | 86 |
| Candidate measured and not potent (dropped) | 17 |
| No shared target (dropped) | 90 |
| **Leads after merging** | **59** (37 tier A, 22 tier B) |

### 4.3 Side check (unseen scaffolds, potent share in the test set 0.208)
| Model | ROC-AUC | PR-AUC |
| :--- | ---: | ---: |
| Rule score, per-family rules (877 rules) | 0.617 | 0.376 |
| Rule score, global rules (166 rules) | 0.706 | 0.404 |
| Random Forest on per-family rules | 0.752 | 0.500 |
| Random Forest on global rules | 0.791 | 0.579 |
| Random Forest on raw chemistry (reference) | 0.861 | 0.660 |

These are the values in `side_check_scores.csv`. XGBoost is part of the notebook but was skipped in this run
because its system library (`libomp`) was not installed; when it runs it gives about the same scores as Random Forest
(0.745 on per-family rules and 0.796 on global rules in a test run). Scores can differ by about 0.002 between machines
because of library versions and thread order.

### 4.4 What to conclude
- Mining inside families does **not** predict potency better than global rules.
- The rules carry real information (Random Forest beats the plain score), but they compress the chemistry
  and lose some of it (raw chemistry is better). What the rules give in return is readability.
- The value of per-family mining is different: it finds family-specific links between a chemical family and a kinase
  (strong in 43 different kinases, against 4 in the first model; the two use different lift measures, so this is
  indicative), and these links are the evidence behind the leads.

---

## 5. Outputs

Written to `data/results/association_by_family/`:

| File | Content |
| :--- | :--- |
| `rules_by_family.csv` | every rule: family, if, then, number of molecules, support, confidence, lift |
| `findings_by_family.csv` | one row per distinct finding |
| `leads_table.csv` | the repurposing leads with their evidence and limits |
| `side_check_scores.csv` | ROC-AUC and PR-AUC of the side check |
| `comparison_with_first_model.csv` | measures of both association models |

---

## 6. Limitations

1. Similarity does not prove the same activity. A lead is a research question, not a treatment.
2. Disease data is very sparse: the candidates have no documented indication in this dataset, so "different
   indication" really means "none documented".
3. Many candidates are close analogs of the drug (same chemical series), so several leads describe one series.
4. A rule is a pattern in the data, not a measured mechanism, and rules in one finding overlap on the same molecules.
5. Only 24 of the 30 Ward families are used; the 6 loose ones are excluded.
6. Rules inside a family are mined on a few hundred to a few thousand molecules, with a minimum of 20 per rule, so some
   rules may be chance. Treat low-support rules as hints.
7. The comparison with the first model is indicative: the kinase rules use different lift measures, and its published
   ROC-AUC (0.6832) was measured on a different population and split. The fair comparison is the one run on the same
   split in the side check.

---

## 7. How to run

**Packages:** `pandas`, `numpy`, `scipy`, `scikit-learn`, `mlxtend`; `xgboost` is optional (the notebook skips it
if it cannot load; on a Mac it needs `libomp`).

1. Open `notebooks/09_association_clusters_and_repurposing.ipynb` from the repo; the first cell finds the `data` folder
   by itself.
2. Run the cells from top to bottom. It takes about 30 seconds.
3. The result files are written to `data/results/association_by_family/`.

**Knobs that matter:**

| Setting | Default | Effect |
| :--- | :--- | :--- |
| `min_molecules` | 20 | minimum number of molecules behind a rule |
| `min_support` | 0.05 | minimum share of the family for a pattern |
| `min_lift` | 1.5 | minimum lift of a rule |
| `max_len` | 3 | maximum number of facts in a pattern |
| `random_state` | 42 | split and models, for reproducible results |
