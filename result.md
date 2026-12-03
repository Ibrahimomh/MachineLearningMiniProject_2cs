# Association Rule Mining — Methods & Results (`badis`)

This document summarizes the **methods**, **validation strategy**, and **empirical results** from the association-rule mining notebooks:
- **Baseline Model (v1):** `notebooks/07_association_rule_mining.ipynb`
- **Enhanced Model (v2):** `notebooks/08_enhanced_association_model.ipynb`

---

## 1. Methods Used

### 1.1 Two-Database Transaction Design (Zero Leakage)
Using the parent-deduplicated outputs from Step 06 (`data/processed_association/`):
- **Chemistry Database (`assoc_db_structure.npz`, `54,949 × 276`):** Contains only structural and physicochemical items (`FG:` functional groups/kinase motifs, `RING:` ring systems, `PROP:` descriptor bins) across all parent compounds.
- **Chemistry + Biology Database (`assoc_db_bio.npz`, `35,263 × 981`):** Adds biological items (`TARGET:`, `POTENCY:`, `BREADTH:`, `ASSAY:`, `MOA:`, `ACTION:`, `DIS:`, `STATUS:`, `PHASE:`) for annotated compounds. Rules are constrained to **Chemistry → Biology** (`antecedents` purely in `FG:/RING:/PROP:`).

### 1.2 Fast Exact Sparse Itemset Mining
- Implemented `mine_frequent_itemsets` using SciPy sparse matrix multiplication (`X.T @ X`) and bitwise column intersections (`max_len <= 3`), producing exact support counts in `< 1–9s` and feeding directly into `mlxtend.frequent_patterns.association_rules`.

### 1.3 Assay-Aware Target Evaluation (`assoc_tested_kinases.npz`)
- Because an untested molecule has `TARGET:* = False`, ordinary confidence treats untested compounds as negatives.
- For `TARGET:` rules, **tested confidence (`conf_tested`)** and **tested lift (`lift_tested`)** are computed strictly over molecules **actually measured on that kinase** (`X_tested`, `35,263 × 382`).

### 1.4 Trivial & Redundant Rule Filtering
- **Trivial implication removal (`drop_trivial`):** Removes rules already implied by built-in structural/property relationships in `assoc_item_implications.csv`.
- **Redundant sub-rule pruning (`prune_redundant_rules`, v2):** Drops $A \cup \{x\} \Rightarrow C$ whenever a simpler subset $A \Rightarrow C$ already achieves $\ge \text{lift} - 0.10$.

### 1.5 Scaffold Debiasing & Statistical Validation
- **Scaffold diversity:** Tracks `n_scaffolds`, `top_scaffold_share`, and `weighted_support` ($1 / \text{scaffold\_group\_size}$) to detect rules driven by a single medicinal-chemistry series.
- **Multiple-testing correction:** 2×2 Fisher's exact test (one-sided `greater`) with Benjamini-Hochberg FDR correction (`q_value < 0.05`).
- **80/20 Scaffold-Grouped Hold-Out:** `GroupShuffleSplit` on `murcko_scaffold` (`random_state=42`) ensures no chemical scaffold appears in both training and test sets.

### 1.6 v2 Enhancements (`08_enhanced_association_model.ipynb`)
1. **Population-Specific Mining:** Mines `DIS:/PHASE:/STATUS:` within `has_indication` (`n = 445`) and `MOA:/ACTION:` within `has_mechanism` (`n = 422`) so clinical/mechanism rules are not diluted by ~35k assay-only rows.
2. **Per-Kinase Tested-Subset Mining:** Mines structural motifs directly inside each eligible kinase's tested subset (`136` kinases with `n_tested >= 100`, `n_potent >= 10`, `n_non_potent >= 20`).
3. **Multi-Rule Scoring Ensemble (CBA-style):** Combines significant, non-redundant `Structure -> POTENCY:best_pchembl>=8` rules using $\sum \log(\text{lift}_r) \cdot \text{conf}_r$ and evaluates ROC-AUC, PR-AUC, and accuracy on unseen scaffolds.
4. **RDKit 2D Motif Rendering:** Joins `assoc_items_catalog.csv` (`detail` SMARTS/SMILES) and renders 2D substructures with `rdkit.Chem.Draw`.

---

## 2. Results Summary

### 2.1 Baseline Model (v1 — `07_association_rule_mining.ipynb`)

#### Chemistry Rules (`assoc_db_structure.npz`, `min_support = 0.05`, `lift >= 1.5`)
- **Mined:** `2,526` frequent itemsets → `1,668` raw rules → **`1,526` non-trivial rules**.
- **80/20 Scaffold Hold-Out (`1,525` rules evaluated on `10,960` unseen molecules):**
  - **Overall Accuracy:** mean `75.21%` (median `74.79%`, max `99.63%`)
  - **Balanced Accuracy:** mean `66.44%` (median `62.15%`, max `99.80%`)
  - **Rule Precision (`test_confidence`):** mean `42.34%` (median `37.59%`, max `100.00%`)
  - **Generalization:** `100.0%` of rules retained `test_lift >= 1.2` (mean `test_lift = 2.68`).

#### Structure → Biology Rules (`assoc_db_bio.npz`, `min_support = 0.02`, `lift >= 1.5`)
- **Mined & Validated:** **`180` non-trivial rules**, with **`180 / 180` significant** at BH FDR `q < 0.05`.
- **80/20 Scaffold Hold-Out (`194` train rules evaluated on `6,926` unseen molecules):**
  - **Overall Accuracy:** mean `72.71%` (median `74.80%`, max `87.28%`)
  - **Balanced Accuracy:** mean `56.71%` (median `54.15%`, max `75.13%`)
  - **Rule Precision (`test_confidence`):** mean `24.74%` (median `31.19%`, max `55.73%`)
  - **Generalization:** `95.9%` retained `test_lift >= 1.2` (`r = 0.872` for lift, `r = 0.962` for confidence).
- **Tested-Kinase `TARGET:` Evaluation:** `56` `TARGET:` rules (`51` with `n_tested >= 10` and `lift_tested > 1`); mean `conf_tested = 90.8%` (median `92.7%`, max `99.1%`), vs. `8.3%` ordinary confidence.

---

### 2.2 Enhanced Model (v2 — `08_enhanced_association_model.ipynb`)

| Component | v1 Baseline | v2 Enhanced |
| :--- | :--- | :--- |
| **`DIS:` & `MOA:` Rules** | `0` rules | **`383`** `DIS/PHASE/STATUS` rules (`n=445`) + **`38`** `MOA/ACTION` rules (`n=422`), `q < 0.05` |
| **`TARGET:` Rules (Tested-Subset)** | `51` rules (max `lift_tested = 1.23`) | **`8,014`** rules across `136` kinases (max `lift_tested = 4.04`, `q < 0.05`) |
| **Redundant Pruning (`POTENCY >= 8`)** | None | `452` → **`314`** non-redundant FDR-significant rules (`-30.5%`) |
| **Unseen-Scaffold `POTENCY >= 8` Prediction** | Balanced Acc: `51.86%`, Recall: `4.84%` (single rule) | Balanced Acc: **`63.14%`**, Recall: **`66.02%`**, **ROC-AUC: `0.6832`**, **PR-AUC: `0.4189`** (vs. `23.0%` baseline) |
| **Top-10% Ensemble Score Tier** | — | **`51.2%`** precision on unseen scaffolds (`n = 693`) |

#### Notable v2 Rule Examples
- **MOA:** `FG:anilino_heteroaryl + FG:aryl_ether -> MOA:Receptor protein-tyrosine kinase erbB-2 inhibitor` (`lift = 4.61`, `q = 4.26e-7`)
- **Disease:** `PROP:hba<=4 + PROP:rtb=4-5 -> DIS:multiple myeloma` (`conf = 42.4%`, `lift = 2.86`, `q = 2.76e-3`)
- **Selective Kinase:** `PROP:mol_weight>550 + PROP:rtb>=8 -> TARGET:Serine/threonine-protein kinase PAK 1` (`conf_tested = 80.0%`, `lift_tested = 3.48`, `q = 3.71e-4`)
- **Potency:** `FG:phenol + RING:c1ccc2ncccc2c1 -> POTENCY:best_pchembl>=8` (`conf = 60.5%`, `lift = 2.75`, `q = 1.10e-76`)

---

## 3. Generated Reports (`data/reports/`)
- `data/reports/assoc_rules_structure_clean.csv` — v1 non-trivial chemistry rules
- `data/reports/assoc_rules_structure_to_bio_validated.csv` — v1 FDR-validated structure → biology rules
- `data/reports/assoc_rules_target_tested.csv` — v1 `TARGET:` rules with tested-kinase metrics
- `data/reports/assoc_v2_dis_moa_rules.csv` — v2 disease, clinical phase, and MOA rules
- `data/reports/assoc_v2_target_tested_rules.csv` — v2 per-kinase tested-subset `TARGET:` rules
- `data/reports/assoc_v2_potency_ensemble_rules.csv` — v2 pruned, FDR-significant `POTENCY >= 8` ensemble rules
