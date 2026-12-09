"""API router for Chemical Families (35,263 molecules), Rule Explorer, and Model Benchmarks."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.config import RESEARCH_DISCLAIMER
from app.state import state

router = APIRouter(prefix="/api", tags=["discovery"])


@router.get("/families")
def list_chemical_families(
    only_mined: bool = Query(default=False, description="Only the 24 families mined for association rules"),
    search: Optional[str] = Query(default=None),
) -> dict:
    disc = state.get_discovery()
    q = search.strip().lower() if search else None

    items = []
    for fam in disc.families.values():
        if only_mined and not fam["is_mined_for_rules"]:
            continue
        if q:
            hay = " ".join(
                [
                    f"family {fam['family_id']}",
                    fam["top_kinase"],
                    " ".join(fam["example_approved"]),
                    " ".join(fam["top_diseases"]),
                ]
            ).lower()
            if q not in hay:
                continue
        items.append(fam)

    items.sort(key=lambda f: (-f["n_leads"], -f["n_strong_rules_lift3"], -f["n_molecules"]))
    return {
        "total_clustered_molecules": disc.total_clustered_molecules,
        "total_families": len(disc.families),
        "mined_families_count": len(disc.mined_family_ids),
        "items": items,
    }


@router.get("/families/{family_id}")
def get_chemical_family_detail(family_id: int) -> dict:
    disc = state.get_discovery()
    engine = state.get_engine()

    fam = disc.families.get(family_id)
    if fam is None:
        raise HTTPException(status_code=404, detail=f"Chemical family #{family_id} not found.")

    top_rules = [r for r in disc.rules if r["family"] == family_id][:30]

    # Collect association-rule leads belonging to this family
    fam_leads = []
    for h in engine.hypotheses.values():
        if h.source == "association_rule_lead" and h.explainability.rule_evidence:
            if h.explainability.rule_evidence[0].family == family_id:
                fam_leads.append(
                    {
                        "id": h.id,
                        "candidate": h.molecule_chembl_id,
                        "tier": h.tier,
                        "target_name": h.target_name,
                        "disease": h.disease,
                        "known_reference_drug": h.known_reference_drug,
                        "tanimoto_similarity": h.tanimoto_similarity,
                        "rule_lift": h.rule_lift,
                        "rule_confidence": h.rule_confidence,
                    }
                )

    return {
        **fam,
        "enriched_targets": disc.family_targets.get(family_id, [])[:12],
        "enriched_diseases": disc.family_diseases.get(family_id, [])[:10],
        "top_rules": top_rules,
        "leads": fam_leads,
    }


@router.get("/rules")
def list_association_rules(
    clustering_method: str = Query(default="all", description="all | ward | hdbscan"),
    family: Optional[int] = Query(default=None, description="Ward chemical family ID"),
    hdbscan_cluster: Optional[int] = Query(default=None, description="HDBSCAN micro-cluster ID"),
    search: Optional[str] = Query(default=None),
    min_lift: float = Query(default=1.0, ge=0.0),
    min_confidence: float = Query(default=0.0, ge=0.0, le=1.0),
    only_target_rules: bool = Query(default=False),
    sort_by: str = Query(default="lift", description="lift | confidence | n_molecules"),
    sort_dir: str = Query(default="desc", description="desc | asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
) -> dict:
    disc = state.get_discovery()
    q = search.strip().lower() if search else None

    effective_family = family
    selected_hdbscan_info = None
    if hdbscan_cluster is not None:
        selected_hdbscan_info = disc.hdbscan_clusters.get(hdbscan_cluster)
        if selected_hdbscan_info is not None:
            effective_family = selected_hdbscan_info["ward_family"]
        else:
            effective_family = -9999

    matched = []
    for r in disc.rules:
        if effective_family is not None and r["family"] != effective_family:
            continue
        if clustering_method == "hdbscan" and not r.get("hdbscan_clusters"):
            continue
        if r["lift"] < min_lift:
            continue
        if r["confidence"] < min_confidence:
            continue
        if only_target_rules and not r["is_target_rule"]:
            continue
        if q:
            h_str = " ".join(f"hdbscan {c}" for c in r.get("hdbscan_clusters", []))
            hay = f"ward {r['family']} {h_str} {r['rule_raw']} {r['rule_plain_english']} {r['target_name'] or ''}".lower()
            if q not in hay:
                continue
        matched.append(r)

    sort_key = sort_by if sort_by in {"lift", "confidence", "n_molecules"} else "lift"
    matched.sort(key=lambda r: r.get(sort_key) or 0, reverse=sort_dir != "asc")

    total = len(matched)
    start = (page - 1) * page_size

    # Top HDBSCAN clusters mapped to mined Ward families (lead-bearing first, then largest)
    hdbscan_options = sorted(
        disc.hdbscan_clusters.values(),
        key=lambda x: (-x["n_leads"], -x["n_molecules"]),
    )[:150]

    return {
        "items": matched[start : start + page_size],
        "total": total,
        "page": page,
        "page_size": page_size,
        "clustering_method": clustering_method,
        "mined_families": sorted(disc.mined_family_ids),
        "total_hdbscan_mapped": len(disc.hdbscan_clusters),
        "hdbscan_clusters": hdbscan_options,
        "selected_hdbscan": selected_hdbscan_info,
    }


@router.get("/models/benchmarks")
def get_model_benchmarks() -> dict:
    disc = state.get_discovery()
    engine = state.get_engine()

    tier_a = sum(
        1 for h in engine.hypotheses.values() if h.source == "association_rule_lead" and h.tier == "Tier A"
    )
    tier_b = sum(
        1 for h in engine.hypotheses.values() if h.source == "association_rule_lead" and h.tier == "Tier B"
    )

    return {
        "total_clustered_molecules": disc.total_clustered_molecules,
        "total_families": len(disc.families),
        "mined_families": len(disc.mined_family_ids),
        "total_rules": len(disc.rules),
        "tier_a_leads": tier_a,
        "tier_b_leads": tier_b,
        "comparison": disc.comparison_rows,
        "side_check_scores": disc.side_check_scores,
        "scientific_interpretation": [
            "Ranking potency with patterns found inside each compound group reaches 0.617 ranking accuracy on compounds that were not used to find the patterns, against 0.706 for patterns found across all compounds and 0.861 for a reference statistical model on the raw chemistry.",
            "In exchange, searching inside each of the 24 compound groups finds strong, readable patterns (3× or more above chance) for 43 different kinases, against only 4 kinases when all compounds are pooled.",
            "The 37 Measured (Tier A) leads have a potency already measured on the kinase; the 22 Untested (Tier B) leads have never been measured on the suggested kinase and are the new lab experiments to run.",
            "Everything here is a shortlist of hypotheses for lab testing, never proof that a compound works and never a clinical recommendation.",
        ],
        "disclaimer": RESEARCH_DISCLAIMER,
    }
