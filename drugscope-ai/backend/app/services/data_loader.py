"""Raw ChEMBL CSV and association-rule ingestion with graceful data-quality handling."""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from typing import Any, Optional

import pandas as pd
from rdkit import Chem
from rdkit.Chem import Descriptors, Lipinski, rdMolDescriptors

from app.config import RAW_DATA_DIR, RULES_DATA_DIR
from app.models.schemas import (
    ActivityRecord,
    IndicationRecord,
    MechanismRecord,
    MoleculeSummary,
    TargetSummary,
)

logger = logging.getLogger(__name__)


def _clean_str(val: Any, default: str = "") -> str:
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return default
    text = str(val).strip()
    if text.lower() in {"nan", "none", "null", ""}:
        return default
    return text


def _clean_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    try:
        f = float(val)
        return None if math.isnan(f) or math.isinf(f) else round(f, 4)
    except (TypeError, ValueError):
        return None


def _clean_int(val: Any) -> Optional[int]:
    f = _clean_float(val)
    return int(round(f)) if f is not None else None


def _compute_rdkit_descriptors(smiles: str) -> dict[str, Any]:
    """Compute physicochemical descriptors via RDKit for rule-lead candidates not in molecules_raw.csv."""
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        return {}
    mw = round(float(Descriptors.MolWt(mol)), 2)
    alogp = round(float(Descriptors.MolLogP(mol)), 2)
    hbd = int(Lipinski.NumHDonors(mol))
    hba = int(Lipinski.NumHAcceptors(mol))
    psa = round(float(rdMolDescriptors.CalcTPSA(mol)), 2)
    rtb = int(Lipinski.NumRotatableBonds(mol))
    arom = int(rdMolDescriptors.CalcNumAromaticRings(mol))
    ro5 = int(mw > 500) + int(alogp > 5) + int(hbd > 5) + int(hba > 10)
    try:
        inchi_key = Chem.MolToInchiKey(mol)
    except Exception:
        inchi_key = None
    return {
        "mol_weight": mw,
        "alogp": alogp,
        "hbd": float(hbd),
        "hba": float(hba),
        "psa": psa,
        "rtb": float(rtb),
        "aromatic_rings": float(arom),
        "ro5_violations": ro5,
        "inchi_key": inchi_key,
    }


@dataclass
class DrugScopeDataset:
    molecules: dict[str, MoleculeSummary] = field(default_factory=dict)
    molecule_name_to_id: dict[str, str] = field(default_factory=dict)
    targets: dict[str, TargetSummary] = field(default_factory=dict)
    target_name_to_id: dict[str, str] = field(default_factory=dict)
    mechanisms: list[MechanismRecord] = field(default_factory=list)
    activities: list[ActivityRecord] = field(default_factory=list)
    indications: list[IndicationRecord] = field(default_factory=list)
    leads_df: pd.DataFrame = field(default_factory=pd.DataFrame)
    rules_df: pd.DataFrame = field(default_factory=pd.DataFrame)

    # Indexed lookup maps for fast API responses
    activities_by_mol: dict[str, list[ActivityRecord]] = field(default_factory=dict)
    activities_by_target: dict[str, list[ActivityRecord]] = field(default_factory=dict)
    mechanisms_by_mol: dict[str, list[MechanismRecord]] = field(default_factory=dict)
    mechanisms_by_target: dict[str, list[MechanismRecord]] = field(default_factory=dict)
    indications_by_mol: dict[str, list[IndicationRecord]] = field(default_factory=dict)
    rules_by_target_name: dict[str, list[dict[str, Any]]] = field(default_factory=dict)


def load_dataset() -> DrugScopeDataset:
    """Load, clean, deduplicate, and index the 5 raw ChEMBL CSVs plus association rules."""
    ds = DrugScopeDataset()

    # 1. Load molecules_raw.csv
    mol_path = RAW_DATA_DIR / "molecules_raw.csv"
    mol_df = pd.read_csv(mol_path).drop_duplicates(subset=["molecule_chembl_id"], keep="first")

    for _, row in mol_df.iterrows():
        chembl_id = _clean_str(row.get("molecule_chembl_id"))
        if not chembl_id:
            continue
        name = _clean_str(row.get("name")) or chembl_id
        mol_type = _clean_str(row.get("molecule_type"), "Unknown")
        smiles = _clean_str(row.get("smiles")) or None
        has_smiles = bool(smiles)
        is_small = mol_type.lower() == "small molecule" and has_smiles
        ro5 = _clean_int(row.get("ro5_violations"))

        notes: list[str] = []
        if mol_type.lower() in {"antibody", "protein"}:
            notes.append(f"Biologic ({mol_type}) — no small-molecule SMILES or 3D conformer available.")
        elif not has_smiles:
            notes.append("SMILES structure missing in raw ChEMBL extract; 2D/3D rendering unavailable.")
        if ro5 is not None and ro5 >= 2:
            notes.append(f"{ro5} Lipinski Rule-of-5 violations (may impact oral bioavailability).")

        mol = MoleculeSummary(
            molecule_chembl_id=chembl_id,
            name=name,
            max_phase=_clean_float(row.get("max_phase")),
            first_approval=_clean_int(row.get("first_approval")),
            molecule_type=mol_type,
            smiles=smiles,
            inchi_key=_clean_str(row.get("inchi_key")) or None,
            mol_weight=_clean_float(row.get("mol_weight")),
            alogp=_clean_float(row.get("alogp")),
            hbd=_clean_float(row.get("hbd")),
            hba=_clean_float(row.get("hba")),
            psa=_clean_float(row.get("psa")),
            rtb=_clean_float(row.get("rtb")),
            aromatic_rings=_clean_float(row.get("aromatic_rings")),
            ro5_violations=ro5,
            is_small_molecule=is_small,
            has_smiles=has_smiles,
            data_quality_notes=notes,
        )
        ds.molecules[chembl_id] = mol
        ds.molecule_name_to_id[name.upper()] = chembl_id

    # 2. Load targets_raw.csv
    tgt_path = RAW_DATA_DIR / "targets_raw.csv"
    tgt_df = pd.read_csv(tgt_path).drop_duplicates(subset=["target_chembl_id"], keep="first")
    for _, row in tgt_df.iterrows():
        tid = _clean_str(row.get("target_chembl_id"))
        if not tid:
            continue
        pref_name = _clean_str(row.get("pref_name")) or tid
        tgt = TargetSummary(
            target_chembl_id=tid,
            pref_name=pref_name,
            organism=_clean_str(row.get("organism"), "Homo sapiens"),
            target_type=_clean_str(row.get("target_type"), "SINGLE PROTEIN"),
        )
        ds.targets[tid] = tgt
        ds.target_name_to_id[pref_name.lower()] = tid

    # 3. Load mechanisms_raw.csv
    mech_path = RAW_DATA_DIR / "mechanisms_raw.csv"
    mech_df = pd.read_csv(mech_path).drop_duplicates(
        subset=["molecule_chembl_id", "target_chembl_id", "action_type", "mechanism_of_action"]
    )
    for _, row in mech_df.iterrows():
        mid = _clean_str(row.get("molecule_chembl_id"))
        tid = _clean_str(row.get("target_chembl_id"))
        if not mid or not tid:
            continue
        rec = MechanismRecord(
            molecule_chembl_id=mid,
            target_chembl_id=tid,
            action_type=_clean_str(row.get("action_type"), "MODULATOR"),
            mechanism_of_action=_clean_str(row.get("mechanism_of_action"), "Unspecified mechanism"),
            max_phase=_clean_float(row.get("max_phase")),
        )
        ds.mechanisms.append(rec)
        ds.mechanisms_by_mol.setdefault(mid, []).append(rec)
        ds.mechanisms_by_target.setdefault(tid, []).append(rec)

    # 4. Load activities_raw.csv (deduplicate exact assay-molecule-target-type-value tuples)
    act_path = RAW_DATA_DIR / "activities_raw.csv"
    act_df = pd.read_csv(act_path).drop_duplicates(
        subset=["assay_chembl_id", "molecule_chembl_id", "target_chembl_id", "standard_type", "standard_value"]
    )
    for _, row in act_df.iterrows():
        mid = _clean_str(row.get("molecule_chembl_id"))
        tid = _clean_str(row.get("target_chembl_id"))
        if not mid or not tid:
            continue
        rec = ActivityRecord(
            assay_chembl_id=_clean_str(row.get("assay_chembl_id"), "UNKNOWN"),
            molecule_chembl_id=mid,
            target_chembl_id=tid,
            target_pref_name=_clean_str(row.get("target_pref_name"))
            or (ds.targets[tid].pref_name if tid in ds.targets else tid),
            standard_type=_clean_str(row.get("standard_type"), "Activity"),
            standard_value=_clean_float(row.get("standard_value")),
            standard_units=_clean_str(row.get("standard_units")) or None,
            pchembl_value=_clean_float(row.get("pchembl_value")),
        )
        ds.activities.append(rec)
        ds.activities_by_mol.setdefault(mid, []).append(rec)
        ds.activities_by_target.setdefault(tid, []).append(rec)

    # Sort activities by pChEMBL descending for fast top-k lookup
    for acts in ds.activities_by_mol.values():
        acts.sort(key=lambda a: a.pchembl_value if a.pchembl_value is not None else -1.0, reverse=True)
    for acts in ds.activities_by_target.values():
        acts.sort(key=lambda a: a.pchembl_value if a.pchembl_value is not None else -1.0, reverse=True)

    # 5. Load indications_raw.csv
    ind_path = RAW_DATA_DIR / "indications_raw.csv"
    ind_df = pd.read_csv(ind_path).drop_duplicates(
        subset=["molecule_chembl_id", "mesh_heading", "efo_term"]
    )
    for _, row in ind_df.iterrows():
        mid = _clean_str(row.get("molecule_chembl_id"))
        mesh = _clean_str(row.get("mesh_heading"))
        efo = _clean_str(row.get("efo_term")) or None
        if not mid or (not mesh and not efo):
            continue
        rec = IndicationRecord(
            molecule_chembl_id=mid,
            mesh_heading=mesh or (efo or "Unspecified disease"),
            efo_term=efo,
            max_phase_for_ind=_clean_float(row.get("max_phase_for_ind")),
        )
        ds.indications.append(rec)
        ds.indications_by_mol.setdefault(mid, []).append(rec)

    for inds in ds.indications_by_mol.values():
        inds.sort(key=lambda i: i.max_phase_for_ind if i.max_phase_for_ind is not None else -1.0, reverse=True)

    # 6. Load association-rule model results (leads_table.csv & rules_by_family.csv)
    leads_path = RULES_DATA_DIR / "leads_table.csv"
    if leads_path.exists():
        ds.leads_df = pd.read_csv(leads_path)
        # Ensure rule-lead candidate molecules are registered in ds.molecules with RDKit descriptors
        for _, row in ds.leads_df.iterrows():
            cand_id = _clean_str(row.get("candidate"))
            smiles = _clean_str(row.get("smiles")) or None
            if not cand_id or cand_id in ds.molecules:
                continue
            desc = _compute_rdkit_descriptors(smiles) if smiles else {}
            ro5 = desc.get("ro5_violations")
            notes = ["Candidate found through a chemical pattern; preclinical or unapproved in the ChEMBL data."]
            if ro5 is not None and ro5 >= 2:
                notes.append(f"Breaks {ro5} of Lipinski's rule-of-five guidelines for drug-likeness (computed from the structure).")
            ds.molecules[cand_id] = MoleculeSummary(
                molecule_chembl_id=cand_id,
                name=cand_id,
                max_phase=0.0,
                first_approval=None,
                molecule_type="Small molecule",
                smiles=smiles,
                inchi_key=desc.get("inchi_key"),
                mol_weight=desc.get("mol_weight"),
                alogp=desc.get("alogp"),
                hbd=desc.get("hbd"),
                hba=desc.get("hba"),
                psa=desc.get("psa"),
                rtb=desc.get("rtb"),
                aromatic_rings=desc.get("aromatic_rings"),
                ro5_violations=ro5,
                is_small_molecule=bool(smiles),
                has_smiles=bool(smiles),
                data_quality_notes=notes,
            )

    rules_path = RULES_DATA_DIR / "rules_by_family.csv"
    if rules_path.exists():
        ds.rules_df = pd.read_csv(rules_path)
        target_rules = ds.rules_df[ds.rules_df["then"].astype(str).str.contains("TARGET:", na=False)]
        for _, row in target_rules.iterrows():
            then_str = _clean_str(row.get("then"))
            for part in then_str.split("+"):
                part = part.strip()
                if part.startswith("TARGET:"):
                    tname = part.replace("TARGET:", "", 1).strip().lower()
                    ds.rules_by_target_name.setdefault(tname, []).append(
                        {
                            "family": _clean_int(row.get("family")),
                            "if": _clean_str(row.get("if")),
                            "then": then_str,
                            "n_molecules": _clean_int(row.get("n_molecules")),
                            "support": _clean_float(row.get("support")),
                            "confidence": _clean_float(row.get("confidence")),
                            "lift": _clean_float(row.get("lift")),
                        }
                    )
        for rlist in ds.rules_by_target_name.values():
            rlist.sort(key=lambda r: (r.get("lift") or 0.0, r.get("confidence") or 0.0), reverse=True)

    # 7. Populate target summary aggregates
    for tid, tgt in ds.targets.items():
        active_mols = {
            a.molecule_chembl_id
            for a in ds.activities_by_target.get(tid, [])
            if a.pchembl_value is not None and a.pchembl_value >= 6.0
        }
        mech_mols = {m.molecule_chembl_id for m in ds.mechanisms_by_target.get(tid, [])}
        all_mols = active_mols | mech_mols
        tgt.active_molecule_count = len(all_mols)
        approved = [
            mid for mid in all_mols if mid in ds.molecules and (ds.molecules[mid].max_phase or 0) >= 4
        ]
        tgt.approved_drug_count = len(approved)

        # Top diseases linked via mechanisms on this target
        disease_counts: dict[str, int] = {}
        for mid in mech_mols:
            for ind in ds.indications_by_mol.get(mid, []):
                if (ind.max_phase_for_ind or 0) >= 2:
                    label = (ind.efo_term or ind.mesh_heading).strip()
                    if label.lower() not in {"neoplasm", "neoplasms", "cancer", "carcinoma"}:
                        disease_counts[label] = disease_counts.get(label, 0) + 1
        tgt.top_diseases = [
            d for d, _ in sorted(disease_counts.items(), key=lambda x: x[1], reverse=True)[:5]
        ]

    logger.info(
        "Loaded DrugScope dataset: %d molecules, %d targets, %d mechanisms, %d activities, %d indications, %d rule leads, %d rules",
        len(ds.molecules),
        len(ds.targets),
        len(ds.mechanisms),
        len(ds.activities),
        len(ds.indications),
        len(ds.leads_df),
        len(ds.rules_df),
    )
    return ds
