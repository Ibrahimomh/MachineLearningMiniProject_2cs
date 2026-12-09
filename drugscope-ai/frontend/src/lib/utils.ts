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
  return source === "association_rule_lead" ? "Pattern-based lead" : "Measured ChEMBL activity";
}

/** Short tier label. Rule-lead tiers mean measured / untested; bioactivity tiers mean strength of evidence. */
export function getTierLabel(
  tier: EvidenceTier,
  source?: HypothesisSource
): string {
  if (source === "association_rule_lead") {
    if (tier === "Tier A") return "Measured (Tier A)";
    if (tier === "Tier B") return "Untested (Tier B)";
  }
  if (tier === "Tier A") return "Strong evidence (Tier A)";
  if (tier === "Tier B") return "Moderate evidence (Tier B)";
  if (tier === "Tier C") return "Weaker evidence (Tier C)";
  return tier;
}

export function getTierBadgeStyle(tier: EvidenceTier): string {
  switch (tier) {
    case "Tier A":
      return "bg-brand-50 text-brand-800 border-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:border-brand-500/30";
    case "Tier B":
      return "bg-warm-50 text-warm-600 border-warm-200 dark:bg-warm-400/10 dark:text-warm-300 dark:border-warm-400/30";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

export function getTierDescription(
  tier: EvidenceTier,
  source?: HypothesisSource
): string {
  if (source && source !== "association_rule_lead") return getTierLabel(tier, source);
  if (tier === "Tier A") return `${getTierLabel(tier, source)}: potency already measured on this kinase`;
  if (tier === "Tier B") return `${getTierLabel(tier, source)}: never measured, needs a first lab test`;
  return getTierLabel(tier, source);
}

export function getReviewStatusMeta(status: ReviewStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "validate":
      return {
        label: "Marked plausible",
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
        label: "Needs experiment",
        className:
          "bg-amber-500/15 text-amber-800 border-amber-300/80 dark:text-amber-300 dark:border-amber-500/40",
      };
    default:
      return {
        label: "Awaiting review",
        className:
          "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
      };
  }
}
