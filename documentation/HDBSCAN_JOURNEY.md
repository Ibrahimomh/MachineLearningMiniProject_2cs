# DrugScope AI — Our HDBSCAN Modeling Journey

## Phase 1: Expanding the Dataset
- **Started with:** 407 ChEMBL kinase inhibitors + 20,000 Zenodo background compounds (`20,275` parents, only **1.6%** annotated).
- **Expanded via ChEMBL REST API (`moredata.ipynb`):** Added **35,144** new kinase-inhibitor molecules with IC50/Ki/Kd data → **54,949 unique parents**, jumping annotation coverage from **1.6% → 64.2%** (`35,263` annotated molecules).

---

## Phase 2: Iterating on HDBSCAN Parameters & Representation

### Attempt 1 — `TruncatedSVD(50)` + `HDBSCAN(min_cluster_size=30, min_samples=10, eom)`
- **Result:** 225 clusters | **61.4% noise** | Euclidean Silhouette `0.2682`
- **Problem:** Linear SVD(50) kept only 38.4% of variance, and `min_samples=10` in 50D threw away 61.4% of the dataset as noise.

### Attempt 2 — Lowered thresholds: `min_cluster_size=15, min_samples=5`
- **Result:** 633 clusters | **47.9% noise** | Euclidean Silhouette `0.2440` | 131,565 hypotheses
- **Problem:** Still nearly half the dataset lost as noise, plus giant 744-molecule clusters.

### Attempt 3 — More SVD dims & epsilon: `TruncatedSVD(100)`, `min_samples=3, eps=0.08`
- **Result:** 790 clusters | **33.3% noise** | Euclidean Silhouette `0.2157` | 151,375 hypotheses
- **Problem:** Coverage improved, but Euclidean separation in 100D was still weak.

### Attempt 4 — No reduction (Direct 2,048D HDBSCAN)
- **Result:** Timed out (>77 minutes) due to $O(N^2 \cdot D)$ spatial tree breakdown.

### Attempt 5 — `TfidfTransformer` + `TruncatedSVD(150)` + `HDBSCAN(leaf, eps=0.05)`
- **Result:** 988 clusters (`max_size=181`) | **40.1% noise** | Euclidean Silhouette `0.2469` | Cosine Silhouette `0.3948` | Calinski-Harabasz `18.2` | Davies-Bouldin `1.260` | 20% Hold-Out Recall `6.13%`
- **Takeaway:** `leaf` eliminated giant blobs, but linear SVD still struggled with binary fingerprints.

---

## Phase 3: The UMAP (`jaccard`) Breakthrough
Switching from linear `TruncatedSVD` to **`UMAP(n_components=15, n_neighbors=20, min_dist=0.0, metric="jaccard")`** preserved local Tanimoto/Jaccard chemical neighborhoods directly on the 2,048-bit fingerprints:

| Metric | Before (`TF-IDF + SVD 150`) | **After (`UMAP jaccard 15D`)** |
|---|---:|---:|
| **Clusters** | 988 | **1,090** *(median 35, max 311)* |
| **Noise (`-1`)** | 40.11% | **6.03%** *(94% clustered!)* |
| **Euclidean Silhouette** | 0.2469 | **0.7527** |
| **Cosine Silhouette** | 0.3948 | **0.8442** |
| **Calinski-Harabasz** | 18.2 | **28,131.7** |
| **Davies-Bouldin** | 1.260 | **0.328** |
| **Kinase Target Purity** | 88.9% | **83.9%** *(across 958 clusters)* |
| **20% Hold-Out Recall** | 6.13% | **12.68%** *(7.3× random)* |

---

## Phase 4: Final Role Split (HDBSCAN + Plain kNN)
Testing on a **molecule-level 20% hold-out** showed:
- **HDBSCAN** is best at **Kinase Target-Family Clustering** (`83.9%` target purity, `3.8×` Tanimoto lift).
- **Plain kNN (Tanimoto)** is best at **Disease-Repurposing Prediction** (**33.71% Precision@1**, **17.38% Recall@10**, vs. `7.87%` P@1 for HDBSCAN-only).

All final outputs are saved in `data/clustering_results/`.
