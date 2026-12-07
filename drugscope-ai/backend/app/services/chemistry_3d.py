"""Server-side RDKit 3D conformer generation with SQLite caching."""

from __future__ import annotations

import logging

from rdkit import Chem
from rdkit.Chem import AllChem

from app.models.database import get_cached_conformer, save_cached_conformer
from app.models.schemas import Conformer3DResponse, MoleculeSummary

logger = logging.getLogger(__name__)


def generate_3d_conformer(mol_summary: MoleculeSummary) -> Conformer3DResponse:
    """Generate (or retrieve cached) 3D SDF/MOL conformer for a small molecule via RDKit."""
    mid = mol_summary.molecule_chembl_id

    if mol_summary.molecule_type.lower() in {"antibody", "protein"}:
        return Conformer3DResponse(
            molecule_chembl_id=mid,
            available=False,
            format="none",
            reason=f"{mol_summary.name} is a biologic ({mol_summary.molecule_type}) and has no small-molecule 3D conformer.",
        )

    if not mol_summary.smiles:
        return Conformer3DResponse(
            molecule_chembl_id=mid,
            available=False,
            format="none",
            reason="SMILES string is missing in the raw ChEMBL dataset; 3D conformer cannot be generated.",
        )

    cached_sdf = get_cached_conformer(mid, mol_summary.smiles)
    if cached_sdf:
        return Conformer3DResponse(
            molecule_chembl_id=mid,
            available=True,
            format="sdf",
            sdf_block=cached_sdf,
            cached=True,
        )

    try:
        mol = Chem.MolFromSmiles(mol_summary.smiles)
        if mol is None:
            return Conformer3DResponse(
                molecule_chembl_id=mid,
                available=False,
                format="none",
                reason="RDKit could not parse the SMILES structure for this compound.",
            )

        mol_h = Chem.AddHs(mol)
        params = AllChem.ETKDGv3()
        params.randomSeed = 42
        status = AllChem.EmbedMolecule(mol_h, params)
        if status != 0:
            params.useRandomCoords = True
            status = AllChem.EmbedMolecule(mol_h, params)

        if status != 0:
            return Conformer3DResponse(
                molecule_chembl_id=mid,
                available=False,
                format="none",
                reason="RDKit 3D distance-geometry embedding did not converge for this structure.",
            )

        try:
            if AllChem.MMFFHasAllMoleculeParams(mol_h):
                AllChem.MMFFOptimizeMolecule(mol_h, maxIters=200)
            else:
                AllChem.UFFOptimizeMolecule(mol_h, maxIters=200)
        except Exception as opt_exc:
            logger.warning("Force-field optimization skipped for %s: %s", mid, opt_exc)

        mol_block = Chem.MolToMolBlock(mol_h)
        sdf_block = f"{mol_block}\n$$$$\n"
        save_cached_conformer(mid, mol_summary.smiles, sdf_block)

        return Conformer3DResponse(
            molecule_chembl_id=mid,
            available=True,
            format="sdf",
            sdf_block=sdf_block,
            cached=False,
        )
    except Exception as exc:
        logger.exception("3D conformer generation failed for %s", mid)
        return Conformer3DResponse(
            molecule_chembl_id=mid,
            available=False,
            format="none",
            reason=f"3D conformer generation error: {exc}",
        )
