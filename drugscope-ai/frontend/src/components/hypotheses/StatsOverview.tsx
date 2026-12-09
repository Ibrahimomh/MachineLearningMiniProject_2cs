"use client";

import { BarChart3, CheckCircle2, Dna, FlaskConical } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { PlatformStatsResponse } from "@/lib/types";

export function StatsOverview({
  stats,
  isLoading,
}: {
  stats?: PlatformStatsResponse;
  isLoading: boolean;
}) {
  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Hypotheses",
      value: stats.total_hypotheses.toLocaleString(),
      sub: `${stats.rule_lead_hypotheses} pattern-based · ${stats.bioactivity_hypotheses} measured activity`,
      icon: BarChart3,
      bar: "bg-brand-700 dark:bg-brand-400",
      iconBox: "bg-brand-700 text-white dark:bg-brand-500/20 dark:text-brand-200",
    },
    {
      label: "Kinase targets",
      value: stats.total_targets.toLocaleString(),
      sub: `${stats.total_association_rules.toLocaleString()} chemical patterns`,
      icon: Dna,
      bar: "bg-aqua-600 dark:bg-aqua-400",
      iconBox: "bg-aqua-600 text-white dark:bg-aqua-500/20 dark:text-aqua-200",
    },
    {
      label: "Molecules",
      value: stats.total_molecules.toLocaleString(),
      sub: `${stats.small_molecules_with_smiles} with structure · ${stats.biologics_or_no_smiles} without`,
      icon: FlaskConical,
      bar: "bg-brand-500 dark:bg-brand-300",
      iconBox: "bg-brand-600 text-white dark:bg-brand-500/20 dark:text-brand-200",
    },
    {
      label: "Lab reviews",
      value: stats.reviewed_count.toLocaleString(),
      sub: `${stats.validated_count} plausible · ${stats.needs_experiment_count} to test · ${stats.rejected_count} rejected`,
      icon: CheckCircle2,
      bar: "bg-warm-500 dark:bg-warm-400",
      iconBox: "bg-warm-600 text-white dark:bg-warm-500/20 dark:text-warm-300",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.label} className="overflow-hidden transition-shadow hover:shadow-md">
            <div className={`h-1 w-full ${c.bar}`} />
            <div className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {c.label}
                </p>
                <p className="num mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {c.value}
                </p>
                <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400" title={c.sub}>
                  {c.sub}
                </p>
              </div>
              <div className={`shrink-0 rounded-xl p-2.5 ${c.iconBox}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
