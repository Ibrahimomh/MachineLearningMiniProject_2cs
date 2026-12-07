"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Dna,
  FlaskConical,
  HeartPulse,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Molecule2DCanvas } from "@/components/chemistry/Molecule2DCanvas";
import { getTierBadgeStyle } from "@/lib/utils";

export default function ChemicalFamiliesPage() {
  const [search, setSearch] = useState("");
  const [onlyMined, setOnlyMined] = useState(true);
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);

  const listQuery = useQuery({
    queryKey: ["families", { search, onlyMined }],
    queryFn: () =>
      api.getFamilies({
        search: search || undefined,
        only_mined: onlyMined || undefined,
      }),
  });

  const activeId = selectedFamilyId ?? listQuery.data?.items[0]?.family_id ?? null;

  const detailQuery = useQuery({
    queryKey: ["family-detail", activeId],
    queryFn: () => api.getFamilyDetail(activeId!),
    enabled: activeId !== null,
  });

  const totalMols = listQuery.data?.total_clustered_molecules ?? 35263;
  const minedCount = listQuery.data?.mined_families_count ?? 24;
  const totalFamilies = listQuery.data?.total_families ?? 30;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-teal-500/20 bg-gradient-to-br from-slate-900 via-teal-950 to-indigo-950 p-6 sm:p-7 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 text-xs font-semibold text-teal-200">
              <Layers className="h-3.5 w-3.5" />
              Ward Hierarchical Clustering Space
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {totalMols.toLocaleString()} Molecules Grouped into{" "}
              <span className="bg-gradient-to-r from-teal-300 to-indigo-300 bg-clip-text text-transparent">
                {totalFamilies} Chemical Families
              </span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Explore the <strong className="text-white">{minedCount} mined chemical families</strong>{" "}
              used for per-family association rule discovery. Select any family to inspect its core
              Murcko scaffold, enriched kinase targets, associated diseases, and Tier A / Tier B
              repurposing leads.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur">
              <p className="text-slate-300">Clustered Space</p>
              <p className="text-xl font-extrabold text-white">{totalMols.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-teal-400/30 bg-teal-500/15 px-4 py-2.5 backdrop-blur">
              <p className="text-teal-200">Mined Families</p>
              <p className="text-xl font-extrabold text-teal-300">
                {minedCount} / {totalFamilies}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Family Selector */}
        <div className="lg:col-span-5 space-y-3">
          <Card>
            <CardContent className="p-3.5 space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search family #, kinase, approved drug (e.g. Imatinib)..."
                  className="pl-8"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyMined}
                    onChange={(e) => setOnlyMined(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  Show only the {minedCount} rule-mined families
                </label>
                <span className="text-slate-500 dark:text-slate-400">
                  {listQuery.data?.items.length ?? 0} shown
                </span>
              </div>
            </CardContent>
          </Card>

          {listQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
              {listQuery.data?.items.map((fam) => {
                const selected = activeId === fam.family_id;
                return (
                  <button
                    key={fam.family_id}
                    type="button"
                    onClick={() => setSelectedFamilyId(fam.family_id)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition-all ${
                      selected
                        ? "border-teal-400 bg-teal-50/70 ring-1 ring-teal-400 dark:border-teal-500 dark:bg-teal-500/15"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Family #{fam.family_id}
                        </span>
                        {fam.is_mined_for_rules && (
                          <Badge variant="default" className="text-[10px]">
                            Mined ({fam.n_rules} rules)
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        {fam.n_molecules.toLocaleString()} mols
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 truncate">
                      Top Kinase: {fam.top_kinase} ({fam.top_kinase_fold.toFixed(1)}×)
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {fam.n_strong_rules_lift3 > 0 && (
                        <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-700 dark:text-indigo-300">
                          {fam.n_strong_rules_lift3} rules (lift ≥ 3)
                        </span>
                      )}
                      {fam.n_leads > 0 && (
                        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                          {fam.n_leads} leads ({fam.n_tier_a_leads}A / {fam.n_tier_b_leads}B)
                        </span>
                      )}
                      {fam.example_approved.slice(0, 2).map((drug) => (
                        <span
                          key={drug}
                          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {drug}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Family Detail Inspector */}
        <div className="lg:col-span-7 space-y-5">
          {detailQuery.isLoading || !detailQuery.data ? (
            <Skeleton className="h-[520px] rounded-2xl" />
          ) : (
            <>
              <Card className="overflow-hidden">
                <div className="h-1.5 w-full bg-gradient-to-r from-teal-500 via-cyan-500 to-indigo-500" />
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        Chemical Family #{detailQuery.data.family_id}
                      </CardTitle>
                      <CardDescription>
                        {detailQuery.data.n_molecules.toLocaleString()} molecules •{" "}
                        {detailQuery.data.n_scaffolds.toLocaleString()} unique scaffolds •{" "}
                        {detailQuery.data.n_approved} approved drugs
                      </CardDescription>
                    </div>
                    <Link
                      href={`/rules?family=${detailQuery.data.family_id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:from-teal-500 hover:to-cyan-500 dark:from-teal-500 dark:to-cyan-500 dark:text-slate-950"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Explore All {detailQuery.data.n_rules} Rules
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-center">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <Molecule2DCanvas
                      smiles={detailQuery.data.top_scaffold_smiles}
                      moleculeType="Small molecule"
                      width={230}
                      height={155}
                    />
                    <span className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Representative Top Murcko Scaffold
                    </span>
                  </div>
                  <div className="sm:col-span-7 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-slate-500 dark:text-slate-400">With Bioactivity</p>
                        <p className="text-base font-extrabold text-slate-900 dark:text-white">
                          {detailQuery.data.n_with_activity.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-slate-500 dark:text-slate-400">Mean Intra-Tanimoto</p>
                        <p className="text-base font-extrabold text-slate-900 dark:text-white">
                          {detailQuery.data.mean_intra_tanimoto.toFixed(3)}
                        </p>
                      </div>
                    </div>

                    {detailQuery.data.example_approved.length > 0 && (
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Approved Kinase Drugs in Family:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {detailQuery.data.example_approved.map((d) => (
                            <Badge key={d} variant="secondary" className="text-[11px]">
                              {d}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Enriched Kinases & Diseases */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Dna className="h-4 w-4 text-indigo-500" />
                      Main Enriched Kinases
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailQuery.data.enriched_targets.length === 0 ? (
                      <p className="text-xs text-slate-500">No enriched kinase targets listed.</p>
                    ) : (
                      detailQuery.data.enriched_targets.slice(0, 6).map((t) => (
                        <div
                          key={t.target_chembl_id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {t.target_name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t.potent_in_cluster} potent / {t.tested_in_cluster} tested
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                            {t.fold_enrichment.toFixed(1)}×
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <HeartPulse className="h-4 w-4 text-rose-500" />
                      Main Enriched Diseases
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailQuery.data.enriched_diseases.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No specific disease enrichment above threshold for this family.
                      </p>
                    ) : (
                      detailQuery.data.enriched_diseases.slice(0, 6).map((d) => (
                        <div
                          key={d.efo_term}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <span className="font-semibold capitalize text-slate-900 dark:text-white truncate">
                            {d.efo_term}
                          </span>
                          <span className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">
                            {d.fold_enrichment.toFixed(1)}× ({d.n_in_cluster})
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Family Repurposing Leads */}
              {detailQuery.data.leads.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FlaskConical className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                      Repurposing Leads in Family #{detailQuery.data.family_id} (
                      {detailQuery.data.leads.length})
                    </CardTitle>
                    <CardDescription>
                      Tier A = already measured &amp; potent • Tier B = unmeasured novel lab experiment
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailQuery.data.leads.slice(0, 8).map((lead) => (
                      <Link
                        key={lead.id}
                        href={`/hypotheses/${encodeURIComponent(lead.id)}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs transition-all hover:border-teal-400 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-teal-500"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getTierBadgeStyle(
                              lead.tier
                            )}`}
                          >
                            {lead.tier}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {lead.candidate}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                            {lead.target_name}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            (vs {lead.known_reference_drug})
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-bold text-teal-700 dark:text-teal-400">
                          <Sparkles className="h-3 w-3" />
                          Inspect 3D Lead Map
                        </span>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
