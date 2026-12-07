"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, ChevronRight, Download, FlaskConical, Sparkles, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { useExplorerStore } from "@/store/useExplorerStore";
import { StatsOverview } from "@/components/hypotheses/StatsOverview";
import { FilterSidebar } from "@/components/hypotheses/FilterSidebar";
import { HypothesisCard } from "@/components/hypotheses/HypothesisCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 12;

export default function HypothesisExplorerPage() {
  const {
    search,
    source,
    tier,
    disease,
    target,
    moleculeType,
    reviewStatus,
    minPhase,
    onlyWithSmiles,
    sortBy,
    page,
    setFilter,
    setPage,
    resetFilters,
  } = useExplorerStore();

  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: api.getStats,
  });

  const filtersQuery = useQuery({
    queryKey: ["filter-options"],
    queryFn: api.getFilterOptions,
  });

  const hypothesesQuery = useQuery({
    queryKey: [
      "hypotheses",
      {
        search,
        source,
        tier,
        disease,
        target,
        moleculeType,
        reviewStatus,
        minPhase,
        onlyWithSmiles,
        sortBy,
        page,
      },
    ],
    queryFn: () =>
      api.getHypotheses({
        search: search || undefined,
        source: source || undefined,
        tier: tier || undefined,
        disease: disease || undefined,
        target: target || undefined,
        molecule_type: moleculeType || undefined,
        review_status: reviewStatus || undefined,
        min_phase: minPhase,
        only_with_smiles: onlyWithSmiles || undefined,
        sort_by: sortBy,
        page,
        page_size: PAGE_SIZE,
      }),
  });

  const total = hypothesesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleExportTierBLabSheet = async () => {
    const res = await api.getHypotheses({
      source: "association_rule_lead",
      tier: "Tier B",
      page: 1,
      page_size: 100,
    });
    const headers = [
      "hypothesis_id",
      "candidate_chembl_id",
      "tier",
      "target_kinase",
      "proposed_disease",
      "known_reference_drug",
      "tanimoto_similarity",
      "rule_lift",
      "rule_confidence",
      "review_status",
      "smiles",
    ];
    const csvRows = [
      headers.join(","),
      ...res.items.map((item) =>
        [
          item.id,
          item.molecule_chembl_id,
          item.tier,
          `"${item.target_name.replace(/"/g, '""')}"`,
          `"${item.disease.replace(/"/g, '""')}"`,
          `"${(item.known_reference_drug ?? "").replace(/"/g, '""')}"`,
          item.tanimoto_similarity ?? "",
          item.rule_lift ?? "",
          item.rule_confidence ?? "",
          item.review_status,
          `"${(item.molecule_smiles ?? "").replace(/"/g, '""')}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "drugscope_tier_b_lab_testing_queue.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Energetic Gradient Hero Header */}
      <section className="relative overflow-hidden rounded-3xl border border-teal-500/20 bg-gradient-to-br from-slate-900 via-teal-950 to-indigo-950 p-6 sm:p-8 text-white shadow-xl shadow-teal-950/20">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-64 w-64 rounded-full bg-indigo-500/25 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 text-xs font-semibold text-teal-200 backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Live ChEMBL Human Kinase &amp; Association-Rule Engine
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Kinase Repurposing{" "}
              <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-indigo-300 bg-clip-text text-transparent">
                Hypothesis Explorer
              </span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Discover and review computational{" "}
              <strong className="font-semibold text-white">
                Molecule → Kinase Target → Disease
              </strong>{" "}
              hypotheses with plain-language biological explanations, interactive 2D/3D chemistry,
              and AlphaFold protein structures.
            </p>
          </div>

          {/* Quick Stream Pills & Tier B Lab Export */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: "", tierVal: "", label: "All Streams" },
              { value: "association_rule_lead", tierVal: "", label: "Rule Leads (59)" },
              { value: "association_rule_lead", tierVal: "Tier B", label: "Tier B — New Lab Tests (22)" },
              { value: "bioactivity_repurposing", tierVal: "", label: "ChEMBL Bioactivity (220)" },
            ].map((tab) => {
              const active = source === tab.value && tier === tab.tierVal;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setFilter("source", tab.value);
                    setFilter("tier", tab.tierVal);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                    active
                      ? "bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-md shadow-cyan-500/30"
                      : "border border-white/15 bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  {tab.tierVal === "Tier B" ? (
                    <FlaskConical className="h-3.5 w-3.5" />
                  ) : tab.value === "association_rule_lead" ? (
                    <Sparkles className="h-3.5 w-3.5" />
                  ) : (
                    <Zap className="h-3.5 w-3.5" />
                  )}
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleExportTierBLabSheet}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 transition-all hover:bg-amber-400/25"
            >
              <Download className="h-3.5 w-3.5" />
              Export Tier B Lab CSV
            </button>
          </div>
        </div>
      </section>

      <StatsOverview stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <aside className="lg:col-span-3">
          <FilterSidebar options={filtersQuery.data} />
        </aside>

        <section className="lg:col-span-9 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-4 py-2.5 text-xs text-slate-600 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
            <span>
              Showing{" "}
              <strong className="text-slate-900 dark:text-white">
                {hypothesesQuery.data?.items.length ?? 0}
              </strong>{" "}
              of <strong className="text-slate-900 dark:text-white">{total}</strong> computational
              hypotheses
            </span>
            <span>
              Page <strong className="text-slate-900 dark:text-white">{page}</strong> of{" "}
              <strong className="text-slate-900 dark:text-white">{totalPages}</strong>
            </span>
          </div>

          {hypothesesQuery.isError && (
            <div className="flex items-center gap-3 rounded-2xl border border-rose-300/80 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Unable to load hypotheses from the API</p>
                <p className="text-xs mt-0.5">
                  Ensure the FastAPI backend is running on port 8000 (
                  {(hypothesesQuery.error as Error)?.message}).
                </p>
              </div>
            </div>
          )}

          {hypothesesQuery.isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-44 w-full rounded-2xl" />
              ))}
            </div>
          ) : hypothesesQuery.data && hypothesesQuery.data.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10 text-center dark:border-slate-700 dark:bg-slate-900/70">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No hypotheses match your current filters.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try broadening the disease, target, or review status filter.
              </p>
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-4">
                Clear All Filters
              </Button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {hypothesesQuery.data?.items.map((h) => (
                <HypothesisCard key={h.id} hypothesis={h} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Page {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
