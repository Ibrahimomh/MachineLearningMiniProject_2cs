# Report section: association rules inside cluster families (second association model)

## Goal
Find which chemical features go with which kinase, disease and potency, separately inside each chemical family, and use those rules to suggest drug repurposing leads.

## Method
1. **Data.** 35,263 molecules; each is a transaction of 981 facts (chemistry: functional groups, rings, properties; biology: target kinase, disease, mechanism, potency, breadth, phase).
2. **Families.** The 30 Ward families; the 6 leftover families (0, 1, 2, 3, 7, 9; 45% of molecules) are too mixed and are skipped, leaving 24. HDBSCAN clusters (median 35 molecules) are too small to mine.
3. **Mining.** FP-Growth inside each family (min 20 molecules, support >= 0.05, lift >= 1.5, rules up to 3 items, chemistry -> biology only): 7,382 rules.
4. **Findings.** Rules that point to the same consequent are grouped: 317 findings.
5. **Leads.** The 500 kNN repurposing hypotheses are kept only if a candidate and the known drug share a family rule and the known drug is potent on the target: 59 leads (37 tier A: candidate measured and potent; 22 tier B: never measured).
6. **Side check.** Rules mined on training molecules only; molecules split by Murcko scaffold; Random Forest (and XGBoost where available) predicts potency from rule matches.

## Results
- 43 kinases have a strong rule (lift >= 3), against 4 for the first (global) model.
- Potency prediction ROC-AUC: rule score per-family 0.617, global 0.706; Random Forest per-family 0.752, global 0.791, raw chemistry (reference) 0.861.
- Per-family rules do **not** predict potency better than global rules. Their value is family-specific kinase links and the leads table.

## Limitations
Candidates are often close analogs of the known drug; candidates have no documented indication; similarity does not prove activity. Leads are hypotheses for lab testing. The 6 leftover families (45% of molecules) are not covered.

---

# Four-model comparison table

| | Ward (clustering 1) | HDBSCAN (clustering 2) | Association model 1 (global rules) | Association model 2 (rules per family) |
|---|---|---|---|---|
| Idea | Hierarchical tree cut into 30 families / 300 series | Density clusters on UMAP (Jaccard) space | Rules mined over all molecules at once | Rules mined inside each good Ward family |
| Every molecule used? | Yes | No: 6.03% noise | Yes | 55% (24 good families) |
| Size | 30 families | 1,090 clusters (median 35) | 8,014 kinase rules | 7,382 rules, 317 findings |
| Headline numbers | 24 good families, 45% of molecules in loose families | Euclid. silhouette 0.753, Davies-Bouldin 0.328, target purity 83.9%, hold-out recall 12.68% | 116 kinases with a rule, 4 strong (lift >= 3); mean potency lift 1.63 | 50 kinases with a rule, 43 strong; mean potency lift 1.89; 59 leads |
| Potency ROC-AUC (same split) | n/a | n/a | 0.706 (rule score) | 0.617 (rule score), 0.752 (Random Forest) |
| Main output | Families and series | Kinase-family clusters, kNN hypotheses | Global rules | Family rules and leads table |

Note: clustering and association models use different metrics, so rows are not directly comparable. Only the two association models share a metric (potency ROC-AUC on the same scaffold split). The Ward and HDBSCAN figures are taken from the team's documentation (HDBSCAN_JOURNEY.md); the Ward row for strength-of-clusters is descriptive because its documentation reports Tanimoto-based measures rather than silhouette on the same space.
