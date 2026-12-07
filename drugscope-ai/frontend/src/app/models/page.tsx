"use client";

import { useQuery } from "@tanstack/react-query";
import { BarChart3, CheckCircle2, Scale, ShieldAlert, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function ModelBenchmarksPage() {
  const query = useQuery({
    queryKey: ["model-benchmarks"],
    queryFn: api.getModelBenchmarks,
  });

  if (query.isLoading || !query.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 rounded-3xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-amber-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 sm:p-7 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">
            <Scale className="h-3.5 w-3.5" />
            Model Transparency &amp; Scientific Limits
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Model Comparison &amp;{" "}
            <span className="bg-gradient-to-r from-amber-300 via-teal-300 to-cyan-300 bg-clip-text text-transparent">
              Validation Benchmarks
            </span>
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Before trusting computational leads, inspect exact held-out ROC-AUC / PR-AUC metrics
            comparing per-family rules, global rules, and Random Forest baselines. Leads are
            prioritized hypotheses for wet-lab testing — not proof.
          </p>
        </div>
      </section>

      {/* Key Trade-off Highlights */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Per-Family Rule ROC-AUC",
            value: "0.617",
            sub: "vs 0.706 global rules (potency split)",
            bar: "from-amber-500 to-orange-500",
          },
          {
            label: "Kinases with Lift ≥ 3 Rules",
            value: "43",
            sub: "vs only 4 kinases in global model",
            bar: "from-teal-500 to-cyan-500",
          },
          {
            label: "Tier A Leads (Measured)",
            value: String(data.tier_a_leads),
            sub: "Already measured & potent on target",
            bar: "from-emerald-500 to-teal-500",
          },
          {
            label: "Tier B Leads (New Tests)",
            value: String(data.tier_b_leads),
            sub: "Never measured — wet-lab candidates",
            bar: "from-indigo-500 to-violet-500",
          },
        ].map((kpi) => (
          <Card key={kpi.label} className="overflow-hidden">
            <div className={`h-1 w-full bg-gradient-to-r ${kpi.bar}`} />
            <CardContent className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {kpi.label}
              </p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Visual ROC-AUC & PR-AUC Bars */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              Potency Prediction Benchmarks (ROC-AUC &amp; PR-AUC)
            </CardTitle>
            <CardDescription>
              Direct comparison from side_check_scores.csv on identical train/test splits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.side_check_scores.map((row) => {
              const isRule = row.model.toLowerCase().includes("rule score");
              return (
                <div key={row.model} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{row.model}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={isRule ? "default" : "secondary"}>
                        ROC-AUC {row.roc_auc.toFixed(3)}
                      </Badge>
                      <Badge variant="outline">PR-AUC {row.pr_auc.toFixed(3)}</Badge>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${
                          isRule
                            ? "from-teal-500 to-cyan-400"
                            : "from-indigo-500 to-violet-500"
                        }`}
                        style={{ width: `${Math.round(row.roc_auc * 100)}%` }}
                      />
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800/70">
                      <div
                        className="h-full rounded-full bg-amber-400/90"
                        style={{ width: `${Math.round(row.pr_auc * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center gap-4 pt-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-500" /> Rule Score ROC-AUC
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Random Forest ROC-AUC
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> PR-AUC
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Global vs Per-Family Comparison Table */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-500" />
              Global Rules vs. Per-Family Rules (24 Families)
            </CardTitle>
            <CardDescription>
              Exact trade-off from comparison_with_first_model.csv.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="pb-2 pr-3">Measure</th>
                    <th className="pb-2 pr-3">Global Rules</th>
                    <th className="pb-2">Per-Family Rules</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {data.comparison.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                        {row.measure}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">
                        {row.global_model}
                      </td>
                      <td className="py-2.5 font-bold text-teal-700 dark:text-teal-300">
                        {row.per_family_model}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Scientific Takeaway for Medicinal Chemists */}
      <Card className="border-amber-300/70 dark:border-amber-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            How Medicinal Chemists Should Interpret These Results
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {data.scientific_interpretation.map((line, i) => (
            <div key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400 mt-0.5" />
              <p className="leading-relaxed">{line}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
