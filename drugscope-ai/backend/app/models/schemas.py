"""Typed Pydantic v2 schemas for DrugScope AI API responses and requests."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

ReviewStatus = Literal["unreviewed", "validate", "reject", "needs_experiment"]
DecisionType = Literal["validate", "reject", "needs_experiment"]
HypothesisSource = Literal["association_rule_lead", "bioactivity_repurposing"]
EvidenceTier = Literal["Tier A", "Tier B", "Tier C"]


class MoleculeSummary(BaseModel):
    molecule_chembl_id: str
    name: str
    max_phase: Optional[float] = None
    first_approval: Optional[int] = None
    molecule_type: str = "Unknown"
    smiles: Optional[str] = None
    inchi_key: Optional[str] = None
    mol_weight: Optional[float] = None
    alogp: Optional[float] = None
    hbd: Optional[float] = None
    hba: Optional[float] = None
    psa: Optional[float] = None
    rtb: Optional[float] = None
    aromatic_rings: Optional[float] = None
    ro5_violations: Optional[int] = None
    is_small_molecule: bool = False
    has_smiles: bool = False
    data_quality_notes: list[str] = Field(default_factory=list)


class ActivityRecord(BaseModel):
    assay_chembl_id: str
    molecule_chembl_id: str
    target_chembl_id: str
    target_pref_name: str
    standard_type: str
    standard_value: Optional[float] = None
    standard_units: Optional[str] = None
    pchembl_value: Optional[float] = None


class MechanismRecord(BaseModel):
    molecule_chembl_id: str
    target_chembl_id: str
    action_type: str
    mechanism_of_action: str
    max_phase: Optional[float] = None


class IndicationRecord(BaseModel):
    molecule_chembl_id: str
    mesh_heading: str
    efo_term: Optional[str] = None
    max_phase_for_ind: Optional[float] = None


class MoleculeDetail(MoleculeSummary):
    indications: list[IndicationRecord] = Field(default_factory=list)
    mechanisms: list[MechanismRecord] = Field(default_factory=list)
    top_activities: list[ActivityRecord] = Field(default_factory=list)
    hypothesis_count: int = 0


class TargetSummary(BaseModel):
    target_chembl_id: str
    pref_name: str
    organism: str = "Homo sapiens"
    target_type: str = "SINGLE PROTEIN"
    active_molecule_count: int = 0
    approved_drug_count: int = 0
    top_diseases: list[str] = Field(default_factory=list)
    hypothesis_count: int = 0


class TargetDetail(TargetSummary):
    mechanisms: list[MechanismRecord] = Field(default_factory=list)
    top_activities: list[ActivityRecord] = Field(default_factory=list)
    association_rules_count: int = 0


class AssociationRuleEvidence(BaseModel):
    family: Optional[int] = None
    rule_raw: str
    rule_plain_english: str
    lift: Optional[float] = None
    confidence: Optional[float] = None
    support: Optional[float] = None
    rule_molecules: Optional[int] = None


class ComparatorDrugEvidence(BaseModel):
    molecule_chembl_id: Optional[str] = None
    name: str
    max_phase: Optional[float] = None
    action_type: Optional[str] = None
    mechanism_of_action: Optional[str] = None
    indication_phase: Optional[float] = None
    tanimoto_similarity: Optional[float] = None


class ExplainabilityBreakdown(BaseModel):
    summary_statement: str
    why_proposed: list[str] = Field(default_factory=list)
    biological_chain: dict[str, str] = Field(default_factory=dict)
    potency_summary: Optional[str] = None
    rule_evidence: list[AssociationRuleEvidence] = Field(default_factory=list)
    comparator_drugs: list[ComparatorDrugEvidence] = Field(default_factory=list)
    caveats_and_limitations: list[str] = Field(default_factory=list)


class ReviewRecord(BaseModel):
    id: int
    hypothesis_id: str
    decision: DecisionType
    reviewer_name: str
    reviewer_role: str
    comment: str
    created_at: datetime


class ReviewCreateRequest(BaseModel):
    decision: DecisionType
    reviewer_name: str = Field(min_length=1, max_length=120)
    reviewer_role: str = Field(default="Pharmacology Researcher", max_length=120)
    comment: str = Field(default="", max_length=2000)


class HypothesisSummary(BaseModel):
    id: str
    source: HypothesisSource
    tier: EvidenceTier
    confidence_score: float = Field(ge=0.0, le=1.0)
    molecule_chembl_id: str
    molecule_name: str
    molecule_type: str
    molecule_max_phase: Optional[float] = None
    molecule_smiles: Optional[str] = None
    molecule_has_smiles: bool = False
    target_chembl_id: Optional[str] = None
    target_name: str
    disease: str
    disease_all: list[str] = Field(default_factory=list)
    best_pchembl: Optional[float] = None
    best_potency_label: Optional[str] = None
    assay_count: int = 0
    rule_lift: Optional[float] = None
    rule_confidence: Optional[float] = None
    tanimoto_similarity: Optional[float] = None
    known_reference_drug: Optional[str] = None
    short_rationale: str
    review_status: ReviewStatus = "unreviewed"
    review_count: int = 0
    latest_reviewer: Optional[str] = None


class HypothesisDetail(HypothesisSummary):
    molecule: MoleculeSummary
    target: Optional[TargetSummary] = None
    explainability: ExplainabilityBreakdown
    supporting_assays: list[ActivityRecord] = Field(default_factory=list)
    molecule_existing_indications: list[IndicationRecord] = Field(default_factory=list)
    reviews: list[ReviewRecord] = Field(default_factory=list)
    disclaimer: str


class PaginatedHypothesesResponse(BaseModel):
    items: list[HypothesisSummary]
    total: int
    page: int
    page_size: int
    disclaimer: str


class FilterOptionsResponse(BaseModel):
    diseases: list[str]
    targets: list[str]
    molecule_types: list[str]
    sources: list[str]
    tiers: list[str]


class PlatformStatsResponse(BaseModel):
    total_hypotheses: int
    rule_lead_hypotheses: int
    bioactivity_hypotheses: int
    total_molecules: int
    small_molecules_with_smiles: int
    biologics_or_no_smiles: int
    total_targets: int
    total_assays: int
    total_association_rules: int
    reviewed_count: int
    validated_count: int
    rejected_count: int
    needs_experiment_count: int
    disclaimer: str


class Conformer3DResponse(BaseModel):
    molecule_chembl_id: str
    available: bool
    format: Literal["sdf", "none"] = "none"
    sdf_block: Optional[str] = None
    reason: Optional[str] = None
    cached: bool = False


class AlphaFoldStructureResponse(BaseModel):
    target_chembl_id: str
    target_name: str
    available: bool
    uniprot_accession: Optional[str] = None
    gene_name: Optional[str] = None
    alphafold_entry_id: Optional[str] = None
    cif_url: Optional[str] = None
    pdb_url: Optional[str] = None
    pae_image_url: Optional[str] = None
    alphafold_page_url: Optional[str] = None
    model_version: Optional[int] = None
    mean_plddt: Optional[float] = None
    reason: Optional[str] = None
    cached: bool = False
