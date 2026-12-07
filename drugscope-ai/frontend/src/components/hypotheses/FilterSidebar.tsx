"use client";

import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { FilterOptionsResponse } from "@/lib/types";
import { useExplorerStore } from "@/store/useExplorerStore";

export function FilterSidebar({ options }: { options?: FilterOptionsResponse }) {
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
    setFilter,
    resetFilters,
  } = useExplorerStore();

  const selectClass =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-500/60 dark:border-slate-700 dark:bg-slate-950/80 dark:text-slate-100";

  return (
    <Card className="sticky top-20 overflow-hidden">
      <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-cyan-500 to-indigo-500" />
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm">
            <SlidersHorizontal className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            Filter Hypotheses
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={resetFilters} className="h-7 px-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3.5 text-sm">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Search Molecule, Kinase, Disease, or ChEMBL ID
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setFilter("search", e.target.value)}
              placeholder="e.g. Neratinib, ERBB2, Breast..."
              className="pl-8"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Hypothesis Model Stream
          </label>
          <select
            className={selectClass}
            value={source}
            onChange={(e) => setFilter("source", e.target.value)}
          >
            <option value="">All Sources</option>
            <option value="association_rule_lead">Association-Rule Model Leads</option>
            <option value="bioactivity_repurposing">ChEMBL Bioactivity + Rules</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Evidence Tier
            </label>
            <select
              className={selectClass}
              value={tier}
              onChange={(e) => setFilter("tier", e.target.value)}
            >
              <option value="">All Tiers</option>
              {(options?.tiers ?? ["Tier A", "Tier B", "Tier C"]).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Sort By
            </label>
            <select
              className={selectClass}
              value={sortBy}
              onChange={(e) => setFilter("sortBy", e.target.value)}
            >
              <option value="confidence_score">Evidence Score</option>
              <option value="best_pchembl">Potency (pChEMBL)</option>
              <option value="rule_lift">Rule Lift</option>
              <option value="molecule_name">Molecule Name</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Disease / Indication
          </label>
          <select
            className={selectClass}
            value={disease}
            onChange={(e) => setFilter("disease", e.target.value)}
          >
            <option value="">All Diseases ({options?.diseases.length ?? 0})</option>
            {(options?.diseases ?? []).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Kinase Target
          </label>
          <select
            className={selectClass}
            value={target}
            onChange={(e) => setFilter("target", e.target.value)}
          >
            <option value="">All Targets ({options?.targets.length ?? 0})</option>
            {(options?.targets ?? []).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Min Phase
            </label>
            <select
              className={selectClass}
              value={minPhase ?? ""}
              onChange={(e) =>
                setFilter("minPhase", e.target.value === "" ? undefined : Number(e.target.value))
              }
            >
              <option value="">Any Phase</option>
              <option value="4">Approved (4)</option>
              <option value="3">Phase 3+</option>
              <option value="2">Phase 2+</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Molecule Type
            </label>
            <select
              className={selectClass}
              value={moleculeType}
              onChange={(e) => setFilter("moleculeType", e.target.value)}
            >
              <option value="">All Types</option>
              {(options?.molecule_types ?? []).map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Lab Review Status
          </label>
          <select
            className={selectClass}
            value={reviewStatus}
            onChange={(e) => setFilter("reviewStatus", e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="unreviewed">Awaiting Review</option>
            <option value="validate">Validated by Lab</option>
            <option value="needs_experiment">Needs Experiment</option>
            <option value="reject">Rejected</option>
          </select>
        </div>

        <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyWithSmiles}
            onChange={(e) => setFilter("onlyWithSmiles", e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 dark:border-slate-600 dark:bg-slate-900"
          />
          Only small molecules with 2D/3D SMILES
        </label>
      </CardContent>
    </Card>
  );
}
