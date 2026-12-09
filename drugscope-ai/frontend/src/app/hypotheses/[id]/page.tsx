"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Beaker,
  Box,
  ChevronRight,
  Dna,
  FlaskConical,
  HeartPulse,
  Info,
  Lightbulb,
  ShieldAlert,
  TestTube,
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
import { TierBadge } from "@/components/hypotheses/HypothesisCard";
import { ErrorState } from "@/components/ui/states";
import { HelpTip, Term } from "@/components/ui/term";
import {
  cn,
  formatClinicalPhase,
  formatConfidencePercent,
  getReviewStatusMeta,
  getSourceLabel,
  getTierDescription,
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
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-36 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-[520px] rounded-lg lg:col-span-8" />
          <Skeleton className="h-[420px] rounded-lg lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="This hypothesis could not be loaded"
          error={query.error}
          onRetry={() => query.refetch()}
        />
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline dark:text-brand-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to all hypotheses
        </Link>
      </div>
    );
  }

  const h = query.data;
  const reviewMeta = getReviewStatusMeta(h.review_status);
  const primaryComparator = h.explainability.comparator_drugs[0] ?? null;
  const tierMeaning = getTierDescription(h.tier, h.source);
  const tabs: { id: StructureTab; label: string }[] = [
    { id: "2d", label: "2D & properties" },
    { id: "3d_ligand", label: "3D shape" },
    ...(primaryComparator ? [{ id: "3d_compare" as const, label: "Compare with reference" }] : []),
    { id: "3d_protein", label: "Kinase structure" },
  ];

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-2">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
          <li>
            <Link href="/" className="hover:text-brand-700 hover:underline dark:hover:text-brand-400">
              Hypotheses
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="h-3.5 w-3.5" />
          </li>
          <li aria-current="page" className="font-medium text-slate-800 dark:text-slate-200">
            {h.molecule_name} · {h.target_name}
          </li>
        </ol>
        <span className="font-mono text-xs text-slate-400">{h.id}</span>
      </nav>

      <section className="panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <TierBadge tier={h.tier} label={tierMeaning} />
            <Badge variant="outline">{getSourceLabel(h.source)}</Badge>
            <Badge variant="secondary">
              {"Priority score"} {formatConfidencePercent(h.confidence_score)}
              <HelpTip term="evidenceScore" />
            </Badge>
          </div>
          <span
            className={cn(
              "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
              reviewMeta.className
            )}
          >
            {reviewMeta.label}
          </span>
        </div>

        <h1 className="sr-only">
          Hypothesis: {h.molecule_name} acting on {h.target_name} for {h.disease}
        </h1>

        <div className="mt-4 grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Beaker className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" aria-hidden="true" /> Molecule
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{h.molecule_name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono">{h.molecule_chembl_id}</span> ·{" "}
              {formatClinicalPhase(h.molecule_max_phase)}
            </p>
          </div>
          <div className="hidden items-center md:flex" aria-hidden="true">
            <ArrowRight className="h-5 w-5 text-slate-400" />
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Dna className="h-3.5 w-3.5 text-aqua-600 dark:text-aqua-400" aria-hidden="true" /> Kinase target
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{h.target_name}</p>
            <p className="num text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono">{h.target_chembl_id ?? "Target family"}</span>
              {h.best_pchembl ? ` · ${"potency"} ${h.best_pchembl.toFixed(2)}` : ""}
            </p>
          </div>
          <div className="hidden items-center md:flex" aria-hidden="true">
            <ArrowRight className="h-5 w-5 text-slate-400" />
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <HeartPulse className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" /> Proposed disease
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{h.disease}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Hypothesis, not yet tested</p>
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          A hypothesis to prioritise lab work. It does not show that {h.molecule_name} is active in{" "}
          {h.disease}.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                Why this hypothesis was proposed
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-[0.8125rem] font-medium leading-snug text-brand-950 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-100">
                {h.explainability.summary_statement}
              </p>

              <ul className="space-y-2 text-[0.8125rem] text-slate-700 dark:text-slate-300">
                {h.explainability.why_proposed.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    <span className="leading-snug">{bullet}</span>
                  </li>
                ))}
              </ul>

              {h.explainability.rule_evidence.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {"Supporting chemical pattern"}
                  </h4>
                  {h.explainability.rule_evidence.map((r, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40 space-y-1.5"
                    >
                      <p className="text-[0.8125rem] font-semibold leading-snug text-slate-900 dark:text-white">
                        {r.rule_plain_english}
                      </p>
                      <div className="num grid gap-3 pt-1 sm:grid-cols-2">
                        {r.lift !== null && (
                          <div className="space-y-1">
                            <p className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                              <Term term="lift" />
                            </p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {r.lift.toFixed(2)}×
                              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                                {"more often than by chance"}
                              </span>
                            </p>
                            <span className="meter meter-green max-w-[14rem]" aria-hidden="true">
                              <span style={{ width: `${Math.min(r.lift / 15, 1) * 100}%` }} />
                            </span>
                          </div>
                        )}
                        {r.confidence !== null && (
                          <div className="space-y-1">
                            <p className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                              <Term term="confidence" />
                            </p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {Math.round(r.confidence * 100)}%
                              <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                                {"of the molecules with the pattern are active"}
                              </span>
                            </p>
                            <span className="meter max-w-[14rem]" aria-hidden="true">
                              <span style={{ width: `${r.confidence * 100}%` }} />
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 pt-2 text-xs text-slate-600 dark:border-slate-700/60 dark:text-slate-400">
                        {r.rule_molecules !== null && (
                          <span>{r.rule_molecules} {"molecules with the pattern"}</span>
                        )}
                        {r.family !== null && <span>{"Compound group"} #{r.family}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 space-y-1.5 dark:border-amber-500/25 dark:bg-amber-950/30">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-300">
                  <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Limitations and caveats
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
                    <Box className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                    Structures
                  </CardTitle>
                </div>
                <div
                  role="tablist"
                  aria-label="Structure views"
                  className="inline-flex flex-wrap gap-0.5 rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800/70"
                >
                  {tabs.map((tab) => {
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        id={`tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls="structure-panel"
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setActiveTab(tab.id)}
                        onKeyDown={(e) => {
                          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                          const i = tabs.findIndex((t) => t.id === activeTab);
                          const next =
                            tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
                          setActiveTab(next.id);
                          document.getElementById(`tab-${next.id}`)?.focus();
                        }}
                        className={cn(
                          "rounded-md px-3 py-1.5 font-medium transition-colors",
                          selected
                            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardHeader>
            <CardContent id="structure-panel" role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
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
                      <p className="font-semibold text-slate-900 dark:text-white text-base">
                        {h.molecule.name}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        ChEMBL ID:{" "}
                        <span className="font-mono">{h.molecule.molecule_chembl_id}</span> · Type:{" "}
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
                            Known ChEMBL indications ({h.molecule_existing_indications.length}):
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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-aqua-600 dark:text-aqua-400" aria-hidden="true" />
                  Comparator drugs ({h.explainability.comparator_drugs.length})
                </CardTitle>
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
                        className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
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
                          <p className="mt-1 text-brand-700 dark:text-brand-400 font-semibold">
                            {"Structural similarity to the candidate"} {c.tanimoto_similarity.toFixed(3)}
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
                  <TestTube className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                  ChEMBL bioassays ({h.supporting_assays.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {h.supporting_assays.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    No ChEMBL bioassay for this candidate is in the dataset. {"The hypothesis rests on a chemical pattern and structural similarity alone, which is why it needs a lab test."}
                  </p>
                ) : (
                  <div className="max-h-80 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="data-table num text-xs">
                      <thead>
                        <tr>
                          <th scope="col">Assay</th>
                          <th scope="col">Type</th>
                          <th scope="col">Value</th>
                          <th scope="col" className="text-right">{"Potency (pChEMBL)"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {h.supporting_assays.map((a, idx) => (
                          <tr key={idx}>
                            <td className="font-mono text-[11px]">
                              {a.assay_chembl_id}
                            </td>
                            <td className="font-medium">
                              {a.standard_type}
                            </td>
                            <td>
                              {a.standard_value !== null ? a.standard_value : "—"}{" "}
                              {a.standard_units ?? ""}
                            </td>
                            <td className="text-right font-semibold text-slate-900 dark:text-white">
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

        <div className="lg:sticky lg:top-20 lg:col-span-4">
          <LabReviewPanel hypothesisId={h.id} reviews={h.reviews} />
        </div>
      </div>
    </div>
  );
}
