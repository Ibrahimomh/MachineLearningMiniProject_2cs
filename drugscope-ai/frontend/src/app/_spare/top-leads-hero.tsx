"use client";

/**
 * Kept for reference: the "top leads in 3D" home page (Round 10), with the
 * side-by-side viewers and the lead list. Not routed.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { SideBySide3DLeadMap } from "@/components/chemistry/SideBySide3DLeadMap";
import { PageHeader, Stat } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { cn } from "@/lib/utils";

const LEAD_COUNT = 8;
const CANDIDATE_POOL = 60;

function tierLabel(tier: string) {
  return tier === "Tier A" ? "Measured" : "Untested";
}

function displayName(name: string) {
  return name.startsWith("ID_") ? "Unnamed compound" : name;
}

export default function TopLeadsHeroSpare() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const leadsQuery = useQuery({
    queryKey: ["top-leads"],
    queryFn: () =>
      api.getHypotheses({
        source: "association_rule_lead",
        sort_by: "confidence_score",
        page: 1,
        page_size: CANDIDATE_POOL,
      }),
    staleTime: 5 * 60_000,
  });
  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: api.getStats });

  const leads = useMemo(() => {
    const items = leadsQuery.data?.items ?? [];
    const seen = new Set<string>();
    const picked: typeof items = [];
    for (const item of items) {
      const key = item.target_chembl_id ?? item.target_name;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(item);
      if (picked.length === LEAD_COUNT) break;
    }
    return picked;
  }, [leadsQuery.data]);

  useEffect(() => {
    if (!selectedId && leads.length > 0) setSelectedId(leads[0].id);
  }, [leads, selectedId]);

  const detailQuery = useQuery({
    queryKey: ["hypothesis", selectedId],
    queryFn: () => api.getHypothesisDetail(selectedId as string),
    enabled: Boolean(selectedId),
    staleTime: 5 * 60_000,
  });

  const detail = detailQuery.data;
  const reference = detail?.explainability.comparator_drugs[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Top leads"
        title="The strongest leads, next to the drug they resemble"
        description="Each lead is a compound proposed for a kinase it has not been used against."
        actions={
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            Browse all leads <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Leads to test" value={statsQuery.data?.rule_lead_hypotheses ?? "—"} accent />
        <Stat label="Hypotheses in all" value={statsQuery.data?.total_hypotheses ?? "—"} />
        <Stat label="Kinases covered" value={statsQuery.data?.total_targets ?? "—"} />
        <Stat
          label="Chemical patterns"
          value={statsQuery.data?.total_association_rules?.toLocaleString() ?? "—"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {leadsQuery.isError && (
            <ErrorState
              title="Could not load the leads"
              error={leadsQuery.error}
              onRetry={() => void leadsQuery.refetch()}
            />
          )}
          {(leadsQuery.isLoading || detailQuery.isLoading) && (
            <div className="flex h-[460px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building the 3D shapes…
            </div>
          )}
          {detail && !detailQuery.isLoading && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold leading-snug text-slate-900 dark:text-white">
                    {displayName(detail.molecule_name)}{" "}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      for {detail.disease}
                    </span>
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                    Proposed on {detail.target_name}
                  </p>
                </div>
                <Link
                  href={`/hypotheses/${detail.id}`}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
                >
                  Open the full lead <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {reference ? (
                <SideBySide3DLeadMap
                  candidateId={detail.molecule_chembl_id}
                  candidateName={detail.molecule_name}
                  candidateHasSmiles={detail.molecule.has_smiles}
                  candidateType={detail.molecule.molecule_type}
                  referenceId={reference.molecule_chembl_id}
                  referenceName={reference.name}
                  tanimotoSimilarity={detail.tanimoto_similarity}
                  targetName={detail.target_name}
                />
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  This lead has no approved drug to compare with.
                </p>
              )}

              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                A lead is a hypothesis to test in the lab, not evidence of activity.
              </p>
            </div>
          )}
        </section>

        <aside className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className="field-label">Best leads</p>
          </div>
          <div className="scroll-area max-h-[620px] overflow-y-auto p-1.5">
            {leadsQuery.isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="m-1.5 h-16 w-[calc(100%-0.75rem)]" />
              ))}
            {leads.map((lead) => {
              const active = lead.id === selectedId;
              return (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => setSelectedId(lead.id)}
                  aria-pressed={active}
                  className={cn(
                    "mb-0.5 block w-full rounded-lg px-3 py-2.5 text-left transition-colors",
                    active
                      ? "bg-brand-50 dark:bg-brand-900/30"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60",
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {displayName(lead.molecule_name)}
                    </span>
                    <Badge variant={lead.tier === "Tier A" ? "default" : "outline"}>
                      {tierLabel(lead.tier)}
                    </Badge>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-600 dark:text-slate-300">
                    {lead.target_name}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
