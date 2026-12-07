"use client";

import Link from "next/link";
import { ArrowRight, Beaker, ChevronRight, Dna, HeartPulse, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Molecule2DCanvas } from "@/components/chemistry/Molecule2DCanvas";
import type { HypothesisSummary } from "@/lib/types";
import {
  formatClinicalPhase,
  formatConfidencePercent,
  getReviewStatusMeta,
  getSourceLabel,
  getTierBadgeStyle,
} from "@/lib/utils";

export function HypothesisCard({ hypothesis: h }: { hypothesis: HypothesisSummary }) {
  const reviewMeta = getReviewStatusMeta(h.review_status);
  const scorePct = Math.round(h.confidence_score * 100);
  const accentBar =
    h.tier === "Tier A"
      ? "from-teal-500 via-cyan-500 to-emerald-500"
      : h.tier === "Tier B"
        ? "from-sky-500 via-indigo-500 to-violet-500"
        : "from-slate-400 to-slate-500";

  return (
    <Card className="group relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400/70 hover:shadow-xl hover:shadow-teal-500/10 dark:hover:border-teal-500/50">
      {/* Left gradient energy rail */}
      <div className={`absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${accentBar}`} />

      <div className="flex flex-col sm:flex-row gap-4 p-4 pl-5">
        {/* 2D Structure Thumbnail */}
        <div className="shrink-0 flex flex-col items-center">
          <Molecule2DCanvas
            smiles={h.molecule_smiles}
            moleculeType={h.molecule_type}
            width={180}
            height={132}
          />
          <span className="mt-1.5 font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {h.molecule_chembl_id}
          </span>
        </div>

        {/* Main Scientific Content */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
          <div>
            {/* Top badges */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getTierBadgeStyle(
                    h.tier
                  )}`}
                >
                  {h.tier}
                </span>
                <Badge variant="outline" className="text-[11px]">
                  <Sparkles className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                  {getSourceLabel(h.source)}
                </Badge>
                <Badge variant="secondary" className="text-[11px]">
                  {formatClinicalPhase(h.molecule_max_phase)}
                </Badge>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${reviewMeta.className}`}
              >
                {reviewMeta.label}
                {h.review_count > 0 ? ` (${h.review_count})` : ""}
              </span>
            </div>

            {/* Biological Chain: Molecule -> Kinase -> Disease */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm font-bold">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200/80 bg-teal-50/90 px-2.5 py-1 text-teal-950 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-200">
                <Beaker className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                {h.molecule_name}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/90 px-2.5 py-1 text-indigo-950 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200">
                <Dna className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                {h.target_name}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200/80 bg-rose-50/90 px-2.5 py-1 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                <HeartPulse className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                {h.disease}
              </span>
            </div>

            {/* Biologist-friendly rationale */}
            <p className="mt-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
              {h.short_rationale}
            </p>
          </div>

          {/* Evidence score bar + metrics + CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span>Evidence</span>
                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${accentBar}`}
                    style={{ width: `${scorePct}%` }}
                  />
                </div>
                <strong className="text-slate-900 dark:text-white">
                  {formatConfidencePercent(h.confidence_score)}
                </strong>
              </div>

              {h.best_pchembl !== null && (
                <span>
                  pChEMBL:{" "}
                  <strong className="text-teal-700 dark:text-teal-300">
                    {h.best_pchembl.toFixed(2)}
                  </strong>
                  {h.assay_count > 0 && ` (${h.assay_count})`}
                </span>
              )}
              {h.rule_lift !== null && (
                <span>
                  Lift:{" "}
                  <strong className="text-indigo-700 dark:text-indigo-300">
                    {h.rule_lift.toFixed(2)}×
                  </strong>
                </span>
              )}
              {h.tanimoto_similarity !== null && (
                <span>
                  Tanimoto:{" "}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {h.tanimoto_similarity.toFixed(2)}
                  </strong>
                </span>
              )}
            </div>

            <Link
              href={`/hypotheses/${encodeURIComponent(h.id)}`}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm shadow-teal-600/20 transition-all hover:from-teal-500 hover:to-cyan-500 group-hover:translate-x-0.5 dark:from-teal-500 dark:to-cyan-500 dark:text-slate-950"
            >
              Inspect &amp; Review
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}
