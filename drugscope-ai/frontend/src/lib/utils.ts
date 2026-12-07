import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { EvidenceTier, HypothesisSource, ReviewStatus } from "./types";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatClinicalPhase(phase: number | null | undefined): string {
  if (phase === null || phase === undefined) return "Preclinical";
  if (phase >= 4) return "Approved (Phase 4)";
  if (phase >= 3) return "Phase 3";
  if (phase >= 2) return "Phase 2";
  if (phase >= 1) return "Phase 1";
  return "Preclinical";
}

export function formatConfidencePercent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function getSourceLabel(source: HypothesisSource): string {
  return source === "association_rule_lead"
    ? "Association-Rule Model"
    : "ChEMBL Bioactivity + Rules";
}

export function getTierBadgeStyle(tier: EvidenceTier): string {
  switch (tier) {
    case "Tier A":
      return "bg-gradient-to-r from-teal-500/15 to-cyan-500/15 text-teal-800 border-teal-300/80 dark:text-teal-300 dark:border-teal-500/40";
    case "Tier B":
      return "bg-gradient-to-r from-sky-500/15 to-indigo-500/15 text-sky-800 border-sky-300/80 dark:text-sky-300 dark:border-sky-500/40";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

export function getReviewStatusMeta(status: ReviewStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "validate":
      return {
        label: "Validated by Lab",
        className:
          "bg-emerald-500/15 text-emerald-800 border-emerald-300/80 dark:text-emerald-300 dark:border-emerald-500/40",
      };
    case "reject":
      return {
        label: "Rejected",
        className:
          "bg-rose-500/15 text-rose-800 border-rose-300/80 dark:text-rose-300 dark:border-rose-500/40",
      };
    case "needs_experiment":
      return {
        label: "Needs Experiment",
        className:
          "bg-amber-500/15 text-amber-800 border-amber-300/80 dark:text-amber-300 dark:border-amber-500/40",
      };
    default:
      return {
        label: "Awaiting Review",
        className:
          "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
      };
  }
}
