"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, ChevronRight, GitBranch, Layers, Search, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

type ClusteringMethod = "all" | "ward" | "hdbscan";

function RuleExplorerContent() {
  const searchParams = useSearchParams();
  const initialFam = searchParams.get("family");

  const [clusteringMethod, setClusteringMethod] = useState<ClusteringMethod>("all");
  const [family, setFamily] = useState<string>(initialFam ?? "");
  const [hdbscanCluster, setHdbscanCluster] = useState<string>("");
  const [search, setSearch] = useState("");
  const [minLift, setMinLift] = useState<number>(3.0);
  const [onlyTargetRules, setOnlyTargetRules] = useState(true);
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: [
      "rules",
      { clusteringMethod, family, hdbscanCluster, search, minLift, onlyTargetRules, page },
    ],
    queryFn: () =>
      api.getRules({
        clustering_method: clusteringMethod,
        family: family !== "" ? Number(family) : undefined,
        hdbscan_cluster: hdbscanCluster !== "" ? Number(hdbscanCluster) : undefined,
        search: search || undefined,
        min_lift: minLift,
        only_target_rules: onlyTargetRules || undefined,
        page,
        page_size: 20,
      }),
  });

  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 20));
  const selectedHdb = query.data?.selected_hdbscan;

  const handleMethodChange = (next: ClusteringMethod) => {
    setClusteringMethod(next);
    if (next === "ward") setHdbscanCluster("");
    if (next === "hdbscan") setFamily("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-slate-900 via-indigo-950 to-teal-950 p-6 sm:p-7 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-400/10 px-3 py-1 text-xs font-semibold text-indigo-200">
              <BookOpen className="h-3.5 w-3.5" />
              Ward &amp; HDBSCAN Association Rule Explorer
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Interpretable{" "}
              <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-indigo-300 bg-clip-text text-transparent">
                Chemical Feature → Kinase Rules
              </span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Explore mined chemical rules across both{" "}
              <strong className="text-white">Ward macro-families (24 mined)</strong> and{" "}
              <strong className="text-white">
                HDBSCAN density micro-clusters ({query.data?.total_hdbscan_mapped ?? 800}+ mapped)
              </strong>
              . Default filter shows strong kinase rules (<strong className="text-white">lift ≥ 3.0</strong>).
            </p>
          </div>

          {/* Clustering Method Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: "Both (Ward + HDBSCAN)", icon: Sparkles },
              { id: "ward", label: "Ward Families (24)", icon: Layers },
              { id: "hdbscan", label: "HDBSCAN Clusters", icon: GitBranch },
            ].map((m) => {
              const Icon = m.icon;
              const active = clusteringMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleMethodChange(m.id as ClusteringMethod)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                    active
                      ? "bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-md shadow-cyan-500/30"
                      : "border border-white/15 bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search kinase, functional group, Ward #, or HDBSCAN #..."
              className="pl-8"
            />
          </div>

          {(clusteringMethod === "all" || clusteringMethod === "ward") && (
            <select
              value={family}
              onChange={(e) => {
                setFamily(e.target.value);
                setHdbscanCluster("");
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All 24 Ward Families</option>
              {(query.data?.mined_families ?? []).map((f) => (
                <option key={f} value={f}>
                  Ward Family #{f}
                </option>
              ))}
            </select>
          )}

          {(clusteringMethod === "all" || clusteringMethod === "hdbscan") && (
            <select
              value={hdbscanCluster}
              onChange={(e) => {
                setHdbscanCluster(e.target.value);
                setFamily("");
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">All HDBSCAN Clusters</option>
              {(query.data?.hdbscan_clusters ?? []).map((hc) => (
                <option key={hc.hdbscan_cluster} value={hc.hdbscan_cluster}>
                  HDBSCAN #{hc.hdbscan_cluster} → Ward #{hc.ward_family} ({hc.n_molecules} mols
                  {hc.n_leads > 0 ? ` • ${hc.n_leads} leads` : ""})
                </option>
              ))}
            </select>
          )}

          <select
            value={minLift}
            onChange={(e) => {
              setMinLift(Number(e.target.value));
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value={1}>Any Lift (≥ 1×)</option>
            <option value={2}>Moderate Lift (≥ 2×)</option>
            <option value={3}>Strong Lift (≥ 3×)</option>
            <option value={5}>Very Strong Lift (≥ 5×)</option>
          </select>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyTargetRules}
              onChange={(e) => {
                setOnlyTargetRules(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-teal-600"
            />
            Kinase target rules only
          </label>

          <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">
            <strong className="text-slate-900 dark:text-white">{total.toLocaleString()}</strong> rules
          </span>
        </CardContent>
      </Card>

      {/* Active HDBSCAN Cluster Context Banner */}
      {selectedHdb && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-300/70 bg-violet-50/70 px-4 py-3 text-xs text-violet-950 dark:border-violet-500/35 dark:bg-violet-950/35 dark:text-violet-200">
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <span>
              Viewing rules for <strong>HDBSCAN Cluster #{selectedHdb.hdbscan_cluster}</strong> (
              {selectedHdb.n_molecules} molecules, {Math.round(selectedHdb.ward_overlap_share * 100)}%
              overlap with <strong>Ward Family #{selectedHdb.ward_family}</strong>
              {selectedHdb.n_leads > 0 ? ` • ${selectedHdb.n_leads} repurposing leads` : ""}).
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={() => {
              setHdbscanCluster("");
              setPage(1);
            }}
          >
            Clear HDBSCAN filter
          </Button>
        </div>
      )}

      {query.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {query.data?.items.map((rule) => (
            <Card
              key={rule.id}
              className="overflow-hidden transition-all hover:border-indigo-400/70"
            >
              <CardContent className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="default">
                      <Layers className="h-3 w-3" />
                      Ward #{rule.family}
                    </Badge>
                    {(rule.hdbscan_clusters ?? []).slice(0, 3).map((hc) => (
                      <button
                        key={hc}
                        type="button"
                        onClick={() => {
                          setHdbscanCluster(String(hc));
                          setFamily("");
                          setPage(1);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-violet-300/80 bg-violet-500/10 px-2 py-0.5 text-[11px] font-semibold text-violet-800 hover:bg-violet-500/20 dark:border-violet-500/40 dark:text-violet-300"
                      >
                        <GitBranch className="h-2.5 w-2.5" />
                        HDBSCAN #{hc}
                      </button>
                    ))}
                    {rule.target_name && (
                      <Badge
                        variant="outline"
                        className="border-indigo-300 text-indigo-800 dark:border-indigo-500/40 dark:text-indigo-300"
                      >
                        {rule.target_name}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="h-3 w-3" />
                      Lift {rule.lift.toFixed(2)}×
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Confidence: <strong>{Math.round(rule.confidence * 100)}%</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Molecules: <strong>{rule.n_molecules}</strong>
                    </span>
                  </div>
                </div>

                <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                  {rule.rule_plain_english}
                </p>

                <p className="rounded-lg bg-slate-100/90 px-3 py-1.5 font-mono text-[11px] text-slate-600 dark:bg-slate-950/70 dark:text-slate-400">
                  {rule.rule_raw}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" /> Previous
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
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default function RuleExplorerPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <RuleExplorerContent />
    </Suspense>
  );
}
