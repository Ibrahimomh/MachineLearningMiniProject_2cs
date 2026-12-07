"""Service loading Ward chemical families, mined association rules, and model benchmarks."""

from __future__ import annotations

import logging
from typing import Any, Optional

import pandas as pd

from app.config import CLUSTERING_HDBSCAN_DIR, CLUSTERING_WARD_DIR, RULES_DATA_DIR
from app.services.data_loader import _clean_float, _clean_int, _clean_str
from app.services.hypothesis_engine import translate_rule_to_plain_english

logger = logging.getLogger(__name__)


class DiscoveryService:
    """Serves the 35,263-molecule chemical families, 7,382 mined rules, and model benchmarks."""

    def __init__(self) -> None:
        self.total_clustered_molecules: int = 0
        self.families: dict[int, dict[str, Any]] = {}
        self.family_targets: dict[int, list[dict[str, Any]]] = {}
        self.family_diseases: dict[int, list[dict[str, Any]]] = {}
        self.rules: list[dict[str, Any]] = []
        self.mined_family_ids: set[int] = set()
        self.hdbscan_clusters: dict[int, dict[str, Any]] = {}
        self.ward_to_hdbscan: dict[int, list[int]] = {}
        self.comparison_rows: list[dict[str, str]] = []
        self.side_check_scores: list[dict[str, Any]] = []
        self._load()

    def _load(self) -> None:
        # 1. Load rules_by_family.csv (7,382 rules across 24 mined families)
        rules_path = RULES_DATA_DIR / "rules_by_family.csv"
        rule_counts_by_fam: dict[int, int] = {}
        strong_counts_by_fam: dict[int, int] = {}
        if rules_path.exists():
            df_rules = pd.read_csv(rules_path)
            for idx, row in df_rules.iterrows():
                fam = _clean_int(row.get("family"))
                if fam is None:
                    continue
                self.mined_family_ids.add(fam)
                rule_counts_by_fam[fam] = rule_counts_by_fam.get(fam, 0) + 1
                lift = _clean_float(row.get("lift")) or 0.0
                if lift >= 3.0:
                    strong_counts_by_fam[fam] = strong_counts_by_fam.get(fam, 0) + 1

                if_part = _clean_str(row.get("if"))
                then_part = _clean_str(row.get("then"))
                rule_raw = f"{if_part} -> {then_part}"
                is_target = "TARGET:" in then_part
                target_name = None
                if is_target:
                    for p in then_part.split("+"):
                        p = p.strip()
                        if p.startswith("TARGET:"):
                            target_name = p.replace("TARGET:", "", 1).strip()
                            break

                self.rules.append(
                    {
                        "id": int(idx) + 1,
                        "family": fam,
                        "if_clause": if_part,
                        "then_clause": then_part,
                        "rule_raw": rule_raw,
                        "rule_plain_english": translate_rule_to_plain_english(rule_raw),
                        "is_target_rule": is_target,
                        "target_name": target_name,
                        "n_molecules": _clean_int(row.get("n_molecules")) or 0,
                        "support": _clean_float(row.get("support")) or 0.0,
                        "confidence": _clean_float(row.get("confidence")) or 0.0,
                        "lift": lift,
                    }
                )
            self.rules.sort(key=lambda r: (-r["lift"], -r["confidence"], -r["n_molecules"]))

        # 2. Load leads counts per ward family & HDBSCAN cluster
        leads_counts: dict[int, dict[str, int]] = {}
        hdbscan_lead_counts: dict[int, int] = {}
        leads_path = RULES_DATA_DIR / "leads_table.csv"
        if leads_path.exists():
            df_leads = pd.read_csv(leads_path)
            for _, row in df_leads.iterrows():
                fam = _clean_int(row.get("ward_family"))
                h_cid = _clean_int(row.get("hdbscan_cluster"))
                tier = _clean_str(row.get("tier"), "B").upper()
                if h_cid is not None:
                    hdbscan_lead_counts[h_cid] = hdbscan_lead_counts.get(h_cid, 0) + 1
                if fam is None:
                    continue
                bucket = leads_counts.setdefault(fam, {"total": 0, "tier_a": 0, "tier_b": 0})
                bucket["total"] += 1
                if tier == "A":
                    bucket["tier_a"] += 1
                else:
                    bucket["tier_b"] += 1

        # 2b. Cross-map HDBSCAN clusters <-> Ward families via parent_id
        hlab_path = CLUSTERING_HDBSCAN_DIR / "hdbscan_labels.csv"
        wlab_path = CLUSTERING_WARD_DIR / "ward_labels.csv"
        if hlab_path.exists() and wlab_path.exists():
            hlab = pd.read_csv(hlab_path, usecols=["parent_id", "cluster_hdbscan"])
            wlab = pd.read_csv(wlab_path, usecols=["parent_id", "ward_family"])
            merged = hlab.merge(wlab, on="parent_id", how="inner")
            merged = merged[merged["cluster_hdbscan"] != -1]

            total_per_h = merged.groupby("cluster_hdbscan").size().to_dict()
            pair_counts = (
                merged.groupby(["cluster_hdbscan", "ward_family"])
                .size()
                .reset_index(name="n")
                .sort_values("n", ascending=False)
                .drop_duplicates("cluster_hdbscan")
            )
            for _, row in pair_counts.iterrows():
                h_cid = int(row["cluster_hdbscan"])
                w_fam = int(row["ward_family"])
                if w_fam not in self.mined_family_ids:
                    continue
                n_in_dom = int(row["n"])
                n_tot = int(total_per_h.get(h_cid, n_in_dom))
                self.hdbscan_clusters[h_cid] = {
                    "hdbscan_cluster": h_cid,
                    "ward_family": w_fam,
                    "n_molecules": n_tot,
                    "ward_overlap_share": round(n_in_dom / max(n_tot, 1), 3),
                    "n_leads": hdbscan_lead_counts.get(h_cid, 0),
                    "n_rules": rule_counts_by_fam.get(w_fam, 0),
                }

            # Map each Ward family -> top HDBSCAN clusters (lead-bearing first, then largest)
            by_ward: dict[int, list[dict[str, Any]]] = {}
            for hc in self.hdbscan_clusters.values():
                by_ward.setdefault(hc["ward_family"], []).append(hc)
            for w_fam, hlist in by_ward.items():
                hlist.sort(key=lambda x: (-x["n_leads"], -x["n_molecules"]))
                self.ward_to_hdbscan[w_fam] = [x["hdbscan_cluster"] for x in hlist[:5]]

            # Attach top HDBSCAN clusters onto each rule
            for r in self.rules:
                r["hdbscan_clusters"] = self.ward_to_hdbscan.get(r["family"], [])
        else:
            for r in self.rules:
                r["hdbscan_clusters"] = []

        # 3. Load target_enrichment_family.csv
        tgt_enr_path = CLUSTERING_WARD_DIR / "target_enrichment_family.csv"
        if tgt_enr_path.exists():
            df_te = pd.read_csv(tgt_enr_path)
            for _, row in df_te.iterrows():
                fam = _clean_int(row.get("cluster"))
                if fam is None:
                    continue
                self.family_targets.setdefault(fam, []).append(
                    {
                        "target_chembl_id": _clean_str(row.get("target_chembl_id")),
                        "target_name": _clean_str(row.get("target_name")),
                        "potent_in_cluster": _clean_int(row.get("potent_in_cluster")) or 0,
                        "tested_in_cluster": _clean_int(row.get("tested_in_cluster")) or 0,
                        "share_in_cluster": _clean_float(row.get("share_in_cluster")) or 0.0,
                        "fold_enrichment": _clean_float(row.get("fold_enrichment")) or 0.0,
                        "q_value": _clean_float(row.get("q_value")),
                    }
                )
            for flist in self.family_targets.values():
                flist.sort(key=lambda x: (-x["fold_enrichment"], -x["potent_in_cluster"]))

        # 4. Load disease_enrichment_family.csv
        dis_enr_path = CLUSTERING_WARD_DIR / "disease_enrichment_family.csv"
        if dis_enr_path.exists():
            df_de = pd.read_csv(dis_enr_path)
            for _, row in df_de.iterrows():
                fam = _clean_int(row.get("cluster"))
                term = _clean_str(row.get("efo_term"))
                if fam is None or not term:
                    continue
                if term.lower() in {"neoplasm", "cancer", "carcinoma"}:
                    continue
                self.family_diseases.setdefault(fam, []).append(
                    {
                        "efo_term": term,
                        "n_in_cluster": _clean_int(row.get("n_in_cluster")) or 0,
                        "share_in_cluster": _clean_float(row.get("share_in_cluster")) or 0.0,
                        "fold_enrichment": _clean_float(row.get("fold_enrichment")) or 0.0,
                    }
                )
            for dlist in self.family_diseases.values():
                dlist.sort(key=lambda x: (-x["fold_enrichment"], -x["n_in_cluster"]))

        # 5. Load cluster_summary_family.csv (30 families, 35,263 molecules)
        fam_path = CLUSTERING_WARD_DIR / "cluster_summary_family.csv"
        if fam_path.exists():
            df_fam = pd.read_csv(fam_path)
            for _, row in df_fam.iterrows():
                fam = _clean_int(row.get("cluster"))
                if fam is None:
                    continue
                n_mols = _clean_int(row.get("n_molecules")) or 0
                self.total_clustered_molecules += n_mols
                examples_raw = _clean_str(row.get("example_approved"))
                examples = [e.strip() for e in examples_raw.split(",") if e.strip()]
                lc = leads_counts.get(fam, {"total": 0, "tier_a": 0, "tier_b": 0})

                self.families[fam] = {
                    "family_id": fam,
                    "n_molecules": n_mols,
                    "n_with_activity": _clean_int(row.get("n_with_activity")) or 0,
                    "n_scaffolds": _clean_int(row.get("n_scaffolds")) or 0,
                    "mean_intra_tanimoto": _clean_float(row.get("mean_intra_tanimoto")) or 0.0,
                    "top_scaffold_smiles": _clean_str(row.get("top_scaffold")) or None,
                    "top_scaffold_share": _clean_float(row.get("top_scaffold_share")) or 0.0,
                    "n_approved": _clean_int(row.get("n_approved")) or 0,
                    "example_approved": examples,
                    "top_kinase": _clean_str(row.get("top_kinase")) or "Mixed kinases",
                    "top_kinase_n": _clean_int(row.get("top_kinase_n")) or 0,
                    "top_kinase_fold": _clean_float(row.get("top_kinase_fold")) or 0.0,
                    "is_mined_for_rules": fam in self.mined_family_ids,
                    "n_rules": rule_counts_by_fam.get(fam, 0),
                    "n_strong_rules_lift3": strong_counts_by_fam.get(fam, 0),
                    "n_leads": lc["total"],
                    "n_tier_a_leads": lc["tier_a"],
                    "n_tier_b_leads": lc["tier_b"],
                    "top_diseases": [d["efo_term"] for d in self.family_diseases.get(fam, [])[:4]],
                }

        # 6. Load comparison_with_first_model.csv & side_check_scores.csv
        comp_path = RULES_DATA_DIR / "comparison_with_first_model.csv"
        if comp_path.exists():
            df_comp = pd.read_csv(comp_path)
            for _, row in df_comp.iterrows():
                self.comparison_rows.append(
                    {
                        "measure": _clean_str(row.get("Measure")),
                        "global_model": _clean_str(row.get("First model (global rules)")),
                        "per_family_model": _clean_str(row.get("This model (per-family rules)")),
                    }
                )

        scores_path = RULES_DATA_DIR / "side_check_scores.csv"
        if scores_path.exists():
            df_sc = pd.read_csv(scores_path)
            for _, row in df_sc.iterrows():
                self.side_check_scores.append(
                    {
                        "model": _clean_str(row.get("model")),
                        "roc_auc": _clean_float(row.get("ROC-AUC")) or 0.0,
                        "pr_auc": _clean_float(row.get("PR-AUC")) or 0.0,
                    }
                )

        logger.info(
            "Loaded DiscoveryService: %d clustered molecules across %d families (%d mined), %d rules",
            self.total_clustered_molecules,
            len(self.families),
            len(self.mined_family_ids),
            len(self.rules),
        )
