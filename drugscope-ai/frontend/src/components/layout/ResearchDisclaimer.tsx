"use client";

import { AlertTriangle } from "lucide-react";

export function ResearchDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      className={`border-b border-amber-300/60 bg-gradient-to-r from-amber-50 via-orange-50/70 to-amber-50 text-amber-950 dark:border-amber-500/25 dark:from-amber-950/50 dark:via-slate-900 dark:to-amber-950/40 dark:text-amber-200 ${
        compact ? "px-4 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
        </span>
        <p className="leading-snug">
          <span className="font-semibold">Research Use Only — Computational Hypotheses:</span>{" "}
          DrugScope AI presents AI-generated drug-repurposing hypotheses from ChEMBL kinase data and
          association-rule models for laboratory prioritization.{" "}
          <span className="font-semibold underline decoration-amber-500/70 underline-offset-2">
            Not clinical recommendations or medical advice.
          </span>
        </p>
      </div>
    </div>
  );
}
