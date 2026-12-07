"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Beaker,
  Box,
  Dna,
  FlaskConical,
  HeartPulse,
  Lightbulb,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Molecule2DCanvas } from "@/components/chemistry/Molecule2DCanvas";
import { Molecule3DViewer } from "@/components/chemistry/Molecule3DViewer";
import { SideBySide3DLeadMap } from "@/components/chemistry/SideBySide3DLeadMap";
import { AlphaFoldMolstarViewer } from "@/components/chemistry/AlphaFoldMolstarViewer";
import { PhysicochemicalPanel } from "@/components/chemistry/PhysicochemicalPanel";
import { LabReviewPanel } from "@/components/hypotheses/LabReviewPanel";
import {
  formatClinicalPhase,
  formatConfidencePercent,
  getReviewStatusMeta,
  getSourceLabel,
  getTierBadgeStyle,
} from "@/lib/utils";

type StructureTab = "2d" | "3d_ligand" | "3d_compare" | "3d_protein";

export default function HypothesisDetailPage() {
  const params = useParams<{ id: string }>();
  const hypothesisId = decodeURIComponent(params.id);
  const [activeTab, setActiveTab] = useState<StructureTab>("2d");

  const query = useQuery({
    queryKey: ["hypothesis", hypothesisId],
    queryFn: () => api.getHypothesisDetail(hypothesisId),
    enabled: Boolean(hypothesisId),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-[520px] lg:col-span-8 rounded-2xl" />
          <Skeleton className="h-[420px] lg:col-span-4 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-6 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
        <p className="font-semibold">Hypothesis not found or API unavailable.</p>
        <Link href="/" className="mt-3 inline-flex items-center gap-1 text-sm underline">
          <ArrowLeft className="h-4 w-4" /> Back to Hypothesis Explorer
        </Link>
      </div>
    );
  }

  const h = query.data;
  const reviewMeta = getReviewStatusMeta(h.review_status);
  const primaryComparator = h.explainability.comparator_drugs[0] ?? null;
  const tierMeaning =
    h.source === "association_rule_lead"
      ? h.tier === "Tier A"
        ? "Tier A — Measured & Potent"
        : "Tier B — Unmeasured (New Lab Test)"
      : h.tier;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Hypothesis Explorer
        </Link>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{h.id}</span>
      </div>

      {/* Hero Biological Chain Banner */}
      <Card className="overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-teal-500 via-indigo-500 to-rose-500" />
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${getTierBadgeStyle(
                  h.tier
                )}`}
              >
                {tierMeaning}
              </span>
              <Badge variant="outline">
                <Sparkles className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                {getSourceLabel(h.source)}
              </Badge>
              <Badge variant="secondary">
                Evidence Score: {formatConfidencePercent(h.confidence_score)}
              </Badge>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${reviewMeta.className}`}
            >
              {reviewMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-11 items-center">
            <div className="md:col-span-3 rounded-xl border border-teal-200/80 bg-teal-50/60 p-3.5 dark:border-teal-500/30 dark:bg-teal-500/10">
              <p className="text-[11px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400 flex items-center gap-1">
                <Beaker className="h-3.5 w-3.5" /> Molecule
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                {h.molecule_name}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                {h.molecule_chembl_id} • {formatClinicalPhase(h.molecule_max_phase)}
              </p>
            </div>

            <div className="hidden md:flex md:col-span-1 justify-center">
              <ArrowRight className="h-5 w-5 text-slate-400" />
            </div>

            <div className="md:col-span-3 rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
                <Dna className="h-3.5 w-3.5" /> Kinase Target
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                {h.target_name}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                {h.target_chembl_id ?? "Target family"}{" "}
                {h.best_pchembl ? `• pChEMBL ${h.best_pchembl.toFixed(2)}` : ""}
              </p>
            </div>

            <div className="hidden md:flex md:col-span-1 justify-center">
              <ArrowRight className="h-5 w-5 text-slate-400" />
            </div>

            <div className="md:col-span-3 rounded-xl border border-rose-200/80 bg-rose-50/60 p-3.5 dark:border-rose-500/30 dark:bg-rose-500/10">
              <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-400 flex items-center gap-1">
                <HeartPulse className="h-3.5 w-3.5" /> Proposed Disease
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white">
                {h.disease}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Computational repurposing hypothesis
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                Why the Model Proposed This Hypothesis
              </CardTitle>
              <CardDescription>
                Plain-language biological and medicinal chemistry rationale (no ML jargon required).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="rounded-xl border border-teal-200/80 bg-teal-50/70 p-3.5 text-sm font-semibold text-teal-950 leading-relaxed dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-100">
                {h.explainability.summary_statement}
              </p>

              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {h.explainability.why_proposed.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-500" />
                    <span className="leading-relaxed">{bullet}</span>
                  </li>
                ))}
              </ul>

              {h.explainability.rule_evidence.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Supporting Association-Rule Model Evidence
                  </h4>
                  {h.explainability.rule_evidence.map((r, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 space-y-1.5 dark:border-indigo-500/30 dark:bg-indigo-500/10"
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {r.rule_plain_english}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                        {r.lift !== null && (
                          <span>
                            Enrichment Lift:{" "}
                            <strong className="text-indigo-700 dark:text-indigo-300">
                              {r.lift.toFixed(2)}×
                            </strong>
                          </span>
                        )}
                        {r.confidence !== null && (
                          <span>
                            Rule Confidence:{" "}
                            <strong className="text-slate-900 dark:text-white">
                              {Math.round(r.confidence * 100)}%
                            </strong>
                          </span>
                        )}
                        {r.rule_molecules !== null && (
                          <span>Supporting Molecules: {r.rule_molecules}</span>
                        )}
                        {r.family !== null && <span>Chemical Family #{r.family}</span>}
                      </div>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-indigo-200/50 dark:border-indigo-500/20">
                        Raw rule: {r.rule_raw}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-amber-300/80 bg-amber-50/80 p-3.5 space-y-1.5 dark:border-amber-500/35 dark:bg-amber-950/35">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Limitations &amp; Scientific Caveats
                </h4>
                <ul className="list-disc pl-5 text-xs text-amber-950/90 dark:text-amber-200/90 space-y-1">
                  {h.explainability.caveats_and_limitations.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Box className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    Structural &amp; Molecular Inspection
                  </CardTitle>
                  <CardDescription>
                    Inspect 2D chemistry, RDKit 3D conformer, and AlphaFold 3D kinase target structure.
                  </CardDescription>
                </div>
                <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold dark:border-slate-800 dark:bg-slate-950">
                  {[
                    { id: "2d", label: "2D & Properties" },
                    { id: "3d_ligand", label: "3D Molecule" },
                    ...(primaryComparator
                      ? [{ id: "3d_compare", label: "3D Lead Map (Side-by-Side)" }]
                      : []),
                    { id: "3d_protein", label: "3D Kinase (AlphaFold / Mol*)" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as StructureTab)}
                      className={`rounded-lg px-3 py-1.5 transition-all ${
                        activeTab === tab.id
                          ? "bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-sm dark:from-teal-500 dark:to-cyan-500 dark:text-slate-950"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {activeTab === "2d" && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <Molecule2DCanvas
                      smiles={h.molecule.smiles}
                      moleculeType={h.molecule.molecule_type}
                      width={280}
                      height={200}
                    />
                    <div className="flex-1 space-y-2 text-sm">
                      <p className="font-bold text-slate-900 dark:text-white text-base">
                        {h.molecule.name}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        ChEMBL ID:{" "}
                        <span className="font-mono">{h.molecule.molecule_chembl_id}</span> • Type:{" "}
                        <strong>{h.molecule.molecule_type}</strong>
                      </p>
                      {h.molecule.inchi_key && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono break-all">
                          InChIKey: {h.molecule.inchi_key}
                        </p>
                      )}
                      {h.molecule_existing_indications.length > 0 && (
                        <div className="pt-1">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                            Known ChEMBL Indications ({h.molecule_existing_indications.length}):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {h.molecule_existing_indications.slice(0, 6).map((ind, i) => (
                              <Badge key={i} variant="secondary" className="text-[11px]">
                                {ind.efo_term || ind.mesh_heading}
                                {ind.max_phase_for_ind
                                  ? ` (P${Math.round(ind.max_phase_for_ind)})`
                                  : ""}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <PhysicochemicalPanel molecule={h.molecule} />
                </div>
              )}

              {activeTab === "3d_ligand" && (
                <Molecule3DViewer
                  moleculeChemblId={h.molecule_chembl_id}
                  moleculeName={h.molecule_name}
                  hasSmiles={h.molecule.has_smiles}
                  moleculeType={h.molecule.molecule_type}
                />
              )}

              {activeTab === "3d_compare" && primaryComparator && (
                <SideBySide3DLeadMap
                  candidateId={h.molecule_chembl_id}
                  candidateName={h.molecule_name}
                  candidateHasSmiles={h.molecule.has_smiles}
                  candidateType={h.molecule.molecule_type}
                  referenceId={primaryComparator.molecule_chembl_id}
                  referenceName={primaryComparator.name}
                  tanimotoSimilarity={h.tanimoto_similarity}
                  targetName={h.target_name}
                />
              )}

              {activeTab === "3d_protein" && (
                <AlphaFoldMolstarViewer
                  targetChemblId={h.target_chembl_id}
                  targetName={h.target_name}
                />
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-indigo-500" />
                  Clinical Comparator Drugs ({h.explainability.comparator_drugs.length})
                </CardTitle>
                <CardDescription>
                  Drugs targeting {h.target_name} that establish its link to {h.disease}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {h.explainability.comparator_drugs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No comparator drugs recorded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {h.explainability.comparator_drugs.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{c.name}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {formatClinicalPhase(c.max_phase)}
                          </Badge>
                        </div>
                        {c.mechanism_of_action && (
                          <p className="mt-1 text-slate-600 dark:text-slate-300">
                            {c.mechanism_of_action}
                          </p>
                        )}
                        {c.tanimoto_similarity !== null && (
                          <p className="mt-1 text-teal-700 dark:text-teal-400 font-semibold">
                            2D Tanimoto Similarity: {c.tanimoto_similarity.toFixed(3)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  Supporting ChEMBL Bioassays ({h.supporting_assays.length})
                </CardTitle>
                <CardDescription>
                  Experimental biochemical potency measurements for {h.molecule_name}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {h.supporting_assays.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    This hypothesis originates from the structural association-rule model; no direct
                    ChEMBL bioassay on this candidate is present in activities_raw.csv.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="pb-1.5 pr-2">Assay</th>
                          <th className="pb-1.5 pr-2">Type</th>
                          <th className="pb-1.5 pr-2">Value</th>
                          <th className="pb-1.5 text-right">pChEMBL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {h.supporting_assays.map((a, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5 pr-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {a.assay_chembl_id}
                            </td>
                            <td className="py-1.5 pr-2 font-semibold dark:text-slate-200">
                              {a.standard_type}
                            </td>
                            <td className="py-1.5 pr-2 dark:text-slate-300">
                              {a.standard_value !== null ? a.standard_value : "—"}{" "}
                              {a.standard_units ?? ""}
                            </td>
                            <td className="py-1.5 text-right font-bold text-teal-700 dark:text-teal-400">
                              {a.pchembl_value !== null ? a.pchembl_value.toFixed(2) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="lg:col-span-4">
          <LabReviewPanel hypothesisId={h.id} reviews={h.reviews} />
        </div>
      </div>
    </div>
  );
}
