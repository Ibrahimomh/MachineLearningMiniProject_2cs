# Step 06 Outputs — Developer Guide for Clustering Model Training

All preprocessed artifacts live in **`data/processed/`** and are **100% row-aligned** (`row_index` `0..20274`, ordered identically by `parent_id`). Every compound is deduplicated to its canonical parent structure, and all biological/clinical labels are strictly separated to prevent data leakage.

---

## 1. Files You Need for Training & Evaluation

| File | Shape / Rows | Role in Model Training |
| :--- | :--- | :--- |
| **`fingerprints_ecfp4_2048.npz`** | `(20275, 2048)` `uint8` CSR | **Primary structural input.** Binary ECFP4 fingerprints (`2.88%` density, `0` empty rows, `0` dead bits). |
| **`descriptors_scaled.csv`** | `(20275, 9)` | **Physicochemical input.** `row_index`, `parent_id`, plus 7 Yeo-Johnson transformed, z-scored, and `[-5, 5]` clipped features (`*_z`). |
| **`clustering_molecules.csv`** | `20,275` rows | **Metadata & QC flags.** `parent_id`, `std_smiles`, `murcko_scaffold`, `has_annotation`, and edge-case flags (`very_large`, `has_radical`, `parent_net_charge`). |
| **`annotations_by_parent.csv`** | `20,275` rows | **Post-hoc evaluation only (DO NOT train on this).** Targets, pChEMBL potencies, mechanisms, indications, and clinical phase (`321` annotated parents). |
| **`descriptors_raw.csv`** | `(20275, 9)` | **Cluster profiling only.** Unscaled properties (`mol_weight`, `alogp`, `hbd`, `hba`, `psa`, `rtb`, `aromatic_rings`) for interpreting cluster centroids. |
| **`descriptor_transformer.joblib`** | Dict | Fitted `PowerTransformer` + `clip_z = 5.0` for transforming new/unseen molecules at inference time. |

---

## 2. Quick Load Snippet

```python
from pathlib import Path
import joblib
import pandas as pd
from scipy import sparse

PREP = Path("data/processed")

# 1. Training features (row-aligned 0..20274)
X_fp = sparse.load_npz(PREP / "fingerprints_ecfp4_2048.npz")  # (20275, 2048) uint8
desc_df = pd.read_csv(PREP / "descriptors_scaled.csv")
X_desc = desc_df.drop(columns=["row_index", "parent_id"]).to_numpy()  # (20275, 7) float64

# 2. Metadata & post-hoc evaluation labels
meta = pd.read_csv(PREP / "clustering_molecules.csv")
annotations = pd.read_csv(PREP / "annotations_by_parent.csv")

# Sanity check alignment
assert X_fp.shape[0] == X_desc.shape[0] == len(meta) == len(annotations)
assert (meta["parent_id"] == desc_df["parent_id"]).all()

# 3. Inference transformer (for new molecules)
scaler_bundle = joblib.load(PREP / "descriptor_transformer.joblib")
```

---

## 3. Three Rules for Clustering This Data

1. **Do NOT blindly concatenate `X_fp` and `X_desc` with Euclidean distance:**
   * `X_fp` has **2,048 binary dimensions** (typical pairwise Euclidean distance $\approx 7.7\text{–}10.0$), while `X_desc` has **7 continuous dimensions** (typical Euclidean distance $\approx 3.7$). Naive concatenation lets fingerprints dominate ~90% of variance and treats binary bits as continuous coordinates.
   * **What to do instead:**
     * Use **Tanimoto / Jaccard distance** ($1 - \text{Tanimoto}$) on `X_fp` (e.g., Taylor-Butina, hierarchical average-linkage, HDBSCAN, or k-medoids), **or**
     * Build a **weighted composite distance matrix** combining Tanimoto distance (`X_fp`) and normalized Euclidean distance (`X_desc`).

2. **Evaluate biological enrichment on the annotated subset (`321` compounds):**
   * Only `321 / 20,275` (`1.58%`) molecules have biological annotations (`meta["has_annotation"] == True`); the rest are unannotated screening background compounds.
   * Filter to `meta["has_annotation"]` when computing target, mechanism, or clinical phase enrichment so unannotated molecules don't dilute your p-values.

3. **Watch the flagged edge cases (`clustering_molecules.csv`):**
   * `29` macrocycles (`size_class == "very_large"`), `24` permanently charged ions (`parent_net_charge != 0`), and `6` radicals (`has_radical == True`) are intentionally kept in the dataset. Verify whether your algorithm isolates them into noise (`-1`) or peripheral singleton clusters.

---

## 4. Environment Notes

* **Python packages:** Requires `scikit-learn == 1.9.1` (to load `descriptor_transformer.joblib` without version warnings) and `pyarrow` (if reading `standardization_cache.pkl`).
* **Never pass `annotations_by_parent.csv` or `activity_pairs_aggregated.csv` into feature matrices**—keep clustering strictly unsupervised on structure + physicochemical properties.