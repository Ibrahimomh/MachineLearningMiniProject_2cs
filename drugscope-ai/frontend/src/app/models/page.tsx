"use client";

import { useQuery } from "@tanstack/react-query";
import { BarChart3, CheckCircle2, Scale, ShieldAlert } from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, Stat } from "@/components/layout/PageHeader";
import { ErrorState } from "@/components/ui/states";
import { HelpTip } from "@/components/ui/term";

const MODEL_NAMES_PLAIN: Record<string, string> = {
  "Rule score, per-family rules": "Patterns found within each compound group",
  "Rule score, global rules": "Patterns found across all compounds at once",
  "Random Forest on per-family rules": "Reference statistical model, using the group patterns",
  "Random Forest on global rules": "Reference statistical model, using the all-compound patterns",
  "Random Forest on raw chemistry (reference)":
    "Reference statistical model, using the full chemistry (upper bound)",
};

const MEASURES_PLAIN: Record<string, string> = {
  "Rules mined": "Where patterns were searched for",
  "Potency rules": "Patterns linked to high potency",
  "Mean lift of potency rules": "Average enrichment of those patterns",
  "Kinase-target rules (many overlap)": "Patterns linked to a kinase (many overlap)",
  "Different kinases with a rule": "Different kinases with at least one pattern",
  "Different kinases with a strong rule (lift >= 3)":
    "Different kinases with a strong pattern (3× or more)",
  "Potency ROC-AUC, rule score (global rules re-run on the same split)":
    "Ranking accuracy for potency (both re-checked on the same compounds)",
  "Potency ROC-AUC, own split (reference)": "Ranking accuracy for potency, original check (reference)",
};

const VALUES_PLAIN: Record<string, string> = {
  "over all molecules at once": "across all compounds at once",
  "inside each of the 24 good families": "inside each of the 24 consistent compound groups",
  "877 (train only)": "877 (training compounds only)",
};

const INTERPRETATION_PLAIN = [
  "Ranking accuracy on compounds kept aside: 0.617 for group patterns, 0.706 across all compounds, 0.861 for the reference statistical model.",
  "Group patterns give strong, readable patterns for 43 kinases, against 4 when all compounds are pooled.",
  "Everything here is a hypothesis to prioritise lab work, not proof of efficacy.",
];

export default function ModelBenchmarksPage() {
  const query = useQuery({
    queryKey: ["model-benchmarks"],
    queryFn: api.getModelBenchmarks,
  });

  if (query.isError) {
    return (
      <ErrorState
        title="Could not load the model benchmarks"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    );
  }

  if (query.isLoading || !query.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-lg" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Skeleton className="h-72 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      </div>
    );
  }

  const data = query.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reliability"
        description="How well each method ranks potent compounds, checked on compounds kept aside."
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            accent
            label={"Ranking accuracy, group patterns"}
            value="0.617"
            hint={"vs 0.706 for all-compound patterns (0.5 = chance)"}
          />
          <Stat
            label={"Kinases with a strong pattern"}
            value="43"
            hint={"vs 4 when all compounds are pooled"}
          />
          <Stat label={"Measured leads (Tier A)"} value={String(data.tier_a_leads)} hint="Potency already measured" />
          <Stat label={"Untested leads (Tier B)"} value={String(data.tier_b_leads)} hint="Never measured, to test" />
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Visual ROC-AUC & PR-AUC Bars */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-brand-700 dark:text-brand-400" aria-hidden="true" />
              {"How well potent compounds are ranked first"}
            </CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1">{"Ranking accuracy"} <HelpTip term="rocauc" /></span>
              <span className="inline-flex items-center gap-1">{"Hit rate at the top"} <HelpTip term="prauc" /></span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.side_check_scores.map((row) => {
              const isRule = row.model.toLowerCase().includes("rule score");
              return (
                <div key={row.model} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-900 dark:text-white">
                      {MODEL_NAMES_PLAIN[row.model] ?? row.model}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge variant={isRule ? "default" : "secondary"}>
                        {"Ranking accuracy"} {row.roc_auc.toFixed(3)}
                      </Badge>
                      <Badge variant="outline">
                        {"Hit rate at the top"} {row.pr_auc.toFixed(3)}
                      </Badge>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          isRule ? "bg-brand-600 dark:bg-brand-400" : "bg-aqua-500 dark:bg-aqua-400"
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
                <span className="h-2.5 w-2.5 rounded-full bg-brand-600 dark:bg-brand-400" aria-hidden="true" /> {"Pattern-based ranking"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-aqua-500 dark:bg-aqua-400" aria-hidden="true" /> {"Reference statistical model"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" /> {"Hit rate at the top"}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Global vs Per-Family Comparison Table */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-aqua-600 dark:text-aqua-400" aria-hidden="true" />
              {"All compounds pooled vs within each group (24 groups)"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Measure</th>
                    <th scope="col">{"All compounds pooled"}</th>
                    <th scope="col">{"Within each group"}</th>
                  </tr>
                </thead>
                <tbody className="num">
                  {data.comparison.map((row, idx) => (
                    <tr key={idx}>
                      <td className="font-medium text-slate-900 dark:text-slate-100">
                        {MEASURES_PLAIN[row.measure] ?? row.measure}
                      </td>
                      <td>
                        {VALUES_PLAIN[row.global_model] ?? row.global_model}
                      </td>
                      <td className="font-semibold text-slate-900 dark:text-white">
                        {VALUES_PLAIN[row.per_family_model] ?? row.per_family_model}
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
      <Card className="border-amber-200 dark:border-amber-500/25">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            How to read these results
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {INTERPRETATION_PLAIN.map((line, i) => (
            <div key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" aria-hidden="true" />
              <p className="leading-relaxed">{line}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
