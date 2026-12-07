"use client";

import { CheckCircle2, Dna, FlaskConical, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Active Hypotheses",
      value: stats.total_hypotheses.toLocaleString(),
      sub: `${stats.rule_lead_hypotheses} rule leads • ${stats.bioactivity_hypotheses} bioactivity`,
      icon: Sparkles,
      bar: "from-teal-500 to-cyan-500",
      iconBox:
        "bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-md shadow-teal-500/25",
    },
    {
      label: "Kinase Targets & Rules",
      value: stats.total_targets.toLocaleString(),
      sub: `${stats.total_association_rules.toLocaleString()} mined association rules`,
      icon: Dna,
      bar: "from-indigo-500 to-violet-500",
      iconBox:
        "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25",
    },
    {
      label: "Molecules Indexed",
      value: stats.total_molecules.toLocaleString(),
      sub: `${stats.small_molecules_with_smiles} with SMILES • ${stats.biologics_or_no_smiles} biologics/no SMILES`,
      icon: FlaskConical,
      bar: "from-sky-500 to-blue-600",
      iconBox:
        "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25",
    },
    {
      label: "Lab Reviews Logged",
      value: stats.reviewed_count.toLocaleString(),
      sub: `${stats.validated_count} validated • ${stats.needs_experiment_count} experiment • ${stats.rejected_count} rejected`,
      icon: CheckCircle2,
      bar: "from-emerald-500 to-teal-500",
      iconBox:
        "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card
            key={c.label}
            className="group relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-teal-500/10"
          >
            <div className={`h-1 w-full bg-gradient-to-r ${c.bar}`} />
            <CardContent className="p-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {c.label}
                </p>
                <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {c.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {c.sub}
                </p>
              </div>
              <div
                className={`rounded-xl p-2.5 shrink-0 transition-transform duration-200 group-hover:scale-105 ${c.iconBox}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
