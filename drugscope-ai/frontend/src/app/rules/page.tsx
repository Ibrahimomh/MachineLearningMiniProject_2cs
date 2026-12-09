"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, GitBranch, Loader2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PageHeader, Stat } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Checkbox, SearchInput, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";
import { HelpTip, Term } from "@/components/ui/term";
import { TERMS, type TermKey } from "@/lib/terms";

type ClusteringMethod = "all" | "ward" | "hdbscan";
type SortKey = "lift" | "confidence" | "n_molecules";
const PAGE_SIZE = 20;

/** A right-aligned table header that sorts the whole result set, not just this page. */
function SortableHeader({
  sortKey,
  active,
  dir,
  onSort,
  label,
  tip,
}: {
  sortKey: SortKey;
  active: SortKey;
  dir: "asc" | "desc";
  onSort: (key: SortKey) => void;
  label: string;
  tip: TermKey;
}) {
  const isActive = active === sortKey;
  const Icon = !isActive ? ArrowUpDown : dir === "desc" ? ArrowDown : ArrowUp;
  return (
    <th
      scope="col"
      className="text-right"
      aria-sort={isActive ? (dir === "desc" ? "descending" : "ascending") : "none"}
    >
      <span className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => onSort(sortKey)}
          title={`Sort by ${label.toLowerCase()}`}
          className={cn(
            "inline-flex items-center gap-1 rounded px-1 py-0.5 uppercase tracking-[0.06em] hover:text-slate-900 dark:hover:text-white",
            isActive && "text-slate-900 dark:text-white"
          )}
        >
          {label}
          <Icon className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
        </button>
        <HelpTip term={tip} align="end" />
      </span>
    </th>
  );
}



const METHODS: { id: ClusteringMethod; label: string }[] = [
  { id: "all", label: "Groups and sub-groups" },
  { id: "ward", label: "Compound groups" },
  { id: "hdbscan", label: "Sub-groups" },
];

/** Split the pattern sentence into the chemical features it combines, so the
 *  table shows chips instead of a repeated sentence. */
function patternFeatures(sentence: string): string[] {
  let body = sentence.trim();
  body = body.replace(/^Compounds\s+(that\s+are\s+|combining\s+|with\s+)?/i, "");
  body = body.replace(/\s+(are|is)\s+(strongly\s+)?enriched\s+for\s+activity\s+on\s+.*$/i, "");
  body = body.replace(/\s+(are|is)\s+(strongly\s+)?enriched.*$/i, "");
  body = body.replace(/\.$/, "");
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === "(") depth += 1;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && body.slice(i, i + 5).toLowerCase() === " and ") {
      parts.push(current.trim());
      current = "";
      i += 4;
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts.filter(Boolean);
}

function RuleExplorerContent() {
  const searchParams = useSearchParams();
  const familyParam = searchParams.get("family") ?? "";

  const [clusteringMethod, setClusteringMethod] = useState<ClusteringMethod>("all");
  const [sortBy, setSortBy] = useState<SortKey>("lift");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [family, setFamily] = useState<string>(familyParam);
  const [hdbscanCluster, setHdbscanCluster] = useState<string>("");
  const [search, setSearch] = useState("");
  const [minLift, setMinLift] = useState<number>(3.0);
  const [onlyTargetRules, setOnlyTargetRules] = useState(true);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  useEffect(() => {
    setFamily(familyParam);
    setPage(1);
  }, [familyParam]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const params = {
    clustering_method: clusteringMethod,
    family: family !== "" ? Number(family) : undefined,
    hdbscan_cluster: hdbscanCluster !== "" ? Number(hdbscanCluster) : undefined,
    search: debouncedSearch || undefined,
    min_lift: minLift,
    only_target_rules: onlyTargetRules || undefined,
    sort_by: sortBy,
    sort_dir: sortDir,
    page,
    page_size: PAGE_SIZE,
  };

  const query = useQuery({
    queryKey: ["rules", params],
    queryFn: () => api.getRules(params),
    placeholderData: (prev) => prev,
  });

  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selectedHdb = query.data?.selected_hdbscan;

  const handleSort = (key: SortKey) => {
    if (key === sortBy) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDir("desc");
    }
    setPage(1);
  };

  const handleMethodChange = (next: ClusteringMethod) => {
    setClusteringMethod(next);
    if (next === "ward") setHdbscanCluster("");
    if (next === "hdbscan") setFamily("");
    setPage(1);
  };

  const resetAll = () => {
    setClusteringMethod("all");
    setFamily("");
    setHdbscanCluster("");
    setSearch("");
    setMinLift(1);
    setOnlyTargetRules(false);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Patterns"
        description="Chemical features linked to kinase activity. Not proof of activity."
      >
        <div className="grid grid-cols-2 gap-3 sm:max-w-2xl lg:grid-cols-3">
          <Stat accent label="Chemical patterns" value="7,382" hint="Found inside the 24 analysed groups" />
          <Stat
            label="Sub-groups covered"
            value={(query.data?.total_hdbscan_mapped ?? 570).toLocaleString()}
            hint="Tighter sub-groups inside the compound groups"
          />
          <Stat
            label="Matching your filters"
            value={total.toLocaleString()}
            hint="Patterns shown with the filters below"
          />
        </div>
      </PageHeader>

      <section
        aria-label="Rule filters"
        className="panel space-y-3 p-3.5"
      >
        <div role="group" aria-label={"Grouping"} className="flex flex-wrap gap-1.5">
          {METHODS.map((m) => {
            const active = clusteringMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleMethodChange(m.id)}
                className={cn("chip font-medium", active && "chip-active")}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <label htmlFor="r-search" className="field-label">
              Search
            </label>
            <SearchInput
              id="r-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={"Kinase, chemical group or group number"}
            />
          </div>

          {clusteringMethod !== "hdbscan" && (
            <div>
              <label htmlFor="r-family" className="field-label inline-flex items-center gap-1">
                {"Compound group"} <HelpTip term="family" />
              </label>
              <Select
                id="r-family"
                value={family}
                onChange={(e) => {
                  setFamily(e.target.value);
                  setHdbscanCluster("");
                  setPage(1);
                }}
              >
                <option value="">{"All 24 groups"}</option>
                {(query.data?.mined_families ?? []).map((f) => (
                  <option key={f} value={f}>
                    {"Compound group"} #{f}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {clusteringMethod !== "ward" && (
            <div>
              <label htmlFor="r-hdb" className="field-label inline-flex items-center gap-1">
                {"Sub-group"} <HelpTip term="cluster" />
              </label>
              <Select
                id="r-hdb"
                value={hdbscanCluster}
                onChange={(e) => {
                  setHdbscanCluster(e.target.value);
                  setFamily("");
                  setPage(1);
                }}
              >
                <option value="">{"All sub-groups"}</option>
                {(query.data?.hdbscan_clusters ?? []).map((hc) => (
                  <option key={hc.hdbscan_cluster} value={hc.hdbscan_cluster}>
                    #{hc.hdbscan_cluster} → {"group"} #{hc.ward_family} ({hc.n_molecules} mols
                    {hc.n_leads > 0 ? `, ${hc.n_leads} leads` : ""})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <label htmlFor="r-lift" className="field-label inline-flex items-center gap-1">
              {"Minimum enrichment"} <HelpTip term="lift" />
            </label>
            <Select
              id="r-lift"
              value={minLift}
              onChange={(e) => {
                setMinLift(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={1}>{"Any (1× or more)"}</option>
              <option value={2}>{"Moderate (2× or more)"}</option>
              <option value={3}>{"Strong (3× or more)"}</option>
              <option value={5}>{"Very strong (5× or more)"}</option>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox
            checked={onlyTargetRules}
            onChange={(e) => {
              setOnlyTargetRules(e.target.checked);
              setPage(1);
            }}
            label={"Only patterns linked to a kinase"}
          />
          <p className="num flex items-end justify-end gap-1.5 text-xs text-slate-600 dark:text-slate-400" aria-live="polite">
            {query.isFetching && <Loader2 className="mb-1 inline h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <strong className="text-base font-semibold leading-none text-slate-900 dark:text-white">
              {total.toLocaleString()}
            </strong>{" "}
            {total === 1 ? "pattern" : "patterns"}
          </p>
        </div>
      </section>

      {selectedHdb && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-aqua-200 bg-aqua-50 px-3.5 py-2 text-xs text-aqua-950 dark:border-aqua-500/30 dark:bg-aqua-950/30 dark:text-aqua-200">
          <p className="flex items-start gap-2">
            <GitBranch className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {"Sub-group"} <strong>#{selectedHdb.hdbscan_cluster}</strong>:{" "}
              {selectedHdb.n_molecules} molecules,{" "}
              {Math.round(selectedHdb.ward_overlap_share * 100)}% of them in {"Compound group".toLowerCase()}{" "}
              <strong>#{selectedHdb.ward_family}</strong>
              {selectedHdb.n_leads > 0 ? `, ${selectedHdb.n_leads} repurposing leads` : ""}.
            </span>
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setHdbscanCluster("");
              setPage(1);
            }}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {"Clear sub-group"}
          </Button>
        </div>
      )}

      {query.isError && (
        <ErrorState title={"Could not load the patterns"} error={query.error} onRetry={() => query.refetch()} />
      )}

      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
      ) : query.data && query.data.items.length === 0 ? (
        <EmptyState
          title={"No pattern matches these filters"}
          description={"Lower the minimum enrichment, include patterns not linked to a kinase, or pick another group."}
          action={
            <Button variant="outline" size="sm" onClick={resetAll}>
              {"Show all patterns"}
            </Button>
          }
        />
      ) : (
        <div
          className={cn(
            "panel overflow-x-auto transition-opacity",
            query.isPlaceholderData && "opacity-60"
          )}
        >
          <table className="data-table min-w-[760px]">
            <caption className="sr-only">{"Chemical patterns"}</caption>
            <thead>
              <tr>
                <th scope="col" className="w-[46%]">{"Chemical pattern"}</th>
                <th scope="col">Kinase</th>
                <th scope="col">{"Group / sub-groups"}</th>
                <SortableHeader
                  sortKey="lift"
                  active={sortBy}
                  dir={sortDir}
                  onSort={handleSort}
                  label={TERMS.lift.plain}
                  tip="lift"
                />
                <SortableHeader
                  sortKey="confidence"
                  active={sortBy}
                  dir={sortDir}
                  onSort={handleSort}
                  label={TERMS.confidence.plain}
                  tip="confidence"
                />
                <SortableHeader
                  sortKey="n_molecules"
                  active={sortBy}
                  dir={sortDir}
                  onSort={handleSort}
                  label={TERMS.support.plain}
                  tip="support"
                />
              </tr>
            </thead>
            <tbody className="num">
              {query.data?.items.map((rule) => (
                <tr key={rule.id}>
                  <td className="w-[38%]">
                    <div className="flex flex-wrap gap-1" title={rule.rule_plain_english}>
                      {patternFeatures(rule.rule_plain_english).map((feature, i) => (
                        <span
                          key={`${rule.id}-f${i}`}
                          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium leading-snug text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="min-w-[12rem] leading-snug text-slate-800 dark:text-slate-200">
                    {rule.target_name ?? "—"}
                  </td>
                  <td>
                    <div className="flex w-[7.5rem] flex-wrap gap-1">
                      <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-xs font-medium text-brand-800 dark:bg-brand-500/10 dark:text-brand-300">
                        {"Group"} #{rule.family}
                      </span>
                      {(rule.hdbscan_clusters ?? []).slice(0, 2).map((hc) => (
                        <button
                          key={hc}
                          type="button"
                          title={`Show patterns for sub-group #${hc}`}
                          onClick={() => {
                            setHdbscanCluster(String(hc));
                            setFamily("");
                            setPage(1);
                          }}
                          className="rounded-md bg-warm-50 px-1.5 py-0.5 text-xs font-medium text-warm-600 hover:bg-warm-100 dark:bg-warm-500/10 dark:text-warm-300 dark:hover:bg-warm-500/20"
                        >
                          {"Sub"}#{hc}
                        </button>
                      ))}
                      {(rule.hdbscan_clusters?.length ?? 0) > 2 && (
                        <span className="px-1 py-0.5 text-xs text-slate-500 dark:text-slate-400">
                          +{(rule.hdbscan_clusters?.length ?? 0) - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="text-right">
                    <span className="block font-semibold text-slate-900 dark:text-white">
                      {rule.lift.toFixed(2)}×
                    </span>
                    <span className="meter meter-green ml-auto mt-1 w-16" aria-hidden="true">
                      <span style={{ width: `${Math.min(rule.lift / 15, 1) * 100}%` }} />
                    </span>
                  </td>
                  <td className="text-right">
                    <span className="block font-medium text-slate-900 dark:text-white">
                      {Math.round(rule.confidence * 100)}%
                    </span>
                    <span className="meter ml-auto mt-1 w-16" aria-hidden="true">
                      <span style={{ width: `${rule.confidence * 100}%` }} />
                    </span>
                  </td>
                  <td className="text-right">{rule.n_molecules.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} label={"Pattern pages"} />
    </div>
  );
}

export default function RuleExplorerPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
      <RuleExplorerContent />
    </Suspense>
  );
}
