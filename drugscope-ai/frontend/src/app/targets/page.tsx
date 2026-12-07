"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Dna, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { TargetSummary } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AlphaFoldMolstarViewer } from "@/components/chemistry/AlphaFoldMolstarViewer";

export default function TargetsDirectoryPage() {
  const [search, setSearch] = useState("");
  const [onlyWithHypotheses, setOnlyWithHypotheses] = useState(true);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TargetSummary | null>(null);

  const query = useQuery({
    queryKey: ["targets", { search, onlyWithHypotheses, page }],
    queryFn: () =>
      api.getTargets({
        search: search || undefined,
        only_with_hypotheses: onlyWithHypotheses || undefined,
        page,
        page_size: 16,
      }),
  });

  const activeTarget = selected ?? query.data?.items[0] ?? null;
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 16));

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-400/25 blur-3xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">
          Human Kinase Targets &amp;{" "}
          <span className="bg-gradient-to-r from-indigo-300 to-cyan-300 bg-clip-text text-transparent">
            AlphaFold 3D Structures
          </span>
        </h1>
        <p className="text-sm text-slate-300 mt-1 max-w-2xl">
          Select any kinase target to resolve its UniProt accession via ChEMBL and inspect the
          AlphaFold predicted 3D protein structure interactively in Mol*.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-3">
          <Card>
            <CardContent className="p-3.5 space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search kinase (e.g. ERBB2, ABL1, B-raf, TYK2)..."
                  className="pl-8"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={onlyWithHypotheses}
                    onChange={(e) => {
                      setOnlyWithHypotheses(e.target.checked);
                      setPage(1);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  Targets with active hypotheses only
                </label>
                <span className="text-slate-500 dark:text-slate-400">{total} targets</span>
              </div>
            </CardContent>
          </Card>

          {query.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {query.data?.items.map((t) => {
                const isSelected = activeTarget?.target_chembl_id === t.target_chembl_id;
                return (
                  <button
                    key={t.target_chembl_id}
                    type="button"
                    onClick={() => setSelected(t)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? "border-indigo-400 bg-indigo-50/80 ring-1 ring-indigo-400 dark:border-indigo-500 dark:bg-indigo-500/15"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {t.pref_name}
                      </p>
                      <Badge variant="default" className="shrink-0 text-[10px]">
                        {t.hypothesis_count} hyp.
                      </Badge>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {t.target_chembl_id} • {t.active_molecule_count} active molecules •{" "}
                      {t.approved_drug_count} approved drugs
                    </p>
                    {t.top_diseases.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {t.top_diseases.slice(0, 3).map((d) => (
                          <span
                            key={d}
                            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <Card className="sticky top-20 overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500" />
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Dna className="h-5 w-5 text-indigo-500" />
                {activeTarget ? activeTarget.pref_name : "Select a Kinase Target"}
              </CardTitle>
              <CardDescription>
                {activeTarget
                  ? `${activeTarget.target_chembl_id} • ${activeTarget.organism} • ${activeTarget.target_type}`
                  : "AlphaFold predicted 3D protein structure powered by Mol*"}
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
