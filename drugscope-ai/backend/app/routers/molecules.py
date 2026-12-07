"""Molecule catalog, detail, and server-side RDKit 3D conformer endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.models.schemas import Conformer3DResponse, MoleculeDetail, MoleculeSummary
from app.services.chemistry_3d import generate_3d_conformer
from app.state import state

router = APIRouter(prefix="/api/molecules", tags=["molecules"])


@router.get("", response_model=dict)
def list_molecules(
    search: Optional[str] = Query(default=None),
    molecule_type: Optional[str] = Query(default=None),
    only_approved: bool = Query(default=False),
    only_with_smiles: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
) -> dict:
    ds = state.get_dataset()
    q = search.strip().lower() if search else None

    items: list[MoleculeSummary] = []
    for mol in ds.molecules.values():
        if molecule_type and mol.molecule_type.lower() != molecule_type.strip().lower():
            continue
        if only_approved and (mol.max_phase or 0.0) < 4.0:
            continue
        if only_with_smiles and not mol.has_smiles:
            continue
        if q:
            hay = f"{mol.molecule_chembl_id} {mol.name} {mol.molecule_type}".lower()
            if q not in hay:
                continue
        items.append(mol)

    items.sort(key=lambda m: (-(m.max_phase or -1.0), not m.has_smiles, m.name.lower()))
    total = len(items)
    start = (page - 1) * page_size
    return {
        "items": items[start : start + page_size],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{molecule_chembl_id}", response_model=MoleculeDetail)
def get_molecule_detail(molecule_chembl_id: str) -> MoleculeDetail:
    ds = state.get_dataset()
    engine = state.get_engine()
    mol = ds.molecules.get(molecule_chembl_id)
    if mol is None:
        raise HTTPException(status_code=404, detail=f"Molecule '{molecule_chembl_id}' not found.")

    hyp_count = sum(1 for h in engine.hypotheses.values() if h.molecule_chembl_id == molecule_chembl_id)
    return MoleculeDetail(
        **mol.model_dump(),
        indications=ds.indications_by_mol.get(molecule_chembl_id, [])[:20],
        mechanisms=ds.mechanisms_by_mol.get(molecule_chembl_id, [])[:20],
        top_activities=ds.activities_by_mol.get(molecule_chembl_id, [])[:20],
        hypothesis_count=hyp_count,
    )


@router.get("/{molecule_chembl_id}/conformer", response_model=Conformer3DResponse)
def get_molecule_3d_conformer(molecule_chembl_id: str) -> Conformer3DResponse:
    ds = state.get_dataset()
    mol = ds.molecules.get(molecule_chembl_id)
    if mol is None:
        raise HTTPException(status_code=404, detail=f"Molecule '{molecule_chembl_id}' not found.")
    return generate_3d_conformer(mol)
