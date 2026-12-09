"""Hypothesis generation and biologist-friendly explainability engine.

Combines two complementary, clearly labeled evidence streams:
1. Association-Rule Lead Hypotheses (`association_rule_lead`):
   Generated directly from the association-rule model (`leads_table.csv`), linking
   structural/chemical-family rules + Tanimoto similarity to a known kinase drug and
   its clinical disease indications.
2. ChEMBL Bioactivity + Rule Repurposing Hypotheses (`bioactivity_repurposing`):
   Derived from the 5 raw ChEMBL CSVs by finding approved/clinical drugs with potent
   kinase activity (`pChEMBL >= 7.0`) against a kinase clinically validated for a
   different disease, enriched with matching association rules (`rules_by_family.csv`).
"""

from __future__ import annotations

import hashlib
import re
from typing import Any, Optional

from app.config import RESEARCH_DISCLAIMER
from app.models.schemas import (
    ActivityRecord,
    AssociationRuleEvidence,
    ComparatorDrugEvidence,
    EvidenceTier,
    ExplainabilityBreakdown,
    HypothesisDetail,
    HypothesisSummary,
    ReviewStatus,
)
from app.services.data_loader import DrugScopeDataset, _clean_float, _clean_int, _clean_str

# Generic / overly broad terms excluded as primary disease labels when specific ones exist
GENERIC_DISEASES = {
    "neoplasm",
    "neoplasms",
    "cancer",
    "carcinoma",
    "tumor",
    "solid tumor",
    "malignant neoplasm",
    "disease",
}

FG_GLOSSARY = {
    "michael_acceptor": "covalent Michael acceptor warhead (reacts with kinase hinge/catalytic Cys)",
    "diaryl_urea": "diaryl urea motif (characteristic of Type-II kinase inhibitors)",
    "basic_aliphatic_amine": "basic aliphatic amine (often improves solubility / solvent-front interaction)",
    "NH_heteroaromatic": "heteroaromatic NH donor (typical kinase hinge-binding motif)",
    "biaryl": "biaryl aromatic scaffold",
    "lactam": "lactam ring",
    "phenol": "phenolic hydroxyl group",
    "sulfonamide": "sulfonamide group",
    "amide": "amide linker",
    "nitrile": "nitrile group",
    "halogen": "halogen substituent",
    "piperazine": "piperazine solubilizing group",
    "morpholine": "morpholine group",
    "pyridine": "pyridine hinge-binding ring",
    "pyrimidine": "pyrimidine core",
    "quinazoline": "quinazoline kinase scaffold",
    "indazole": "indazole hinge-binding core",
}


def translate_rule_to_plain_english(rule_raw: str) -> str:
    """Turn the stored pattern tokens into a readable chemistry sentence."""
    if not rule_raw:
        return "Chemical pattern linked to activity on the target."

    parts = rule_raw.split("->")
    lhs = parts[0].strip()
    rhs = parts[1].strip() if len(parts) > 1 else ""

    def _explain_token(token: str) -> str:
        token = token.strip()
        if token.startswith("FG:"):
            key = token[3:]
            return FG_GLOSSARY.get(key, f"functional group '{key.replace('_', ' ')}'")
        if token.startswith("PROP:"):
            prop = token[5:].replace("mol_weight", "molecular weight").replace("alogp", "lipophilicity (cLogP)")
            prop = prop.replace("psa", "polar surface area").replace("hbd", "H-bond donors")
            prop = prop.replace("hba", "H-bond acceptors").replace("rtb", "rotatable bonds")
            prop = prop.replace("aromatic_rings", "aromatic rings")
            return f"physicochemical property ({prop})"
        if token.startswith("RING:"):
            return f"core ring structure ({token[5:]})"
        if token.startswith("TARGET:"):
            return f"activity on {token[7:]}"
        if token.startswith("POTENCY:"):
            return f"potency level ({token[8:].replace('best_pchembl', 'potency')})"
        if token.startswith("BREADTH:"):
            return f"selectivity profile ({token[8:]})"
        return token

    lhs_terms = [_explain_token(t) for t in lhs.split("+") if t.strip()]
    rhs_terms = [_explain_token(t) for t in rhs.split("+") if t.strip()]
    if rhs_terms:
        return f"Compounds combining {' and '.join(lhs_terms)} are strongly enriched for {' and '.join(rhs_terms)}."
    return f"Shared chemistry: {', '.join(lhs_terms)}."


def _format_potency(act: ActivityRecord) -> str:
    if act.standard_value is not None and act.standard_units:
        val_str = f"{act.standard_value:g}"
        p_str = f" (potency {act.pchembl_value:.2f})" if act.pchembl_value is not None else ""
        return f"{act.standard_type} = {val_str} {act.standard_units}{p_str}"
    if act.pchembl_value is not None:
        return f"Potency = {act.pchembl_value:.2f}"
    return act.standard_type


def _normalize_disease(name: str) -> str:
    cleaned = re.sub(r"\s+", " ", name.strip())
    if not cleaned:
        return ""
    # Title-case nicely while preserving acronyms like AML, CML, NSCLC
    words = []
    for w in cleaned.split(" "):
        if w.isupper() and len(w) <= 5:
            words.append(w)
        else:
            words.append(w.capitalize())
    return " ".join(words)


def _make_hypothesis_id(prefix: str, mol_id: str, target_key: str, disease: str) -> str:
    digest = hashlib.sha1(f"{prefix}|{mol_id}|{target_key}|{disease.lower()}".encode()).hexdigest()[:10]
    return f"HYP-{prefix}-{digest.upper()}"


class HypothesisEngine:
    """In-memory indexed store of generated hypotheses with explainability details."""

    def __init__(self, dataset: DrugScopeDataset) -> None:
        self.ds = dataset
        self.hypotheses: dict[str, HypothesisDetail] = {}
        self.ordered_ids: list[str] = []
        self._build_all()

    def _build_all(self) -> None:
        self._build_rule_lead_hypotheses()
        self._build_bioactivity_repurposing_hypotheses()

        # Sort by tier (A -> B -> C), then confidence_score desc
        tier_rank = {"Tier A": 0, "Tier B": 1, "Tier C": 2}
        self.ordered_ids = sorted(
            self.hypotheses.keys(),
            key=lambda hid: (
                tier_rank[self.hypotheses[hid].tier],
                -self.hypotheses[hid].confidence_score,
                self.hypotheses[hid].molecule_name,
            ),
        )

        # Update target hypothesis counts
        for h in self.hypotheses.values():
            if h.target_chembl_id and h.target_chembl_id in self.ds.targets:
                self.ds.targets[h.target_chembl_id].hypothesis_count += 1

    def _build_rule_lead_hypotheses(self) -> None:
        """Build hypotheses from the association-rule model's leads_table.csv."""
        if self.ds.leads_df.empty:
            return

        for _, row in self.ds.leads_df.iterrows():
            cand_id = _clean_str(row.get("candidate"))
            if not cand_id or cand_id not in self.ds.molecules:
                continue
            mol = self.ds.molecules[cand_id]
            known_drug = _clean_str(row.get("known_drug")) or "Reference kinase inhibitor"
            raw_target = _clean_str(row.get("target")).replace("TARGET:", "", 1).strip()
            target_id = self.ds.target_name_to_id.get(raw_target.lower())
            target_obj = self.ds.targets.get(target_id) if target_id else None

            raw_indications = [
                _normalize_disease(d)
                for d in _clean_str(row.get("drug_indications")).split(";")
                if d.strip()
            ]
            primary_disease = raw_indications[0] if raw_indications else "Oncology (Unspecified)"
            cand_indications = _clean_str(row.get("candidate_indications"), "none documented")

            tanimoto = _clean_float(row.get("tanimoto"))
            lift = _clean_float(row.get("lift"))
            conf = _clean_float(row.get("confidence"))
            rule_raw = _clean_str(row.get("rule"))
            rule_mols = _clean_int(row.get("rule_molecules"))
            ward_family = _clean_int(row.get("ward_family"))
            raw_tier = _clean_str(row.get("tier"), "B").upper()
            tier: EvidenceTier = "Tier A" if raw_tier == "A" else "Tier B"
            limitations_raw = _clean_str(row.get("limitations"))

            # Composite score combining rule confidence, lift, and Tanimoto similarity
            lift_norm = min((lift or 1.0) / 10.0, 1.0)
            score = round(
                min(0.98, 0.45 * (conf or 0.5) + 0.30 * (tanimoto or 0.5) + 0.25 * lift_norm),
                3,
            )

            rule_plain = translate_rule_to_plain_english(rule_raw)
            rule_ev = AssociationRuleEvidence(
                family=ward_family,
                rule_raw=rule_raw,
                rule_plain_english=rule_plain,
                lift=lift,
                confidence=conf,
                rule_molecules=rule_mols,
            )

            # Reference drug comparator (exact or prefix/substring match for salt forms like ANHYDROUS/MESYLATE)
            ref_id = self.ds.molecule_name_to_id.get(known_drug.upper())
            if not ref_id and known_drug:
                kd_upper = known_drug.upper()
                for mid_cand, m_cand in self.ds.molecules.items():
                    if m_cand.has_smiles and (kd_upper in m_cand.name.upper() or m_cand.name.upper() in kd_upper):
                        ref_id = mid_cand
                        break
            ref_mol = self.ds.molecules.get(ref_id) if ref_id else None
            comparator = ComparatorDrugEvidence(
                molecule_chembl_id=ref_id,
                name=known_drug.title(),
                max_phase=ref_mol.max_phase if ref_mol else 4.0,
                action_type="INHIBITOR",
                mechanism_of_action=f"Approved/clinical comparator targeting {raw_target}",
                tanimoto_similarity=tanimoto,
            )

            why_bullets = [
                f"This chemical pattern ({rule_plain}) shows up {lift:.2f}× more often than by chance across {rule_mols or 'multiple'} molecules, and {int((conf or 0)*100)}% of the molecules carrying it are active."
                if lift and conf
                else rule_plain,
                f"The candidate is structurally close to the approved or clinical kinase drug {known_drug.title()} (structural similarity {tanimoto:.2f} on a 0 to 1 scale), and both sit in compound group #{ward_family}."
                if tanimoto is not None
                else f"Grouped in compound group #{ward_family} alongside {known_drug.title()}.",
                f"{known_drug.title()} is clinically associated with {primary_disease} via {raw_target} modulation.",
            ]

            caveats = [
                c.strip() + "."
                for c in limitations_raw.split(".")
                if c.strip()
            ] or [
                "A similar structure and a shared chemical pattern do not guarantee the same potency or the same safety.",
            ]
            if cand_indications.lower() == "none documented":
                caveats.append("Candidate has no documented clinical indication in ChEMBL — requires preclinical validation.")
            if mol.ro5_violations and mol.ro5_violations >= 2:
                caveats.append(f"The candidate breaks {mol.ro5_violations} of Lipinski's rule-of-five guidelines for drug-likeness.")

            summary_stmt = (
                f"{mol.name} is proposed as a candidate for {primary_disease} because it carries a strongly enriched "
                f"chemical pattern linked to {raw_target} and closely resembles {known_drug.title()}."
            )

            explainability = ExplainabilityBreakdown(
                summary_statement=summary_stmt,
                why_proposed=why_bullets,
                biological_chain={
                    "molecule": f"{mol.name} (compound group #{ward_family}, structural similarity {tanimoto:.2f} to {known_drug.title()})"
                    if tanimoto is not None
                    else mol.name,
                    "target": f"{raw_target} ({target_id})" if target_id else raw_target,
                    "disease": primary_disease,
                },
                potency_summary="Potency has not been measured on this kinase. The lead comes from a chemical pattern and from the structural similarity to the reference inhibitor, so it needs a first lab test.",
                rule_evidence=[rule_ev],
                comparator_drugs=[comparator],
                caveats_and_limitations=caveats,
            )

            hid = _make_hypothesis_id("RULE", cand_id, target_id or raw_target, primary_disease)
            self.hypotheses[hid] = HypothesisDetail(
                id=hid,
                source="association_rule_lead",
                tier=tier,
                confidence_score=score,
                molecule_chembl_id=cand_id,
                molecule_name=mol.name,
                molecule_type=mol.molecule_type,
                molecule_max_phase=mol.max_phase,
                molecule_smiles=mol.smiles,
                molecule_has_smiles=mol.has_smiles,
                target_chembl_id=target_id,
                target_name=raw_target,
                disease=primary_disease,
                disease_all=raw_indications,
                best_pchembl=None,
                best_potency_label="Not measured",
                assay_count=0,
                rule_lift=lift,
                rule_confidence=conf,
                tanimoto_similarity=tanimoto,
                known_reference_drug=known_drug.title(),
                short_rationale=summary_stmt,
                molecule=mol,
                target=target_obj,
                explainability=explainability,
                supporting_assays=[],
                molecule_existing_indications=self.ds.indications_by_mol.get(cand_id, []),
                reviews=[],
                disclaimer=RESEARCH_DISCLAIMER,
            )

    def _build_bioactivity_repurposing_hypotheses(self) -> None:
        """Build Molecule -> Kinase -> Disease repurposing hypotheses from the 5 raw CSVs + rules_by_family."""
        # Step 1: Map each kinase target -> clinically validated diseases via mechanisms + indications
        target_disease_comparators: dict[str, dict[str, list[ComparatorDrugEvidence]]] = {}
        for tid, mechs in self.ds.mechanisms_by_target.items():
            for mech in mechs:
                mid = mech.molecule_chembl_id
                mol = self.ds.molecules.get(mid)
                if not mol or (mol.max_phase or 0) < 3:
                    continue
                for ind in self.ds.indications_by_mol.get(mid, []):
                    if (ind.max_phase_for_ind or 0) < 3:
                        continue
                    disease_raw = ind.efo_term or ind.mesh_heading
                    if not disease_raw or disease_raw.strip().lower() in GENERIC_DISEASES:
                        continue
                    disease = _normalize_disease(disease_raw)
                    comp = ComparatorDrugEvidence(
                        molecule_chembl_id=mid,
                        name=mol.name,
                        max_phase=mol.max_phase,
                        action_type=mech.action_type,
                        mechanism_of_action=mech.mechanism_of_action,
                        indication_phase=ind.max_phase_for_ind,
                    )
                    bucket = target_disease_comparators.setdefault(tid, {}).setdefault(disease, [])
                    if not any(c.molecule_chembl_id == mid for c in bucket):
                        bucket.append(comp)

        # Step 2: Find drugs with strong kinase bioactivity (pChEMBL >= 7.0) not yet indicated for that disease
        candidates: list[HypothesisDetail] = []
        for mid, mol in self.ds.molecules.items():
            if (mol.max_phase or 0) < 2:
                continue
            acts = self.ds.activities_by_mol.get(mid, [])
            if not acts:
                continue

            # Existing indications for this molecule (lowercased tokens for exclusion)
            existing_inds = self.ds.indications_by_mol.get(mid, [])
            existing_disease_set = {
                (i.efo_term or i.mesh_heading).strip().lower() for i in existing_inds
            } | {i.mesh_heading.strip().lower() for i in existing_inds}

            # Group potent activities by target
            potent_by_target: dict[str, list[ActivityRecord]] = {}
            for a in acts:
                if a.pchembl_value is not None and a.pchembl_value >= 7.0:
                    potent_by_target.setdefault(a.target_chembl_id, []).append(a)

            # Count total potent kinase targets for polypharmacology caveat
            total_potent_targets = len(potent_by_target)

            for tid, t_acts in potent_by_target.items():
                if tid not in target_disease_comparators or tid not in self.ds.targets:
                    continue
                tgt = self.ds.targets[tid]
                best_act = t_acts[0]
                best_pchembl = best_act.pchembl_value or 7.0
                assay_count = len(t_acts)

                # Matching association rules for this kinase target
                raw_rules = self.ds.rules_by_target_name.get(tgt.pref_name.lower(), [])[:3]
                rule_evs = [
                    AssociationRuleEvidence(
                        family=r["family"],
                        rule_raw=f"{r['if']} -> {r['then']}",
                        rule_plain_english=translate_rule_to_plain_english(f"{r['if']} -> {r['then']}"),
                        lift=r["lift"],
                        confidence=r["confidence"],
                        support=r["support"],
                        rule_molecules=r["n_molecules"],
                    )
                    for r in raw_rules
                ]

                # Pick up to 2 highest-precedent novel diseases per (molecule, target) to avoid noise
                ranked_diseases = sorted(
                    target_disease_comparators[tid].items(),
                    key=lambda kv: (len(kv[1]), max((c.indication_phase or 0) for c in kv[1])),
                    reverse=True,
                )

                added_for_pair = 0
                for disease, comparators in ranked_diseases:
                    if added_for_pair >= 2:
                        break
                    d_low = disease.lower()
                    if any(d_low in ex or ex in d_low for ex in existing_disease_set if len(ex) > 4):
                        continue

                    # Composite evidence score
                    potency_norm = min(max((best_pchembl - 6.0) / 4.0, 0.0), 1.0)
                    phase_norm = min((mol.max_phase or 0.0) / 4.0, 1.0)
                    rep_norm = min(assay_count / 5.0, 1.0)
                    comp_norm = min(len(comparators) / 3.0, 1.0)
                    score = round(
                        min(0.97, 0.40 * potency_norm + 0.25 * phase_norm + 0.15 * rep_norm + 0.20 * comp_norm),
                        3,
                    )

                    if best_pchembl >= 8.0 and (mol.max_phase or 0) >= 4 and len(comparators) >= 2:
                        tier: EvidenceTier = "Tier A"
                    elif best_pchembl >= 7.5 and (mol.max_phase or 0) >= 3:
                        tier = "Tier B"
                    else:
                        tier = "Tier C"

                    comp_names = ", ".join(c.name for c in comparators[:3])
                    potency_label = _format_potency(best_act)
                    phase_label = (
                        f"FDA/EMA-approved drug (Phase 4, first approved {mol.first_approval})"
                        if (mol.max_phase or 0) >= 4 and mol.first_approval
                        else f"Clinical-stage compound (Phase {int(mol.max_phase or 0)})"
                    )

                    why_bullets = [
                        f"{mol.name} is a {phase_label} showing potent biochemical activity against {tgt.pref_name} ({potency_label} across {assay_count} ChEMBL assay{'s' if assay_count != 1 else ''}).",
                        f"{tgt.pref_name} is a clinically validated target in {disease}, supported by {len(comparators)} approved/late-phase comparator drug{'s' if len(comparators) != 1 else ''} ({comp_names}).",
                        f"No existing ChEMBL clinical indication links {mol.name} to {disease}, making this a testable repurposing hypothesis.",
                    ]
                    if rule_evs:
                        top_r = rule_evs[0]
                        why_bullets.append(
                            f"Supporting chemical pattern: {top_r.rule_plain_english} (seen {top_r.lift:.2f}× more often than by chance)."
                            if top_r.lift
                            else f"Supporting chemical pattern: {top_r.rule_plain_english}"
                        )

                    caveats: list[str] = [
                        "Biochemical kinase inhibition in vitro does not guarantee cellular efficacy, tumor penetration, or tolerable clinical dosing in this disease.",
                    ]
                    if assay_count == 1:
                        caveats.append("Only one ChEMBL measurement supports this, so an independent confirmation is recommended.")
                    if total_potent_targets >= 8:
                        caveats.append(
                            f"{mol.name} is potent on {total_potent_targets} kinases (potency 7.0 or above), so off-target effects are possible."
                        )
                    if mol.ro5_violations and mol.ro5_violations >= 2:
                        caveats.append(f"The candidate breaks {mol.ro5_violations} of Lipinski's rule-of-five guidelines, from the ChEMBL descriptors.")
                    if not mol.has_smiles:
                        caveats.append(f"This is a '{mol.molecule_type}' with no chemical structure on record, so the 2D and 3D structure views do not apply.")

                    summary_stmt = (
                        f"{mol.name} may be repurposable for {disease} because it potently inhibits "
                        f"{tgt.pref_name} ({potency_label}), a clinically validated target in {disease}."
                    )

                    explainability = ExplainabilityBreakdown(
                        summary_statement=summary_stmt,
                        why_proposed=why_bullets,
                        biological_chain={
                            "molecule": f"{mol.name} ({phase_label})",
                            "target": f"{tgt.pref_name} ({tid}) — {potency_label}",
                            "disease": f"{disease} (validated via {comp_names})",
                        },
                        potency_summary=f"Best measured potency: {potency_label} across {assay_count} assay(s).",
                        rule_evidence=rule_evs,
                        comparator_drugs=comparators[:5],
                        caveats_and_limitations=caveats,
                    )

                    hid = _make_hypothesis_id("BIO", mid, tid, disease)
                    candidates.append(
                        HypothesisDetail(
                            id=hid,
                            source="bioactivity_repurposing",
                            tier=tier,
                            confidence_score=score,
                            molecule_chembl_id=mid,
                            molecule_name=mol.name,
                            molecule_type=mol.molecule_type,
                            molecule_max_phase=mol.max_phase,
                            molecule_smiles=mol.smiles,
                            molecule_has_smiles=mol.has_smiles,
                            target_chembl_id=tid,
                            target_name=tgt.pref_name,
                            disease=disease,
                            disease_all=[disease],
                            best_pchembl=best_pchembl,
                            best_potency_label=potency_label,
                            assay_count=assay_count,
                            rule_lift=rule_evs[0].lift if rule_evs else None,
                            rule_confidence=rule_evs[0].confidence if rule_evs else None,
                            tanimoto_similarity=None,
                            known_reference_drug=comparators[0].name if comparators else None,
                            short_rationale=summary_stmt,
                            molecule=mol,
                            target=tgt,
                            explainability=explainability,
                            supporting_assays=t_acts[:12],
                            molecule_existing_indications=existing_inds[:10],
                            reviews=[],
                            disclaimer=RESEARCH_DISCLAIMER,
                        )
                    )
                    added_for_pair += 1

        # Keep top 220 highest-scoring bioactivity repurposing hypotheses to keep UI crisp & high-signal
        candidates.sort(key=lambda h: (-h.confidence_score, -(h.best_pchembl or 0.0)))
        for h in candidates[:220]:
            self.hypotheses[h.id] = h

    def to_summary(
        self,
        detail: HypothesisDetail,
        review_map: dict[str, tuple[ReviewStatus, int, Optional[str]]],
    ) -> HypothesisSummary:
        status, count, latest_reviewer = review_map.get(detail.id, ("unreviewed", 0, None))
        return HypothesisSummary(
            id=detail.id,
            source=detail.source,
            tier=detail.tier,
            confidence_score=detail.confidence_score,
            molecule_chembl_id=detail.molecule_chembl_id,
            molecule_name=detail.molecule_name,
            molecule_type=detail.molecule_type,
            molecule_max_phase=detail.molecule_max_phase,
            molecule_smiles=detail.molecule_smiles,
            molecule_has_smiles=detail.molecule_has_smiles,
            target_chembl_id=detail.target_chembl_id,
            target_name=detail.target_name,
            disease=detail.disease,
            disease_all=detail.disease_all,
            best_pchembl=detail.best_pchembl,
            best_potency_label=detail.best_potency_label,
            assay_count=detail.assay_count,
            rule_lift=detail.rule_lift,
            rule_confidence=detail.rule_confidence,
            tanimoto_similarity=detail.tanimoto_similarity,
            known_reference_drug=detail.known_reference_drug,
            short_rationale=detail.short_rationale,
            review_status=status,
            review_count=count,
            latest_reviewer=latest_reviewer,
        )
