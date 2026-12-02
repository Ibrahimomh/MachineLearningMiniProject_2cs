# Ward hierarchical clustering on ECFP4 fingerprints — model documentation

**DrugScope AI, clustering model 1 of 2.** This document records what was built, every attempt and tweak,
the reason behind each one, and how to read the final results.

**Where the numbers come from.** Every number below was produced on the real dataset (54,949 parent compounds)
unless it is explicitly marked *(synthetic test)*. The notebooks were developed against small synthetic datasets
shaped like the real files, and those runs are only cited where they justify a design decision.

Files:

| File | What it is |
| :--- | :--- |
| `07_clustering_ward.ipynb` | v1. First complete model: PCA + Ward. Kept for the record. |
| `07_clustering_ward_v2.ipynb` | v2. v1 with path and file-loading fixes only. No change to the analysis. |
| `07_clustering_ward_v3.ipynb` | **v3. The model to use.** Tanimoto-kernel embedding + Ward. |
| `07b_clustering_ward_v3_addons.ipynb` | Add-on section 10: disease annotation, leftover-cluster flags, v1-vs-v3 comparison. |

---

## 1. Why Ward, and why a second model

The project needs chemical families of kinase inhibitors. Two clustering models were chosen **to contrast
deliberately**, not to duplicate each other:

| | Ward (this model) | HDBSCAN (model 2) |
| :--- | :--- | :--- |
| Shape of the answer | A tree you can cut anywhere | Flat clusters at one density setting |
| Every molecule assigned? | **Yes, always** | No: anything in a sparse region becomes "noise" |
| Picks the number of clusters? | No, you choose where to cut | Yes, it follows from the density |
| Fails by | Forcing unrelated molecules together | Leaving a large share unlabelled |

Ward's tree is the useful property here: one run gives both a coarse cut (chemical **families**) and a fine cut
(analogue **series**), and the two always nest. Its weakness is the other side of the same coin: it has no concept
of "this molecule belongs nowhere", so loose material gets forced into clusters. HDBSCAN is run on the same
fingerprints precisely so the two failure modes can be compared with the Adjusted Rand Index.

### The theoretical problem at the centre of this model

Ward merges the two clusters whose merge increases the total **within-cluster variance** the least. Variance is
squared distance to a mean point, so Ward is only valid in a **Euclidean** space.

Fingerprints are compared with **Tanimoto** similarity (bits on in both ÷ bits on in either). Tanimoto distance
is a proper metric but **it is not Euclidean**, so it cannot be handed to Ward directly. Something has to turn
the fingerprints into coordinates first. Options considered:

1. **Run Ward on the raw 2,048 bits.** Euclidean distance on binary bits is dominated by molecule size (how many
   bits are on), not by shared substructure. Rejected.
2. **PCA to a few hundred components.** Standard, fast, familiar. **Chosen for v1.**
3. **A kernel embedding built from Tanimoto itself.** More work, but the space is built from the right similarity.
   **Chosen for v3, after v1 failed the faithfulness check.**
4. **Average-linkage or complete-linkage clustering on the Tanimoto distance matrix directly.** Valid without any
   embedding, but a 54,949 × 54,949 distance matrix is ~12 GB, and those linkages produce far more unbalanced
   clusters than Ward. Not pursued; a possible model 3.

A **faithfulness check** was built into the notebook from the start, and it is what drove the whole story:
take 20,000 random pairs of molecules, measure their true Tanimoto distance and their distance in whatever space
Ward is given, and compute the **Spearman correlation** between the two. If the correlation is poor, Ward is
clustering a distorted copy of the chemistry, no matter how good the cluster scores look.

### Constraints that shaped every version

- **Memory.** Ward holds roughly `n² / 2` distances: 12,000 molecules is about 0.6 GB, 55,000 would be about
  12 GB. So Ward runs on a random sample of at most `MAX_WARD_N = 12,000` (22% of the data) and every other
  molecule is attached afterwards to its nearest cluster centre.
- **One row per parent compound.** `clustering_molecules.csv` already holds one row per parent, so salts,
  hydrates and tautomer drawings do not count twice.
- **Chemistry only.** No biological or clinical information enters the clustering. Everything biological is used
  *afterwards*, to test whether chemical groups also share targets. Mixing them in would make that test circular.

---

## 2. v1 — PCA + Ward

**What it did.** PCA to 100 components, fitted on 20,000 molecules and applied to all; Ward on a 12,000-molecule
sample; k chosen from silhouette scores; evaluation by within-cluster Tanimoto, MCS, kinase enrichment, approved
drugs and a 2D map.

**Results on the real data:**

| Measure | Value |
| :--- | :--- |
| Variance kept by 100 components | 51.2% |
| **Spearman vs true Tanimoto** | **0.29** (0.32 on the closest 10% of pairs) |
| Silhouette (Tanimoto) at k = 5 … 30 | 0.002 … 0.023 |
| Silhouette (Tanimoto) at k = 300 | 0.096 |
| Nearest-centre rule recovers the Ward label of | 87.0% of sample molecules |
| Cut used | k = 30 families, k = 300 series |
| Random-pair Tanimoto baseline | 0.122 |
| Within-cluster Tanimoto, families 0–5 (29,368 molecules) | 0.110 – 0.158 |
| MCS of families 0–5 | 0 – 3 atoms |
| Families above the random baseline | 97% |

**Why it fell short.** The faithfulness check failed: ρ = 0.29 means distance in PCA space barely tracks Tanimoto.
PCA looks for directions in which the *bits* vary; it knows nothing about Tanimoto. The consequence was visible
everywhere downstream: the six largest families held over half the dataset at a within-cluster similarity
indistinguishable from the random baseline of 0.122, with 2,300 to 2,900 distinct scaffolds each and a common
substructure of 0 to 3 atoms. Family 0 put acetic acid, phenacyl chloride and a quinone in the same group.

**A second, independent flaw.** The enrichment table was sorted by **fold enrichment**, which rewards rare
targets. Its top rows were non-protein kinases — thymidine kinase 2 (14 potent molecules out of 4,004 tested),
cytosolic thymidine kinase (9) and phosphoenolpyruvate carboxykinase (9) — which are not what this project is
about and which crowded the real findings out of view.

**What v1 nevertheless got right**, and which survived into v3: cluster 6 grouped the CDK4/6 drugs
(abemaciclib, ribociclib, trilaciclib), cluster 18 the JAK inhibitors (ruxolitinib, baricitinib, abrocitinib),
cluster 14 the EGFR/HER2 anilinoquinazolines (afatinib, dacomitinib, tucatinib) and cluster 5 the PI3K
inhibitors. Even a distorted space recovers the strongest chemotypes.

---

## 3. v2 — operational fixes only

v2 changed **no analysis at all**. It exists because v1 would not start on a Windows machine:

| Problem | Fix |
| :--- | :--- |
| `FileNotFoundError` on `data/preprocessed_clustering` although the folder existed, because Jupyter's working directory was the `notebooks` folder | The config cell now searches the working directory and up to 3 folders above it, prints the working directory and the folder it resolved, lists every path it tried on failure, and accepts a full-path override |
| A `NameError` on `PREP` | `PREP` defined as an alias of `DATA_DIR` |
| The fingerprint loader had a numpy fallback that masked the real error | Replaced with a single `sparse.load_npz(...)`, converted to 0/1, with an assertion that the row count matches `clustering_molecules.csv` |

These fixes were carried into v3. v2 itself was superseded immediately and does not need to be run.

---

## 4. v3 — the Tanimoto-kernel embedding

### The idea

Tanimoto similarity on binary fingerprints is a valid **kernel**: a space exists in which the molecules can be
placed as points whose geometry reproduces Tanimoto similarity. The **Nyström method** constructs that space
without ever forming a 54,949 × 54,949 matrix:

1. Pick `N_LANDMARKS = 2,000` random molecules as reference points.
2. Compute the Tanimoto similarity of every molecule to each landmark: a similarity profile per molecule.
3. Compress those profiles to `EMBED_DIM = 200` coordinates, using the eigen-decomposition of the
   landmark-to-landmark similarity matrix so the Euclidean distances come out right.
4. Scale every point to unit length, which makes Euclidean distance in that space a direct function of Tanimoto
   similarity.

Cost on the real data: **25 seconds** for the whole embedding. Ward linkage took 33 seconds.

### Faithfulness: the result that justified the rewrite

| Space | Spearman vs true Tanimoto | On the closest 10% of pairs |
| :--- | :--- | :--- |
| PCA, 100 components (v1) | 0.27 | 0.30 |
| **Tanimoto kernel, 200 dimensions (v3)** | **0.84** | **0.58** |

Both numbers come from the same 20,000 pairs inside the v3 run, which is why v1's PCA reads 0.27 here and 0.29
in its own notebook: a different random fit sample. The side-by-side plot in section 2.3 shows the difference
plainly — a shapeless cloud against a tight diagonal band.

*(synthetic test: on a 6,322-molecule set built from real molecules, the same change moved ρ from 0.21 to 0.93,
and mean within-family similarity from 0.09, the random baseline, to 0.23.)*

### The one knob left untouched

200 dimensions capture **53.1%** of the Tanimoto kernel and the eigenvalue curve is **still climbing steeply**
at that point. Raising `EMBED_DIM` to 400 and `N_LANDMARKS` to 4,000 would likely push ρ to roughly 0.90, at a
cost of a few extra minutes (the landmark eigen-decomposition grows with the cube of `N_LANDMARKS`). This was
offered and not taken, and remains the clearest available improvement.

### Two other fixes in v3

- **Kinase enrichment reranked.** A pair now needs at least `MIN_POTENT_FOR_ENRICHMENT = 15` potent molecules,
  is ranked by that **count** with fold enrichment as the tie-breaker, and non-protein kinases are dropped by
  name (`PROTEIN_KINASES_ONLY`). On the real run this removed 23 cluster-kinase pairs at family level and 32 at
  series level, including adenosine kinase, glucokinase regulatory protein, hexokinase-4 and ketohexokinase.
  Significance is still Fisher's exact test (one-sided) with Benjamini-Hochberg q-values, counting only molecules
  that were actually **tested** on that kinase, because absence of data is not evidence of inactivity.
- **The 2D map labels its fallback.** `umap-learn` is not installed on the machine this was run on, so the map
  falls back to the first two embedding dimensions. It now says so in the plot title and prints a warning, since
  a fallback plot is an undifferentiated blob that must not be read as evidence about cluster quality.

---

## 5. Section 10 add-ons

Added after v3 to answer "what diseases are these clusters associated with?" and "which clusters should I not
quote?".

| Cell | Purpose |
| :--- | :--- |
| 10.0 | **Bootstrap.** Rebuilds `meta`, labels, activity data, fingerprints and the saved tables from disk if the kernel was restarted. Never recomputes the embedding or the tree. Added because the kernel had restarted and the add-ons failed with `NameError: DATA_DIR`. |
| 10.1 | Finds the indications CSV (it lives outside the clustering folder), maps molecule IDs to parents if needed |
| 10.2 | Top diseases per cluster, with counts and enrichment, hiding anything under 5 molecules |
| 10.3 | Therapeutic-area rollup by keyword, reporting the share of names that matched nothing |
| 10.4 | Whether a cluster's main disease area matches what its top kinase would suggest |
| 10.5 | **Leftover-cluster flag** |
| 10.6 | Saves the new tables and adds the flag to `ward_labels.csv` |
| 10.7 | v1 vs v3 comparison (ARI), with `V1_DIR` set by hand |

The bootstrap also replaces one v3 helper: v3 picked a cluster's representative molecules as those nearest its
centre **in the embedding**, which is unavailable after a restart, so the bootstrap picks the **Tanimoto medoid**
on a capped sample of 150 instead. Representative molecules may therefore differ slightly between a live-kernel
run and a bootstrapped one; MCS sizes are comparable.

**The leftover rule.** A cluster is flagged `likely_leftover` when its within-cluster Tanimoto is under
**1.4×** the random baseline **and** either its common substructure is under 6 atoms or fewer than half its
molecules have any kinase measurement. The thresholds are judgement calls, set so that the clusters whose
member structures visibly had nothing in common were caught.

---

## 6. Final results (v3, real data)

### The clustering

- **54,949** parent compounds × 2,048 ECFP4 bits; median 56 bits on per molecule; **35,209** molecules have
  activity data, across 71,063 aggregated activity rows.
- Ward on a random sample of **12,000** molecules (22%); the remaining 78% assigned to their nearest cluster
  centre. The nearest-centre rule reproduces the true Ward label of **89.5%** of sample molecules, which is the
  honest measure of how much that shortcut costs.
- **k = 30 families** and **k = 300 series**, nested by construction.
- Families: largest 6,044 (11.0%), median 1,336, smallest 379. Series: largest 553 (1.0%), median 163,
  smallest 30. No cluster under 5 molecules at either level.

### Choosing k: there is no optimum, and the document should say so

The Tanimoto silhouette rises steadily from 0.007 at k = 5 to 0.111 at k = 300 **with no peak**, and the
dendrogram has no long gap. k = 30 and k = 300 were chosen **for interpretability** — a human-readable number of
families, and series fine enough to be analogue series — not because any score selected them. Both are better
than v1 at every k (0.111 vs 0.096 at k = 300; 0.023 vs 0.016 at k = 30), but the shape of the curve is the real
finding: **kinase chemical space is a continuum, not a set of separate islands.** Low silhouettes on fingerprints
are normal and are not evidence of a broken model.

### Chemical coherence: split down the middle

- Random-pair baseline: **0.123**. All 30 families are above it (v1: 97%).
- **6 families are flagged as leftovers: 0, 1, 2, 3, 7 and 9**, holding **24,595 molecules — 45% of the dataset.**

| Family | Molecules | Within-cluster Tanimoto | × baseline | MCS atoms | Molecules with kinase data | Flag reason |
| ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| 0 | 6,044 | 0.152 | 1.23 | 5 | 57% | loose + no common core |
| 1 | 5,913 | 0.129 | 1.04 | 1 | 60% | loose + no common core |
| 2 | 5,228 | 0.150 | 1.22 | 2 | 42% | loose + little kinase data |
| 3 | 3,183 | 0.149 | 1.21 | 2 | 71% | loose + no common core |
| 7 | 2,504 | 0.162 | 1.32 | 5 | 63% | loose + no common core |
| 9 | 1,723 | 0.163 | 1.32 | 6 | 47% | loose + little kinase data |

- The other 24 families are genuine: family 5 (2,932 molecules) has a **20-atom** common substructure, family 10
  twelve atoms, family 13 eleven, and several of families 22 to 29 reach 0.41 to 0.52 within-cluster similarity.
- **The series are the real success of the embedding.** Of the eight largest series, six have common
  substructures of **8 to 30 atoms** (the other two, 2 and 3 atoms, are still loose); the equivalent clusters in
  v1 ran 1 to 8 atoms. Series 4 is 448 molecules sharing a 30-atom core, a textbook analogue series containing
  the PIM inhibitor LGH-447.

### Kinase enrichment: the headline result

After dropping the flagged families, **252 significant cluster-kinase pairs remain and 124 were dropped**
(376 before filtering, in all 30 families). Chemistry alone, with no biological input, produces clusters that are
nearly pure for a single kinase:

| Family | Kinase | Potent / tested in cluster | Purity | Fold enrichment |
| ---: | :--- | ---: | ---: | ---: |
| 29 | LRRK2 | 377 / 377 | 100% | 24× |
| 28 | S6K1 (RPS6KB1) | 346 / 349 | 99% | 26× |
| 22 | MELK | 654 / 665 | 98% | 41× |
| 26 | PIM3 | 370 / 386 | 96% | 33× |
| 24 | NIK (MAP3K14) | 541 / 570 | 95% | 58× |
| 25 | S6K1 (RPS6KB1) | 469 / 525 | 89% | 23× |
| 20 | TYK2 | 442 / 593 | 75% | 28× |
| 10 | HER2 (erbB-2) | 382 / 913 | 42% | 21× |

78% of the 300 series have a significantly enriched kinase.

### Drug-class recovery

Clustering never saw a drug name, yet approved drugs land together by class:

- **Family 10** — the EGFR/HER2 anilinoquinazolines: afatinib, dacomitinib, tucatinib. Its top kinase is HER2.
- **Family 20** — the JAK family: baricitinib, abrocitinib, ritlecitinib. Its top kinase is TYK2, and it is the
  only family whose indications are not mostly oncology: **7% oncology, 27% immune/inflammatory, 20% metabolic**
  (on 15 annotated molecules). That matches what JAK inhibitors are actually used for.
- **Family 5** — CDK4/6: ribociclib, trilaciclib.

Approved drugs are rare everywhere: 0.1% to 0.8% per family.

### Disease annotation: not usable

Only **275 of 54,949 molecules (0.5%)** carry an indication, from 2,863 rows reduced to 2,232 molecule-disease
pairs. Per family that is 9 to 35 annotated molecules, so only 11 of 30 families had any disease above the
minimum of 5. The vocabulary is dominated by umbrella terms — "neoplasm" (54% of annotated molecules) and
"cancer" (33%) — so "this cluster is oncology" is true almost everywhere and says nothing. 11.3% of disease
names (122 distinct) matched no therapeutic-area keyword.

The three rows that rise above the background are hints only, each resting on 6 or 7 molecules: family 15 /
rheumatoid arthritis (6 of 12, 4.3×), family 8 / lymphoma (7 of 22, 2.2×), family 2 / multiple myeloma
(6 of 28, 1.8×). **None of them should be quoted as a finding.** The honest conclusion is about the data, not
the model: the indication coverage is too sparse to link chemical families to diseases.

The kinase-versus-disease agreement check, on the 21 families with any annotation: **7 agree, 1 disagrees
(family 15), 13 have no expectation** because the keyword list does not cover their kinase. The agreements
include families 10 (HER2) and 20 (TYK2).

---

## 7. Limitations — read this before presenting

1. **There is no accuracy figure, and there cannot be.** This is unsupervised: there is no ground-truth
   assignment of molecules to families to be right or wrong about.
2. **Cluster purity is coherence, not prediction.** "Family 22 is 98% potent on MELK" is computed by choosing,
   after the fact, the kinase that best fits that cluster, over hundreds of cluster-kinase combinations. The
   Benjamini-Hochberg q-values correct for that multiplicity, and purity is only counted among molecules actually
   tested, but the statement remains "this chemical group shares a target", **not** "this model predicts MELK
   activity for a new molecule". Making that claim would need a held-out test.
3. **No optimal k.** The silhouette has no peak; k = 30 and k = 300 are interpretability choices.
4. **45% of the dataset sits in loose families.** This is reported, not hidden, and is exactly where HDBSCAN's
   noise label should prove informative.
5. **The embedding is a sample-based approximation.** 2,000 landmarks, 200 dimensions, 53.1% of the kernel, with
   the curve still rising. ρ = 0.84 overall but only **0.58** among the closest 10% of pairs, so the very
   similarity judgements that decide cluster membership are the least faithful ones.
6. **12,000 of 54,949 molecules actually went through Ward.** A series too small to have a member in that sample
   is absorbed into its nearest family.
7. **Family 14 was investigated and deliberately not flagged.** Its approved drugs (zidovudine, tacrolimus,
   tretinoin) are not kinase inhibitors, which is odd, but its measurements are sound: 1.21× the baseline, a
   7-atom common core, 85% of molecules with kinase data. The leftover rule tests chemical coherence, not whether
   a cluster's drugs are on-topic, so it correctly left family 14 alone. Mention it only if asked.
8. **Family 9's top kinase (Chk1) does not match its approved drugs (PI3K inhibitors).** Family 9 is flagged as a
   leftover, so its enrichment is excluded from the quotable set anyway.
9. **The v1-vs-v3 ARI was never computed.** Cell 10.7 could not find v1's `ward_labels.csv` (v1 and v3 write to
   different folders and v1's output was not where it was expected). The faithfulness comparison, 0.27 against
   0.84, already carries the argument, but the ARI would quantify how much the choice of space changed the
   answer. Locate the file with `list(PROJECT_ROOT.glob('**/ward_labels.csv'))`, set `V1_DIR`, rerun that cell.
10. **The 2D map in the current run is a fallback, not a UMAP.** Install `umap-learn` and rerun that cell before
    putting any map on a slide.

---

## 8. Reproducing the run

**Dependencies:** `numpy`, `pandas`, `scipy`, `scikit-learn`, `matplotlib`, `rdkit`
(`conda install -c conda-forge rdkit`), `joblib`. Optional: `umap-learn` for the 2D map (**install it**),
`fastcluster` for a faster, lower-memory Ward.

**Order:**

1. Open `07_clustering_ward_v3.ipynb`. The CONFIG cell finds `data/preprocessed_clustering` by itself; set
   `DATA_DIR_OVERRIDE` only if it fails.
2. Run top to bottom. Roughly: 25 s for the embedding, 33 s for the linkage, a few minutes for the MCS drawings
   and enrichment.
3. Open `07b_clustering_ward_v3_addons.ipynb` and paste its cells at the end. Run 10.0 first; it works whether or
   not v3's variables are still in memory.

**The knobs that matter:**

| Setting | Default | Effect |
| :--- | :--- | :--- |
| `EMBED_DIM`, `N_LANDMARKS` | 200, 2,000 | Faithfulness of the space. Raising to 400 / 4,000 is the open improvement |
| `MAX_WARD_N` | 12,000 | Memory, roughly `8 × n² / 2` bytes |
| `K_FAMILY`, `K_SERIES` | `None` (silhouette suggestion) | Where the tree is cut; override freely |
| `MIN_POTENT_FOR_ENRICHMENT` | 15 | How much support a cluster-kinase claim needs |
| `PROTEIN_KINASES_ONLY` | `True` | Drops non-protein kinases by name |
| `LEFTOVER_*` (cell 10.5) | 1.4, 6 atoms, 0.50 | The leftover rule's thresholds |

**Outputs**, in `results/clustering/ward_v3/`:

| File | Content |
| :--- | :--- |
| `ward_labels.csv` | One row per molecule: ID, `ward_family`, `ward_series`, `in_ward_sample`, `assigned_by`, `dist_to_series_centre`, and after cell 10.6 the two `*_likely_leftover` flags |
| `ward_labels_k_grid.csv` | One column per k of the grid, for comparisons at any granularity |
| `k_selection_metrics.csv` | The scores behind the k choice |
| `cluster_summary_family.csv`, `cluster_summary_series.csv` | Size, within-cluster Tanimoto, scaffolds, MCS, approved drugs, top kinase |
| `target_enrichment_family.csv`, `target_enrichment_series.csv` | Every tested cluster × kinase pair with q-values |
| `disease_enrichment_*.csv`, `therapeutic_area_family.csv`, `cluster_coherence_*.csv` | From the add-on cells |
| `embedding_coordinates.npy`, `embedding_landmarks.npz` | The space, and everything needed to place a new molecule in it |
| `ward_linkage.npy`, `ward_sample_rows.npy` | The tree and the sample it was built on |
| `run_config.json` | Every setting, the k chosen, and both Spearman values |

---

## 9. Still open

1. **Raise the embedding to 400 dimensions / 4,000 landmarks** and rerun. Expect ρ ≈ 0.90 for about five extra
   minutes. The single clearest improvement available.
2. **Compute the v1-vs-v3 ARI** once v1's labels are located.
3. **Install `umap-learn`** and regenerate the 2D map.
4. **The HDBSCAN comparison**, the reason this model has a sibling. For a fair comparison:
   - HDBSCAN noise (label −1) has no Ward equivalent: report ARI on the molecules HDBSCAN did cluster, and report
     the noise share beside it.
   - Compare at a similar number of clusters: pick the column of `ward_labels_k_grid.csv` whose k is closest to
     HDBSCAN's cluster count, and also report ARI against `ward_family` and `ward_series`.
   - Both models should start from the same space. `embedding_coordinates.npy` can be loaded directly; since that
     space now tracks Tanimoto closely, running HDBSCAN on Tanimoto/Jaccard distance instead should give a
     similar answer, which is a useful check in itself.
   - The Tanimoto silhouette in `k_selection_metrics.csv` is computed identically for any labelling, so it is a
     fair score for both models.
   - The interesting question is not which model wins. It is **whether HDBSCAN's noise set overlaps the six
     families flagged as leftovers here.** If it does, two very different algorithms agree about which 45% of the
     dataset is not really clustered, and that is a result worth presenting.
