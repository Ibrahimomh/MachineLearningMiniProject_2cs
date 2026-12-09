export type ReviewStatus = "unreviewed" | "validate" | "reject" | "needs_experiment";
export type DecisionType = "validate" | "reject" | "needs_experiment";
export type HypothesisSource = "association_rule_lead" | "bioactivity_repurposing";
export type EvidenceTier = "Tier A" | "Tier B" | "Tier C";

export interface MoleculeSummary {
  molecule_chembl_id: string;
  name: string;
  max_phase: number | null;
  first_approval: number | null;
  molecule_type: string;
  smiles: string | null;
  inchi_key: string | null;
  mol_weight: number | null;
  alogp: number | null;
  hbd: number | null;
  hba: number | null;
  psa: number | null;
  rtb: number | null;
  aromatic_rings: number | null;
  ro5_violations: number | null;
  is_small_molecule: boolean;
  has_smiles: boolean;
  data_quality_notes: string[];
}

export interface ActivityRecord {
  assay_chembl_id: string;
  molecule_chembl_id: string;
  target_chembl_id: string;
  target_pref_name: string;
  standard_type: string;
  standard_value: number | null;
  standard_units: string | null;
  pchembl_value: number | null;
}

export interface MechanismRecord {
  molecule_chembl_id: string;
  target_chembl_id: string;
  action_type: string;
  mechanism_of_action: string;
  max_phase: number | null;
}

export interface IndicationRecord {
  molecule_chembl_id: string;
  mesh_heading: string;
  efo_term: string | null;
  max_phase_for_ind: number | null;
}

export interface MoleculeDetail extends MoleculeSummary {
  indications: IndicationRecord[];
  mechanisms: MechanismRecord[];
  top_activities: ActivityRecord[];
  hypothesis_count: number;
}

export interface TargetSummary {
  target_chembl_id: string;
  pref_name: string;
  organism: string;
  target_type: string;
  active_molecule_count: number;
  approved_drug_count: number;
  top_diseases: string[];
  hypothesis_count: number;
}

export interface TargetDetail extends TargetSummary {
  mechanisms: MechanismRecord[];
  top_activities: ActivityRecord[];
  association_rules_count: number;
}

export interface AssociationRuleEvidence {
  family: number | null;
  rule_raw: string;
  rule_plain_english: string;
  lift: number | null;
  confidence: number | null;
  support: number | null;
  rule_molecules: number | null;
}

export interface ComparatorDrugEvidence {
  molecule_chembl_id: string | null;
  name: string;
  max_phase: number | null;
  action_type: string | null;
  mechanism_of_action: string | null;
  indication_phase: number | null;
  tanimoto_similarity: number | null;
}

export interface ExplainabilityBreakdown {
  summary_statement: string;
  why_proposed: string[];
  biological_chain: Record<string, string>;
  potency_summary: string | null;
  rule_evidence: AssociationRuleEvidence[];
  comparator_drugs: ComparatorDrugEvidence[];
  caveats_and_limitations: string[];
}

export interface ReviewRecord {
  id: number;
  hypothesis_id: string;
  decision: DecisionType;
  reviewer_name: string;
  reviewer_role: string;
  comment: string;
  created_at: string;
}

export interface ReviewCreateRequest {
  decision: DecisionType;
  reviewer_name: string;
  reviewer_role: string;
  comment: string;
}

export interface HypothesisSummary {
  id: string;
  source: HypothesisSource;
  tier: EvidenceTier;
  confidence_score: number;
  molecule_chembl_id: string;
  molecule_name: string;
  molecule_type: string;
  molecule_max_phase: number | null;
  molecule_smiles: string | null;
  molecule_has_smiles: boolean;
  target_chembl_id: string | null;
  target_name: string;
  disease: string;
  disease_all: string[];
  best_pchembl: number | null;
  best_potency_label: string | null;
  assay_count: number;
  rule_lift: number | null;
  rule_confidence: number | null;
  tanimoto_similarity: number | null;
  known_reference_drug: string | null;
  short_rationale: string;
  review_status: ReviewStatus;
  review_count: number;
  latest_reviewer: string | null;
}

export interface HypothesisDetail extends HypothesisSummary {
  molecule: MoleculeSummary;
  target: TargetSummary | null;
  explainability: ExplainabilityBreakdown;
  supporting_assays: ActivityRecord[];
  molecule_existing_indications: IndicationRecord[];
  reviews: ReviewRecord[];
  disclaimer: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  disclaimer?: string;
}

export interface FilterOptionsResponse {
  diseases: string[];
  targets: string[];
  molecule_types: string[];
  sources: string[];
  tiers: string[];
}

export interface PlatformStatsResponse {
  total_hypotheses: number;
  rule_lead_hypotheses: number;
  bioactivity_hypotheses: number;
  total_molecules: number;
  small_molecules_with_smiles: number;
  biologics_or_no_smiles: number;
  total_targets: number;
  total_assays: number;
  total_association_rules: number;
  reviewed_count: number;
  validated_count: number;
  rejected_count: number;
  needs_experiment_count: number;
  disclaimer: string;
}

export interface Conformer3DResponse {
  molecule_chembl_id: string;
  available: boolean;
  format: "sdf" | "none";
  sdf_block: string | null;
  reason: string | null;
  cached: boolean;
}

export interface AlphaFoldStructureResponse {
  target_chembl_id: string;
  target_name: string;
  available: boolean;
  uniprot_accession: string | null;
  gene_name: string | null;
  alphafold_entry_id: string | null;
  cif_url: string | null;
  pdb_url: string | null;
  pae_image_url: string | null;
  alphafold_page_url: string | null;
  model_version: number | null;
  mean_plddt: number | null;
  reason: string | null;
  cached: boolean;
}

export interface ChemicalFamilySummary {
  family_id: number;
  n_molecules: number;
  n_with_activity: number;
  n_scaffolds: number;
  mean_intra_tanimoto: number;
  top_scaffold_smiles: string | null;
  top_scaffold_share: number;
  n_approved: number;
  example_approved: string[];
  top_kinase: string;
  top_kinase_n: number;
  top_kinase_fold: number;
  is_mined_for_rules: boolean;
  n_rules: number;
  n_strong_rules_lift3: number;
  n_leads: number;
  n_tier_a_leads: number;
  n_tier_b_leads: number;
  top_diseases: string[];
}

export interface ChemicalFamiliesResponse {
  total_clustered_molecules: number;
  total_families: number;
  mined_families_count: number;
  items: ChemicalFamilySummary[];
}

export interface ChemicalFamilyDetail extends ChemicalFamilySummary {
  enriched_targets: {
    target_chembl_id: string;
    target_name: string;
    potent_in_cluster: number;
    tested_in_cluster: number;
    share_in_cluster: number;
    fold_enrichment: number;
    q_value: number | null;
  }[];
  enriched_diseases: {
    efo_term: string;
    n_in_cluster: number;
    share_in_cluster: number;
    fold_enrichment: number;
  }[];
  top_rules: MinedRuleItem[];
  leads: {
    id: string;
    candidate: string;
    tier: EvidenceTier;
    target_name: string;
    disease: string;
    known_reference_drug: string | null;
    tanimoto_similarity: number | null;
    rule_lift: number | null;
    rule_confidence: number | null;
  }[];
}

export interface HdbscanClusterOption {
  hdbscan_cluster: number;
  ward_family: number;
  n_molecules: number;
  ward_overlap_share: number;
  n_leads: number;
  n_rules: number;
}

export interface MinedRuleItem {
  id: number;
  family: number;
  hdbscan_clusters?: number[];
  if_clause: string;
  then_clause: string;
  rule_raw: string;
  rule_plain_english: string;
  is_target_rule: boolean;
  target_name: string | null;
  n_molecules: number;
  support: number;
  confidence: number;
  lift: number;
}

export interface PaginatedRulesResponse {
  items: MinedRuleItem[];
  total: number;
  page: number;
  page_size: number;
  clustering_method: "all" | "ward" | "hdbscan";
  mined_families: number[];
  total_hdbscan_mapped: number;
  hdbscan_clusters: HdbscanClusterOption[];
  selected_hdbscan: HdbscanClusterOption | null;
}

export interface ModelBenchmarksResponse {
  total_clustered_molecules: number;
  total_families: number;
  mined_families: number;
  total_rules: number;
  tier_a_leads: number;
  tier_b_leads: number;
  comparison: {
    measure: string;
    global_model: string;
    per_family_model: string;
  }[];
  side_check_scores: {
    model: string;
    roc_auc: number;
    pr_auc: number;
  }[];
  scientific_interpretation: string[];
  disclaimer: string;
}

