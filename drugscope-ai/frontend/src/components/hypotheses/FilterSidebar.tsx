"use client";

import { useState } from "react";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, SearchInput, Select } from "@/components/ui/input";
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
  const [open, setOpen] = useState(false);
  const activeCount = [search, source, tier, disease, target, moleculeType, reviewStatus].filter(
    Boolean
  ).length + (minPhase !== undefined ? 1 : 0) + (onlyWithSmiles ? 1 : 0);

  const fields = (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="f-search" className="field-label">
          Search
        </label>
        <SearchInput
          id="f-search"
          value={search}
          onChange={(e) => setFilter("search", e.target.value)}
          placeholder="Molecule, kinase or disease"
        />
      </div>

      <div>
        <label htmlFor="f-source" className="field-label">
          Source
        </label>
        <Select id="f-source" value={source} onChange={(e) => setFilter("source", e.target.value)}>
          <option value="">All sources</option>
          <option value="association_rule_lead">{"Pattern-based leads"}</option>
          <option value="bioactivity_repurposing">{"Measured ChEMBL activity"}</option>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        <div>
          <label htmlFor="f-tier" className="field-label">
            {"Evidence level"}
          </label>
          <Select id="f-tier" value={tier} onChange={(e) => setFilter("tier", e.target.value)}>
            <option value="">All tiers</option>
            {(options?.tiers ?? ["Tier A", "Tier B", "Tier C"]).map((tierName) => (
              <option key={tierName} value={tierName}>
                {tierName === "Tier A" ? "Tier A (measured / strong)" : tierName === "Tier B" ? "Tier B (untested / moderate)" : `${tierName} (weaker)`}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="f-sort" className="field-label">
            Sort by
          </label>
          <Select id="f-sort" value={sortBy} onChange={(e) => setFilter("sortBy", e.target.value)}>
            <option value="confidence_score">{"Priority score"}</option>
            <option value="best_pchembl">{"Potency"}</option>
            <option value="rule_lift">{"Pattern enrichment"}</option>
            <option value="molecule_name">Molecule name</option>
          </Select>
        </div>
      </div>

      <div>
        <label htmlFor="f-disease" className="field-label">
          Disease
        </label>
        <Select id="f-disease" value={disease} onChange={(e) => setFilter("disease", e.target.value)}>
          <option value="">All diseases ({options?.diseases.length ?? 0})</option>
          {(options?.diseases ?? []).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label htmlFor="f-target" className="field-label">
          Kinase target
        </label>
        <Select id="f-target" value={target} onChange={(e) => setFilter("target", e.target.value)}>
          <option value="">All targets ({options?.targets.length ?? 0})</option>
          {(options?.targets ?? []).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        <div>
          <label htmlFor="f-phase" className="field-label">
            Minimum phase
          </label>
          <Select
            id="f-phase"
            value={minPhase ?? ""}
            onChange={(e) =>
              setFilter("minPhase", e.target.value === "" ? undefined : Number(e.target.value))
            }
          >
            <option value="">Any phase</option>
            <option value="4">Approved</option>
            <option value="3">Phase 3+</option>
            <option value="2">Phase 2+</option>
          </Select>
        </div>
        <div>
          <label htmlFor="f-type" className="field-label">
            Molecule type
          </label>
          <Select
            id="f-type"
            value={moleculeType}
            onChange={(e) => setFilter("moleculeType", e.target.value)}
          >
            <option value="">All types</option>
            {(options?.molecule_types ?? []).map((mt) => (
              <option key={mt} value={mt}>
                {mt}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <label htmlFor="f-review" className="field-label">
          Review status
        </label>
        <Select
          id="f-review"
          value={reviewStatus}
          onChange={(e) => setFilter("reviewStatus", e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="unreviewed">Awaiting review</option>
          <option value="validate">Marked plausible</option>
          <option value="needs_experiment">Needs experiment</option>
          <option value="reject">Rejected</option>
        </Select>
      </div>

      <Checkbox
        checked={onlyWithSmiles}
        onChange={(e) => setFilter("onlyWithSmiles", e.target.checked)}
        label={"Only molecules with a drawable structure"}
      />
    </div>
  );

  return (
    <section
      aria-labelledby="filters-heading"
      className="panel overflow-hidden lg:sticky lg:top-20"
    >
      <div className="h-1 w-full bg-brand-700 dark:bg-brand-400" />
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2
          id="filters-heading"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"
        >
          <SlidersHorizontal
            className="h-4 w-4 text-brand-700 dark:text-brand-400"
            aria-hidden="true"
          />
          Filter hypotheses
          {activeCount > 0 && (
            <span className="num inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand-700 px-1.5 text-[11px] font-semibold text-white dark:bg-brand-400 dark:text-slate-950">
              {activeCount}
            </span>
          )}
        </h2>
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            disabled={activeCount === 0}
            title={activeCount === 0 ? "No filters to clear" : "Clear all filters"}
            className="h-8 px-2.5"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 lg:hidden"
            aria-expanded={open}
            aria-controls="filter-fields"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? "Hide" : "Show"}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>
      <div
        id="filter-fields"
        className={`p-4 ${open ? "block" : "hidden"} lg:block`}
      >
        {fields}
      </div>
    </section>
  );
}
