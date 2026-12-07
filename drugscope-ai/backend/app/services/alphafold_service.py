"""Resolve ChEMBL target IDs -> UniProt accessions -> AlphaFold DB 3D structures."""

from __future__ import annotations

import logging
from typing import Optional

import httpx

from app.config import ALPHAFOLD_API_BASE, CHEMBL_API_BASE
from app.models.database import get_cached_alphafold, save_cached_alphafold
from app.models.schemas import AlphaFoldStructureResponse

logger = logging.getLogger(__name__)


async def resolve_target_alphafold(
    target_chembl_id: str,
    target_name: str,
) -> AlphaFoldStructureResponse:
    """Map target_chembl_id -> UniProt accession via ChEMBL API, then fetch AlphaFold DB metadata."""
    cached = get_cached_alphafold(target_chembl_id)
    if cached is not None:
        return AlphaFoldStructureResponse(**cached, cached=True)

    uniprot_acc: Optional[str] = None
    gene_name: Optional[str] = None

    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            # 1. Query ChEMBL Target API for UniProt component accession
            chembl_url = f"{CHEMBL_API_BASE}/target/{target_chembl_id}.json"
            resp = await client.get(chembl_url, headers={"Accept": "application/json"})
            if resp.status_code != 200:
                return AlphaFoldStructureResponse(
                    target_chembl_id=target_chembl_id,
                    target_name=target_name,
                    available=False,
                    reason=f"ChEMBL API returned HTTP {resp.status_code} for {target_chembl_id}.",
                )
            data = resp.json()
            components = data.get("target_components") or []
            for comp in components:
                acc = comp.get("accession")
                if acc:
                    uniprot_acc = str(acc).strip()
                    # Extract primary gene symbol if present
                    for syn in comp.get("target_component_synonyms") or []:
                        if syn.get("syn_type") == "GENE_SYMBOL" and syn.get("component_synonym"):
                            gene_name = str(syn["component_synonym"]).strip()
                            break
                    break

            if not uniprot_acc:
                payload = AlphaFoldStructureResponse(
                    target_chembl_id=target_chembl_id,
                    target_name=target_name,
                    available=False,
                    reason="No single UniProt accession mapped for this ChEMBL target (e.g. protein family or complex).",
                )
                save_cached_alphafold(target_chembl_id, payload.model_dump(exclude={"cached"}))
                return payload

            # 2. Query AlphaFold DB Prediction API
            af_url = f"{ALPHAFOLD_API_BASE}/{uniprot_acc}"
            af_resp = await client.get(af_url, headers={"Accept": "application/json"})
            if af_resp.status_code != 200:
                payload = AlphaFoldStructureResponse(
                    target_chembl_id=target_chembl_id,
                    target_name=target_name,
                    available=False,
                    uniprot_accession=uniprot_acc,
                    gene_name=gene_name,
                    reason=f"AlphaFold DB has no predicted structure for UniProt {uniprot_acc}.",
                )
                save_cached_alphafold(target_chembl_id, payload.model_dump(exclude={"cached"}))
                return payload

            af_list = af_resp.json()
            if not isinstance(af_list, list) or not af_list:
                payload = AlphaFoldStructureResponse(
                    target_chembl_id=target_chembl_id,
                    target_name=target_name,
                    available=False,
                    uniprot_accession=uniprot_acc,
                    gene_name=gene_name,
                    reason=f"AlphaFold DB returned an empty entry list for UniProt {uniprot_acc}.",
                )
                save_cached_alphafold(target_chembl_id, payload.model_dump(exclude={"cached"}))
                return payload

            entry = af_list[0]
            payload = AlphaFoldStructureResponse(
                target_chembl_id=target_chembl_id,
                target_name=target_name,
                available=True,
                uniprot_accession=uniprot_acc,
                gene_name=entry.get("gene") or gene_name,
                alphafold_entry_id=entry.get("entryId"),
                cif_url=entry.get("cifUrl"),
                pdb_url=entry.get("pdbUrl"),
                pae_image_url=entry.get("paeImageUrl"),
                alphafold_page_url=f"https://alphafold.ebi.ac.uk/entry/{uniprot_acc}",
                model_version=entry.get("latestVersion"),
                mean_plddt=entry.get("globalMetricValue"),
            )
            save_cached_alphafold(target_chembl_id, payload.model_dump(exclude={"cached"}))
            return payload

    except httpx.TimeoutException:
        return AlphaFoldStructureResponse(
            target_chembl_id=target_chembl_id,
            target_name=target_name,
            available=False,
            uniprot_accession=uniprot_acc,
            gene_name=gene_name,
            reason="Timed out contacting ChEMBL / AlphaFold DB APIs. Please retry.",
        )
    except Exception as exc:
        logger.exception("AlphaFold resolution failed for %s", target_chembl_id)
        return AlphaFoldStructureResponse(
            target_chembl_id=target_chembl_id,
            target_name=target_name,
            available=False,
            uniprot_accession=uniprot_acc,
            gene_name=gene_name,
            reason=f"AlphaFold lookup error: {exc}",
        )
