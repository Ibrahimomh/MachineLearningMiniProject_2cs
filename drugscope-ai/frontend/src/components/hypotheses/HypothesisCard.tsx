"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Molecule2DCanvas } from "@/components/chemistry/Molecule2DCanvas";
import type { HypothesisSummary } from "@/lib/types";
import {
  cn,
  formatClinicalPhase,
  formatConfidencePercent,
  getReviewStatusMeta,
  getTierBadgeStyle,
  getTierLabel,
} from "@/lib/utils";

export function TierBadge({
  tier,
  source,
  label,
  className,
}: {
  tier: string;
  source?: HypothesisSummary["source"];
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold",
        getTierBadgeStyle(tier as HypothesisSummary["tier"]),
        className
      )}
    >
      {label ?? getTierLabel(tier as HypothesisSummary["tier"], source)}
    </span>
  );
}

export function HypothesisChain({
  molecule,
  target,
  disease,
}: {
  molecule: string;
  target: string;
  disease: string;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[15px] font-semibold text-slate-900 dark:text-white">
      <span>{molecule}</span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="acts on" />
      <span className="text-aqua-700 dark:text-aqua-300">{target}</span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="proposed for" />
      <span className="text-rose-700 dark:text-rose-300">{disease}</span>
    </p>
  );
}

/** One number on a card: its label, the value and a small bar for scale. */
function Metric({
  label,
  value,
  note,
  meter,
  tone = "brand",
}: {
  label: string;
  value: string;
  note?: string;
  meter: number;
  tone?: "brand" | "green" | "teal";
}) {
  return (
    <div className="min-w-[6.5rem] space-y-1">
      <dt className="text-[0.6875rem] text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="space-y-1">
        <span className="block text-sm font-semibold leading-none text-slate-900 dark:text-white">
          {value}
          {note && (
            <span className="ml-1 text-[0.6875rem] font-normal text-slate-500 dark:text-slate-400">
              {note}
            </span>
          )}
        </span>
        <span
          className={cn(
            "meter w-[5.5rem]",
            tone === "green" && "meter-green",
            tone === "teal" && "meter-teal"
          )}
          aria-hidden="true"
        >
          <span style={{ width: `${Math.max(0, Math.min(1, meter)) * 100}%` }} />
        </span>
      </dd>
    </div>
  );
}

export function HypothesisCard({ hypothesis: h }: { hypothesis: HypothesisSummary }) {
  const reviewMeta = getReviewStatusMeta(h.review_status);
  const scorePct = Math.round(h.confidence_score * 100);
  const href = `/hypotheses/${encodeURIComponent(h.id)}`;

  return (
    <article className="card-interactive group relative rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:gap-5">
        <div className="flex shrink-0 flex-col items-center">
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-1 dark:border-slate-800 dark:bg-slate-950/40">
            <Molecule2DCanvas
              smiles={h.molecule_smiles}
              moleculeType={h.molecule_type}
              width={168}
              height={124}
            />
          </div>
          <span className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {h.molecule_chembl_id}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <TierBadge tier={h.tier} source={h.source} />
                <Badge variant="secondary">{formatClinicalPhase(h.molecule_max_phase)}</Badge>
              </div>
              <span
                className={cn(
                  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
                  reviewMeta.className
                )}
              >
                {reviewMeta.label}
                {h.review_count > 0 ? ` (${h.review_count})` : ""}
              </span>
            </div>

            <h3>
              <Link href={href} className="after:absolute after:inset-0 focus:outline-none">
                <HypothesisChain
                  molecule={h.molecule_name}
                  target={h.target_name}
                  disease={h.disease}
                />
              </Link>
            </h3>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <dl className="num grid flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:items-end">
              <Metric
                label="Priority score"
                value={formatConfidencePercent(h.confidence_score)}
                meter={scorePct / 100}
              />
              {h.best_pchembl !== null && (
                <Metric
                  label="Potency"
                  value={h.best_pchembl.toFixed(2)}
                  note={h.assay_count > 0 ? `${h.assay_count} assays` : undefined}
                  meter={Math.min(Math.max((h.best_pchembl - 5) / 6, 0), 1)}
                  tone="teal"
                />
              )}
              {h.rule_lift !== null && (
                <Metric
                  label="Enrichment"
                  value={`${h.rule_lift.toFixed(2)}×`}
                  note="vs chance"
                  meter={Math.min(h.rule_lift / 15, 1)}
                  tone="green"
                />
              )}
              {h.tanimoto_similarity !== null && (
                <Metric
                  label="Structural similarity"
                  value={h.tanimoto_similarity.toFixed(2)}
                  note="0 to 1"
                  meter={h.tanimoto_similarity}
                />
              )}
            </dl>

            <span
              aria-hidden="true"
              className="inline-flex items-center gap-0.5 text-sm font-medium text-brand-700 transition-transform group-hover:translate-x-0.5 group-hover:underline dark:text-brand-400"
            >
              Open
              <ChevronRight className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
