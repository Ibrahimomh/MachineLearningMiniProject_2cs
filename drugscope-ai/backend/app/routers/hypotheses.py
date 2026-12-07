"""Hypothesis listing, filtering, statistics, and detailed explainability endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.config import RESEARCH_DISCLAIMER
from app.models.database import get_latest_review_summary_map, get_reviews_for_hypothesis
from app.models.schemas import (
    FilterOptionsResponse,
    HypothesisDetail,
    PaginatedHypothesesResponse,
    PlatformStatsResponse,
)
from app.state import state

router = APIRouter(prefix="/api", tags=["hypotheses"])


@router.get("/stats", response_model=PlatformStatsResponse)
def get_platform_stats() -> PlatformStatsResponse:
    ds = state.get_dataset()
    engine = state.get_engine()
    review_map = get_latest_review_summary_map()

    rule_count = sum(1 for h in engine.hypotheses.values() if h.source == "association_rule_lead")
    bio_count = sum(1 for h in engine.hypotheses.values() if h.source == "bioactivity_repurposing")
    small_with_smiles = sum(1 for m in ds.molecules.values() if m.has_smiles)
    no_smiles = len(ds.molecules) - small_with_smiles

    validated = sum(1 for st, _, _ in review_map.values() if st == "validate")
    rejected = sum(1 for st, _, _ in review_map.values() if st == "reject")
    needs_exp = sum(1 for st, _, _ in review_map.values() if st == "needs_experiment")

    return PlatformStatsResponse(
        total_hypotheses=len(engine.hypotheses),
        rule_lead_hypotheses=rule_count,
        bioactivity_hypotheses=bio_count,
        total_molecules=len(ds.molecules),
        small_molecules_with_smiles=small_with_smiles,
        biologics_or_no_smiles=no_smiles,
        total_targets=len(ds.targets),
        total_assays=len(ds.activities),
        total_association_rules=len(ds.rules_df),
        reviewed_count=len(review_map),
        validated_count=validated,
        rejected_count=rejected,
        needs_experiment_count=needs_exp,
        disclaimer=RESEARCH_DISCLAIMER,
    )


@router.get("/hypotheses/filters", response_model=FilterOptionsResponse)
def get_filter_options() -> FilterOptionsResponse:
    engine = state.get_engine()
    diseases = sorted({h.disease for h in engine.hypotheses.values()})
    targets = sorted({h.target_name for h in engine.hypotheses.values()})
    mol_types = sorted({h.molecule_type for h in engine.hypotheses.values()})
    return FilterOptionsResponse(
        diseases=diseases,
        targets=targets,
        molecule_types=mol_types,
        sources=["association_rule_lead", "bioactivity_repurposing"],
        tiers=["Tier A", "Tier B", "Tier C"],
    )


@router.get("/hypotheses", response_model=PaginatedHypothesesResponse)
def list_hypotheses(
    search: Optional[str] = Query(default=None, description="Search molecule, target, disease, or ChEMBL ID"),
    source: Optional[str] = Query(default=None, description="association_rule_lead | bioactivity_repurposing"),
    tier: Optional[str] = Query(default=None, description="Tier A | Tier B | Tier C"),
    disease: Optional[str] = Query(default=None),
    target: Optional[str] = Query(default=None),
    molecule_type: Optional[str] = Query(default=None),
    review_status: Optional[str] = Query(default=None, description="unreviewed | validate | reject | needs_experiment"),
    min_phase: Optional[float] = Query(default=None, ge=0, le=4),
    min_pchembl: Optional[float] = Query(default=None, ge=0, le=15),
    only_with_smiles: bool = Query(default=False),
    sort_by: str = Query(default="confidence_score", description="confidence_score | best_pchembl | rule_lift | molecule_name"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PaginatedHypothesesResponse:
    engine = state.get_engine()
    review_map = get_latest_review_summary_map()

    q = search.strip().lower() if search else None
    matched = []

    for hid in engine.ordered_ids:
        h = engine.hypotheses[hid]
        r_status = review_map.get(hid, ("unreviewed", 0, None))[0]

        if source and h.source != source:
            continue
        if tier and h.tier != tier:
            continue
        if disease and h.disease.lower() != disease.strip().lower():
            continue
        if target and h.target_name.lower() != target.strip().lower():
            continue
        if molecule_type and h.molecule_type.lower() != molecule_type.strip().lower():
            continue
        if review_status and r_status != review_status:
            continue
        if min_phase is not None and (h.molecule_max_phase or 0.0) < min_phase:
            continue
        if min_pchembl is not None and (h.best_pchembl or 0.0) < min_pchembl:
            continue
        if only_with_smiles and not h.molecule_has_smiles:
            continue
        if q:
            haystack = " ".join(
                filter(
                    None,
                    [
                        h.id,
                        h.molecule_chembl_id,
                        h.molecule_name,
                        h.target_chembl_id,
                        h.target_name,
                        h.disease,
                        h.known_reference_drug,
                        h.short_rationale,
                    ],
                )
            ).lower()
            if q not in haystack:
                continue

        matched.append(engine.to_summary(h, review_map))

    if sort_by == "best_pchembl":
        matched.sort(key=lambda x: (x.best_pchembl is not None, x.best_pchembl or 0.0), reverse=True)
    elif sort_by == "rule_lift":
        matched.sort(key=lambda x: (x.rule_lift is not None, x.rule_lift or 0.0), reverse=True)
    elif sort_by == "molecule_name":
        matched.sort(key=lambda x: x.molecule_name.lower())
    else:
        tier_rank = {"Tier A": 0, "Tier B": 1, "Tier C": 2}
        matched.sort(key=lambda x: (tier_rank[x.tier], -x.confidence_score))

    total = len(matched)
    start = (page - 1) * page_size
    end = start + page_size

    return PaginatedHypothesesResponse(
        items=matched[start:end],
        total=total,
        page=page,
        page_size=page_size,
        disclaimer=RESEARCH_DISCLAIMER,
    )


@router.get("/hypotheses/{hypothesis_id}", response_model=HypothesisDetail)
def get_hypothesis_detail(hypothesis_id: str) -> HypothesisDetail:
    engine = state.get_engine()
    detail = engine.hypotheses.get(hypothesis_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Hypothesis '{hypothesis_id}' not found.")

    reviews = get_reviews_for_hypothesis(hypothesis_id)
    latest_status = reviews[0].decision if reviews else "unreviewed"
    latest_reviewer = reviews[0].reviewer_name if reviews else None

    return detail.model_copy(
        update={
            "reviews": reviews,
            "review_status": latest_status,
            "review_count": len(reviews),
            "latest_reviewer": latest_reviewer,
        }
    )
