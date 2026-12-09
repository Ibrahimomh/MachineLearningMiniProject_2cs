"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dna } from "lucide-react";
import { api } from "@/lib/api";
import type { TargetSummary } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Stat } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/pagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, SearchInput } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AlphaFoldMolstarViewer } from "@/components/chemistry/AlphaFoldMolstarViewer";

export default function TargetsDirectoryPage() {
  const [search, setSearch] = useState("");
  const [onlyWithHypotheses, setOnlyWithHypotheses] = useState(true);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TargetSummary | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const viewerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const query = useQuery({
    queryKey: ["targets", { search: debouncedSearch, onlyWithHypotheses, page }],
    placeholderData: (prev) => prev,
    queryFn: () =>
      api.getTargets({
        search: debouncedSearch || undefined,
        only_with_hypotheses: onlyWithHypotheses || undefined,
        page,
        page_size: 16,
      }),
  });

  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: () => api.getStats() });

  const activeTarget = selected ?? query.data?.items[0] ?? null;
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 16));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Targets"
        description="Pick a kinase to see its predicted structure."
      >
        <div className="grid grid-cols-2 gap-3 sm:max-w-2xl lg:grid-cols-3">
          <Stat
            accent
            label="Kinase targets"
            value={(statsQuery.data?.total_targets ?? 548).toLocaleString()}
            hint="Human kinases in the dataset"
          />
          <Stat
            label="With hypotheses"
            value={onlyWithHypotheses ? total.toLocaleString() : "—"}
            hint="Kinases that have at least one lead"
          />
          <Stat
            label="Activity measurements"
            value={(statsQuery.data?.total_assays ?? 15575).toLocaleString()}
            hint="ChEMBL measurements behind them"
          />
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="panel space-y-3 p-3.5">
            <div>
              <label htmlFor="t-search" className="field-label">
                Search kinases
              </label>
              <SearchInput
                id="t-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. ERBB2, ABL1, BRAF, TYK2"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Checkbox
                checked={onlyWithHypotheses}
                onChange={(e) => {
                  setOnlyWithHypotheses(e.target.checked);
                  setPage(1);
                }}
                label="Only targets with hypotheses"
              />
              <span className="num text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                {total} targets
              </span>
            </div>
          </div>

          {query.isError && (
            <ErrorState title="Could not load targets" error={query.error} onRetry={() => query.refetch()} />
          )}

          {query.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-lg" />
              ))}
            </div>
          ) : query.data && query.data.items.length === 0 ? (
            <EmptyState title="No kinase matches this search" description="Try the gene symbol or the ChEMBL target ID." />
          ) : (
            <ul className="space-y-2" aria-label="Kinase targets">
              {query.data?.items.map((t) => {
                const isSelected = activeTarget?.target_chembl_id === t.target_chembl_id;
                return (
                  <li key={t.target_chembl_id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelected(t);
                      if (window.innerWidth < 1024) {
                        viewerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.pref_name}
                      </p>
                      <Badge variant="default" className="shrink-0 text-[10px]">
                        {t.hypothesis_count} {t.hypothesis_count === 1 ? "hypothesis" : "hypotheses"}
                      </Badge>
                    </div>
                    <p className="num mt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{t.target_chembl_id}</span> · {t.active_molecule_count} active molecules ·{" "}
                      {t.approved_drug_count} approved drugs
                    </p>
                    {t.top_diseases.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {t.top_diseases.slice(0, 3).map((d) => (
                          <span
                            key={d}
                            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                  </li>
                );
              })}
            </ul>
          )}

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} label="Target pages" />
        </div>

        <div ref={viewerRef} className="scroll-mt-20 lg:col-span-7">
          <Card className="lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Dna className="h-4 w-4 text-aqua-600 dark:text-aqua-400" aria-hidden="true" />
                {activeTarget ? activeTarget.pref_name : "Select a kinase"}
              </CardTitle>
              <CardDescription>
                {activeTarget
                  ? `${activeTarget.target_chembl_id} · ${activeTarget.organism} · ${activeTarget.target_type}`
                  : "The AlphaFold predicted structure will appear here."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activeTarget && (
                <AlphaFoldMolstarViewer
                  targetChemblId={activeTarget.target_chembl_id}
                  targetName={activeTarget.pref_name}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
