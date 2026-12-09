"""Kinase target directory, detail, and ChEMBL -> UniProt -> AlphaFold 3D structure endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.models.schemas import AlphaFoldStructureResponse, TargetDetail, TargetSummary
from app.services.alphafold_service import resolve_target_alphafold
from app.state import state

router = APIRouter(prefix="/api/targets", tags=["targets"])


@router.get("", response_model=dict)
def list_targets(
    search: Optional[str] = Query(default=None),
    only_with_hypotheses: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
) -> dict:
    ds = state.get_dataset()
    q = search.strip().lower() if search else None

    items: list[TargetSummary] = []
    for tgt in ds.targets.values():
        if only_with_hypotheses and tgt.hypothesis_count == 0:
            continue
        if q:
            hay = f"{tgt.target_chembl_id} {tgt.pref_name} {' '.join(tgt.top_diseases)}".lower()
            if q not in hay:
                continue
        items.append(tgt)

    items.sort(key=lambda t: (-t.hypothesis_count, -t.approved_drug_count, -t.active_molecule_count, t.pref_name.lower()))
    total = len(items)
    start = (page - 1) * page_size
    return {
        "items": items[start : start + page_size],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{target_chembl_id}", response_model=TargetDetail)
def get_target_detail(target_chembl_id: str) -> TargetDetail:
    ds = state.get_dataset()
    tgt = ds.targets.get(target_chembl_id)
    if tgt is None:
        raise HTTPException(status_code=404, detail=f"Target '{target_chembl_id}' not found.")

    rules_count = len(ds.rules_by_target_name.get(tgt.pref_name.lower(), []))
    return TargetDetail(
        **tgt.model_dump(),
        mechanisms=ds.mechanisms_by_target.get(target_chembl_id, [])[:20],
        top_activities=ds.activities_by_target.get(target_chembl_id, [])[:20],
        association_rules_count=rules_count,
    )


@router.get("/{target_chembl_id}/structure", response_model=AlphaFoldStructureResponse)
async def get_target_alphafold_structure(target_chembl_id: str) -> AlphaFoldStructureResponse:
    ds = state.get_dataset()
    tgt = ds.targets.get(target_chembl_id)
    if tgt is None:
        raise HTTPException(status_code=404, detail=f"Target '{target_chembl_id}' not found.")
    return await resolve_target_alphafold(target_chembl_id, tgt.pref_name)

