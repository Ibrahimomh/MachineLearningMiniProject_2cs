"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Download, FlaskConical, LayoutGrid, Layers, List, Loader2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useExplorerStore } from "@/store/useExplorerStore";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { StatsOverview } from "@/components/hypotheses/StatsOverview";
import { FilterSidebar } from "@/components/hypotheses/FilterSidebar";
import { HypothesisCard } from "@/components/hypotheses/HypothesisCard";
import { HypothesisTable } from "@/components/hypotheses/HypothesisTable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;

const REVIEW_LABELS: Record<string, string> = {
  unreviewed: "Awaiting review",
  validate: "Marked plausible",
  needs_experiment: "Needs experiment",
  reject: "Rejected",
};

const SOURCE_LABELS_PLAIN: Record<string, string> = {
  association_rule_lead: "Pattern-based leads",
  bioactivity_repurposing: "Measured ChEMBL activity",
};

const SOURCE_LABELS: Record<string, string> = {
  association_rule_lead: "Pattern-based leads",
  bioactivity_repurposing: "ChEMBL bioactivity",
};

function csvCell(value: string | number | null | undefined) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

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
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [view, setView] = useState<"table" | "cards">("cards");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: api.getStats });
  const filtersQuery = useQuery({ queryKey: ["filter-options"], queryFn: api.getFilterOptions });

  const params = {
    search: debouncedSearch || undefined,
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
  };

  const hypothesesQuery = useQuery({
    queryKey: ["hypotheses", params],
    queryFn: () => api.getHypotheses(params),
    placeholderData: (prev) => prev,
  });

  const total = hypothesesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const ruleLeads = statsQuery.data?.rule_lead_hypotheses ?? 59;
  const bioactivity = statsQuery.data?.bioactivity_hypotheses ?? 220;

  const streams = [
    {
      source: "",
      tier: "",
      label: "All",
      icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      source: "association_rule_lead",
      tier: "",
      label: `Pattern-based leads (${ruleLeads})`,
      icon: <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      source: "association_rule_lead",
      tier: "Tier B",
      label: "Untested, need a first lab test (22)",
      icon: <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      source: "bioactivity_repurposing",
      tier: "",
      label: `Measured ChEMBL activity (${bioactivity})`,
      icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  const chips: { key: string; label: string; clear: () => void }[] = [
    debouncedSearch && { key: "search", label: `“${debouncedSearch}”`, clear: () => setFilter("search", "") },
    source && {
      key: "source",
      label: SOURCE_LABELS_PLAIN[source] ?? source,
      clear: () => setFilter("source", ""),
    },
    tier && { key: "tier", label: tier, clear: () => setFilter("tier", "") },
    disease && { key: "disease", label: disease, clear: () => setFilter("disease", "") },
    target && { key: "target", label: target, clear: () => setFilter("target", "") },
    moleculeType && { key: "type", label: moleculeType, clear: () => setFilter("moleculeType", "") },
    reviewStatus && {
      key: "review",
      label: REVIEW_LABELS[reviewStatus] ?? reviewStatus,
      clear: () => setFilter("reviewStatus", ""),
    },
    minPhase !== undefined && {
      key: "phase",
      label: minPhase >= 4 ? "Approved" : `Phase ${minPhase}+`,
      clear: () => setFilter("minPhase", undefined),
    },
    onlyWithSmiles && {
      key: "smiles",
      label: "With structure",
      clear: () => setFilter("onlyWithSmiles", false),
    },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  const handleExportTierB = async () => {
    setExporting(true);
    setExportError(null);
    try {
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
        "structural_similarity_0_to_1",
        "pattern_enrichment",
        "pattern_share_active",
        "review_status",
        "chemical_structure",
      ];
      const rows = res.items.map((item) =>
        [
          item.id,
          item.molecule_chembl_id,
          item.tier,
          item.target_name,
          item.disease,
          item.known_reference_drug,
          item.tanimoto_similarity,
          item.rule_lift,
          item.rule_confidence,
          item.review_status,
          item.molecule_smiles,
        ]
          .map(csvCell)
          .join(",")
      );
      const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "drugscope_tier_b_lab_testing_queue.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold leading-tight text-slate-900 sm:text-[1.5rem] dark:text-white">
            Hypotheses
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <strong className="font-semibold text-slate-900 dark:text-white">
              molecule → kinase → disease
            </strong>
            , ranked for lab testing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {streams.map((tab) => {
            const active = source === tab.source && tier === tab.tier;
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter("source", tab.source);
                  setFilter("tier", tab.tier);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-brand-800 bg-brand-800 text-white dark:border-brand-400 dark:bg-brand-400 dark:text-slate-950"
                    : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
                )}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleExportTierB}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Export CSV
          </button>
        </div>
      </div>

      {exportError && <ErrorState title="The CSV export failed" error={new Error(exportError)} />}

      <StatsOverview stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <aside
          className="lg:sticky lg:top-20 lg:col-span-4 xl:col-span-3"
          aria-label="Filters"
        >
          <FilterSidebar options={filtersQuery.data} />
        </aside>

        <section className="space-y-4 lg:col-span-8 xl:col-span-9" aria-labelledby="results-heading">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="results-heading"
                className="num text-sm text-slate-600 dark:text-slate-400"
                aria-live="polite"
              >
                {hypothesesQuery.isLoading ? (
                  "Loading hypotheses…"
                ) : (
                  <>
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      {total.toLocaleString()}
                    </strong>{" "}
                    {total === 1 ? "hypothesis" : "hypotheses"}
                    {totalPages > 1 && ` · page ${page} of ${totalPages}`}
                  </>
                )}
              </h2>
              <div className="flex items-center gap-2">
                {hypothesesQuery.isFetching && !hypothesesQuery.isLoading && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Updating
                  </span>
                )}
                <div
                  role="group"
                  aria-label="Result view"
                  className="flex items-center gap-0.5 rounded-lg border border-slate-200 p-0.5 dark:border-slate-700"
                >
                  <button
                    type="button"
                    aria-pressed={view === "table"}
                    onClick={() => setView("table")}
                    title="Table"
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                      view === "table"
                        ? "bg-brand-800 text-white dark:bg-brand-500/20 dark:text-brand-100"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
                    )}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={view === "cards"}
                    onClick={() => setView("cards")}
                    title="Cards"
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                      view === "cards"
                        ? "bg-brand-800 text-white dark:bg-brand-500/20 dark:text-brand-100"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white",
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {chips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {chips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    aria-label={`Remove filter ${chip.label}`}
                  >
                    {chip.label}
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {hypothesesQuery.isError && (
            <ErrorState
              title="Could not load hypotheses"
              error={hypothesesQuery.error}
              onRetry={() => hypothesesQuery.refetch()}
            />
          )}

          {hypothesesQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-44 w-full rounded-lg" />
              ))}
            </div>
          ) : hypothesesQuery.data && hypothesesQuery.data.items.length === 0 ? (
            <EmptyState
              title="No hypotheses match these filters"
              description="Try a broader disease, target or review status, or clear the filters."
              action={
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            <div
              className={cn(
                "transition-opacity",
                view === "cards" && "space-y-3",
                hypothesesQuery.isPlaceholderData && "opacity-60"
              )}
            >
              {view === "table" ? (
                <HypothesisTable items={hypothesesQuery.data?.items ?? []} />
              ) : (
                hypothesesQuery.data?.items.map((h) => (
                  <HypothesisCard key={h.id} hypothesis={h} />
                ))
              )}
            </div>
          )}

          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => {
              setPage(p);
              document.getElementById("results-heading")?.scrollIntoView({ behavior: "smooth" });
            }}
            label="Hypotheses pages"
          />
        </section>
      </div>
    </div>
  );
}
