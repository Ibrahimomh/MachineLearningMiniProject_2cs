# Step 06 — Preprocessing for Molecular Clustering (`06_preprocessing_for_clustering.ipynb`)

## 1. Overview & Objectives

This step transforms the cleaned ChEMBL small-molecule dataset into leak-free, parent-deduplicated, and statistically conditioned feature matrices ready for unsupervised molecular clustering and post-hoc biological enrichment analysis.

### Core Design Principles
1. **Strict Feature / Annotation Separation (Zero Leakage):** Clustering inputs consist exclusively of structural fingerprints and physicochemical descriptors calculated from standardized parent molecules. All biological, pharmacological, and clinical metadata (targets, pChEMBL potencies, mechanisms, indications, clinical phase, approval status) are isolated into separate lookup tables joined strictly via `parent_id` during cluster evaluation.
2. **Parent-Level Deduplication:** Salts, hydrates, solvents, isotopic variants, and tautomers are standardized and collapsed to unique parent structures (`parent_id`) so identical chemical entities do not form artificial micro-clusters.
3. **Scaffold & R-Group Preservation:** Substituent variants sharing the same core scaffold are preserved as distinct rows to enable downstream structure–activity relationship (SAR) and R-group interpretation within clusters.
4. **Full Auditability & 1-to-1 Alignment:** Every record from the input dataset is accounted for (`representative`, `merged_into_parent`, or `excluded`), and all output feature matrices and metadata tables share an exact 1-to-1 row ordering (`row_index` `0..20274`).

---

## 2. Pipeline Configuration (`preprocessing_config.json`)

| Parameter | Value | Description |
| :--- | :--- | :--- |
| `POPULATION` | `"all"` | Includes both annotated compounds and unannotated screening background molecules (`"annotated"` restricts to compounds with bioactivity/drug annotations). |
| `TAUTOMER_KEY` | `true` | Canonicalizes tautomers via RDKit `TautomerEnumerator` when generating `parent_id` keys to merge tautomeric duplicates. |
| `EXCLUDE_FRAGMENT_REVIEW` | `true` | Excludes multi-component mixtures/fragments flagged for manual review (`size_class == "fragment_review"`). |
| `EXACT_MW_PREFILTER` | `true` | Filters non-small-molecule entries (`size_class == "not_small_molecule"`). |
| `DESCRIPTORS` | `7 features` | `mol_weight`, `alogp`, `hbd`, `hba`, `psa`, `rtb`, `aromatic_rings` computed on the standardized parent. |
| `CLIP_Z` | `5.0` | Caps extreme standardized descriptor z-scores at $[-5.0, +5.0]$ after Yeo-Johnson transformation. |
| `FP_TYPE` | `"ECFP4"` | Morgan circular fingerprints (`radius = 2`, `n_bits = 2048`, `use_chirality = false`, `use_features = false`). |
| `MIN_BIT_COUNT` | `1` | Minimum active molecules required per fingerprint bit (`0` bits dropped; all `2,048` bits retained). |

---

## 3. Data Filtering & Parent Deduplication Audit

Starting from **20,316** cleaned records, the pipeline reconciles every molecule in `molecule_to_parent_map.csv`:

* **Excluded Records (`6` records):**
  * `4` records with `size_class == "fragment_review"`
  * `2` records with `size_class == "not_small_molecule"`
* **Eligible Records (`20,310` records) $\rightarrow$ Unique Parents (`20,275` compounds):**
  * **`20,275` (`representative`):** Canonical parent structures retained for clustering.
  * **`35` (`merged_into_parent`):** Salt, hydrate, isotope, or tautomer variants collapsed into their parent `parent_id`.
  * When merging multiple records into one `parent_id`, the representative record is selected deterministically by prioritizing annotated/approved entries and highest structural completeness, while all clinical/bioactivity annotations across merged records are aggregated at the parent level.

### Retained Structural Edge Cases
The following edge cases are intentionally retained in the 20,275 parent set and flagged in `clustering_molecules.csv` for downstream diagnostic inspection:
* `29` macrocycles / large molecules (`very_large`, $>100$ heavy atoms)
* `24` permanently charged species (`parent_net_charge != 0`)
* `6` radical-containing structures (`has_radical == True`)
* `5` acyclic molecules without a ring system (`murcko_scaffold` is `NaN`)

---

## 4. Feature Engineering & Statistical Conditioning

### 4.1 Physicochemical Descriptors (`descriptors_raw.csv` $\rightarrow$ `descriptors_scaled.csv`)
Seven RDKit physicochemical properties are computed from `std_smiles`:
1. `mol_weight` (Molecular Weight, Da)
2. `alogp` (Wildman-Crippen $\log P$)
3. `hbd` (Hydrogen Bond Donors)
4. `hba` (Hydrogen Bond Acceptors)
5. `psa` (Topological Polar Surface Area, $\text{\AA}^2$)
6. `rtb` (Rotatable Bonds)
7. `aromatic_rings` (Aromatic Ring Count)

**Transformation Pipeline (`descriptor_transformer.joblib`):**
1. **Power Transformation:** Yeo-Johnson power transform (`PowerTransformer(method="yeo-johnson", standardize=True)`) fitted on the 20,275 parent compounds to correct severe right-skewness in raw descriptors (e.g., raw `psa` skewness = `13.29`, `hbd` = `12.52`, `rtb` = `12.23`, `mol_weight` = `7.61`).
2. **Z-Score Clipping:** Standardized values (`*_z`) are clipped to $[-5.0, +5.0]$ (`175` individual values clipped across `64` molecules) to prevent extreme macrocycles/peptidomimetics from distorting Euclidean distances or centroids.
3. **Post-Scaling Quality Metrics:**
   * Transformed skewness across all 7 features lies within **`[-0.25, +0.28]`** with means $\approx 0.00$ and standard deviations $\in [0.978, 0.999]$.
   * Maximum pairwise Pearson correlation is $r = 0.736$ (`hba_z` vs. `psa_z`), well below the `0.90` multicollinearity threshold (correlation matrix minimum eigenvalue = `0.119`, condition number = `26.74`).

### 4.2 Structural Fingerprints (`fingerprints_ecfp4_2048.npz`)
* **Representation:** Binary 2,048-bit Morgan fingerprints (ECFP4, radius 2) stored as a SciPy `csr_matrix` of shape `(20275, 2048)` with `uint8` dtype (`1,194,337` non-zero entries; `2.88%` density).
* **Bit & Row Health:**
  * `0` empty rows (active bits per molecule range from `6` to `191`, median `59`).
  * `0` dead/zero-variance bits and `0` always-on bits (every bit is active in at least `5` molecules).
  * `26` molecules share an identical 2D ECFP4 bit vector (maximum collision group size `4`), representing stereoisomers/enantiomers and tracked via `fp_group_size`.

---

## 5. Output Artifacts & Directory Structure

All generated artifacts reside in **`data/processed/`** and align row-for-row on `row_index` (`0..20274`) and `parent_id`:

| File | Format | Dimensions / Rows | Purpose & Contents |
| :--- | :--- | :--- | :--- |
| **`clustering_molecules.csv`** | CSV | `20,275` rows | Master parent table with `row_index`, `parent_id`, `std_smiles`, `murcko_scaffold`, `scaffold_size`, `fp_group_size`, `has_annotation`, and structural QC flags. |
| **`descriptors_raw.csv`** | CSV | `20,275 × 9` | Unscaled physicochemical descriptors (`row_index`, `parent_id`, plus the 7 raw descriptor columns) for human-readable cluster profiling. |
| **`descriptors_scaled.csv`** | CSV | `20,275 × 9` | Yeo-Johnson transformed, standardized, and $[-5, 5]$ clipped descriptors (`*_z`) for ML clustering inputs. |
| **`fingerprints_ecfp4_2048.npz`** | SciPy CSR | `20,275 × 2,048` | Sparse binary ECFP4 fingerprint matrix (`uint8`) for Tanimoto/Jaccard similarity and structural clustering. |
| **`descriptor_transformer.joblib`** | Joblib | Dict (`3` keys) | Fitted `PowerTransformer`, feature column list, and `clip_z = 5.0` threshold for transforming external/new molecules. |
| **`annotations_by_parent.csv`** | CSV | `20,275` rows | Post-hoc evaluation lookup containing targets, pChEMBL stats, mechanisms, indications, clinical phase, and approval status (`321` annotated parents). |
| **`activity_pairs_aggregated.csv`** | CSV | Variable | Parent–target aggregated bioactivity pairs (median/max pChEMBL, assay counts) for target-level enrichment testing. |
| **`molecule_to_parent_map.csv`** | CSV | `20,316` rows | Full provenance map linking every input record to its `parent_id` and status (`representative`, `merged_into_parent`, `excluded`). |
| **`preprocessing_config.json`** | JSON | Metadata | Exact hyperparameters, thresholds, and dataset counts used during preprocessing. |
| **`standardization_cache.pkl`** | Pickle | Dict (`2` keys) | Cached RDKit parent standardization table (`pyarrow`-backed DataFrame) to accelerate notebook re-runs. |

---

## 6. Modeling Guidance for Step 07 (Clustering)

1. **Avoid Naive Feature Concatenation:** Do not concatenate `descriptors_scaled.csv` (7 continuous dimensions, typical Euclidean distance $\approx 3.7$) directly with `fingerprints_ecfp4_2048.npz` (2,048 binary dimensions, typical Euclidean distance $\approx 7.7\text{–}10.0$) into a single unweighted Euclidean matrix. Either:
   * Cluster directly on **Tanimoto distance** ($1 - T$) using `fingerprints_ecfp4_2048.npz` (e.g., Taylor-Butina, hierarchical average-linkage, k-medoids, or HDBSCAN) and profile physicochemical shifts post-hoc with `descriptors_raw.csv`, **or**
   * Construct a **weighted composite distance matrix** combining Tanimoto distance and normalized descriptor Euclidean distance.
2. **Account for Annotation Sparsity During Evaluation:** Because `321 / 20,275` (`1.58%`) of the `"all"` population carries biological annotations (`has_annotation == True`), compute target, mechanism, and clinical enrichment statistics against the annotated subset (or run a companion clustering check on `POPULATION = "annotated"`) so unannotated screening compounds do not dilute enrichment p-values.
3. **Environment Compatibility:** `descriptor_transformer.joblib` was serialized with `scikit-learn 1.9.1`, and `standardization_cache.pkl` requires `pyarrow`. Run Step 07 in the same Python environment to avoid serialization warnings or missing-dependency errors.