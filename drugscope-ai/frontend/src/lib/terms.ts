export interface TermDef {
  plain: string;
  /** What the term means, written for a lab biologist. */
  help: string;
}

export const TERMS = {
  rule: {
    plain: "Chemical pattern",
    help: "A chemical feature (or combination of features) that is found much more often in compounds active on a given kinase than in other compounds.",
  },
  rules: {
    plain: "Chemical patterns",
    help: "Chemical features that often go together with activity on a kinase, found by scanning the compounds of each group.",
  },
  ruleLeads: {
    plain: "Pattern-based leads",
    help: "Candidates proposed because they carry a chemical pattern linked to a kinase and look like a known drug for that kinase.",
  },
  lift: {
    plain: "Enrichment",
    help: "How many times more often activity on the kinase is seen in compounds with the pattern than would be expected by chance. 1× means no link; 3× or more is a strong link.",
  },
  confidence: {
    plain: "Share active",
    help: "Among compounds that carry the pattern, the percentage that are active on the kinase.",
  },
  support: {
    plain: "Molecules with the pattern",
    help: "Number of compounds in the dataset that carry this chemical pattern.",
  },
  family: {
    plain: "Compound group",
    help: "A group of compounds that look alike chemically. The 54,949 molecules were sorted into 30 such groups.",
  },
  families: {
    plain: "Compound groups",
    help: "Groups of compounds that look alike chemically.",
  },
  cluster: {
    plain: "Sub-group",
    help: "A smaller, tighter set of very similar compounds. Each sub-group mostly falls inside one compound group.",
  },
  clusters: {
    plain: "Sub-groups",
    help: "Smaller, tighter sets of very similar compounds inside the compound groups.",
  },
  mined: {
    plain: "Analysed",
    help: "Groups coherent enough to be searched for chemical patterns. 24 of the 30 groups were analysed.",
  },
  tierA: {
    plain: "Measured",
    help: "Pattern-based lead whose potency on this kinase has already been measured in ChEMBL. Its use in the proposed disease is still a hypothesis.",
  },
  tierB: {
    plain: "Untested",
    help: "Pattern-based lead that has never been measured on this kinase. It needs a first lab test.",
  },
  evidenceScore: {
    plain: "Priority score",
    help: "A score used to rank leads for testing. It combines potency, clinical phase, number of assays and comparator drugs. It is not a probability that the molecule works.",
  },
  tanimoto: {
    plain: "Structural similarity",
    help: "How alike two molecules are, from 0 (nothing in common) to 1 (identical).",
  },
  pchembl: {
    plain: "Potency",
    help: "Potency on a standard scale where higher means more potent: 6 = 1 µM, 7 = 100 nM, 8 = 10 nM, 9 = 1 nM (from IC50, Ki or Kd).",
  },
  scaffold: {
    plain: "Core ring structure",
    help: "The ring system and linkers of a molecule with the side chains removed.",
  },
  smiles: {
    plain: "Chemical structure",
    help: "A text notation of the chemical structure, used to draw the molecule in 2D and 3D.",
  },
  conformer: {
    plain: "Predicted 3D shape",
    help: "A computed, energy-minimised 3D shape of the molecule. It is not an experimental structure or a binding pose.",
  },
  plddt: {
    plain: "Structure confidence",
    help: "How confident the structure prediction is for each part of the protein, from 0 to 100.",
  },
  rocauc: {
    plain: "Ranking accuracy",
    help: "How well a score separates active from inactive compounds. 0.5 is no better than chance, 1 is perfect.",
  },
  prauc: {
    plain: "Hit rate at the top",
    help: "How many of the top-ranked compounds are truly active. Higher is better; useful when actives are rare.",
  },
  randomForest: {
    plain: "Reference statistical model",
    help: "A standard prediction model used as a yardstick. It predicts well but does not explain why.",
  },
  heldOut: {
    plain: "Checked on compounds not used to find the patterns",
    help: "Scores are measured on compounds kept aside, so the patterns are not tested on the data they came from.",
  },
  modelLimits: {
    plain: "Reliability",
    help: "How well the methods perform and what they cannot tell you.",
  },
} satisfies Record<string, TermDef>;

export type TermKey = keyof typeof TERMS;
