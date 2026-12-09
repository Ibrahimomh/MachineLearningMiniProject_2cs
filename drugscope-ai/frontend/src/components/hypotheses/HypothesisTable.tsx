"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TierBadge } from "@/components/hypotheses/HypothesisCard";
import type { HypothesisSummary } from "@/lib/types";
import { formatConfidencePercent } from "@/lib/utils";

/** The same hypotheses as the cards, read as one dense table. */
export function HypothesisTable({ items }: { items: HypothesisSummary[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="scroll-area max-h-[72vh] overflow-auto">
        <table className="data-table min-w-[640px]">
          <thead>
            <tr>
              <th scope="col">Candidate</th>
              <th scope="col">Kinase</th>
              <th scope="col">Disease</th>
              <th scope="col">Evidence</th>
              <th scope="col" className="text-right">
                Priority
              </th>
              <th scope="col" className="text-right">
                Potency
              </th>
              <th scope="col" className="sr-only">
                Open
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((h) => {
              const score = Math.max(0, Math.min(1, h.confidence_score ?? 0));
              return (
                <tr key={h.id}>
                  <td>
                    <span className="block font-medium text-slate-900 dark:text-slate-100">
                      {h.molecule_name.startsWith("ID_") ? "Unnamed compound" : h.molecule_name}
                    </span>
                    <span className="num block text-[0.6875rem] text-slate-500 dark:text-slate-400">
                      {h.molecule_chembl_id}
                    </span>
                  </td>
                  <td className="max-w-[13rem]">
                    <span className="block truncate text-slate-700 dark:text-slate-200">
                      {h.target_name}
                    </span>
                  </td>
                  <td className="max-w-[11rem]">
                    <span className="block truncate text-slate-700 dark:text-slate-200">
                      {h.disease}
                    </span>
                  </td>
                  <td>
                    <TierBadge
                      tier={h.tier}
                      source={h.source}
                      label={h.tier === "Tier A" ? "Measured" : "Untested"}
                    />
                  </td>
                  <td className="text-right">
                    <span className="num block font-semibold text-slate-900 dark:text-white">
                      {formatConfidencePercent(h.confidence_score)}
                    </span>
                    <span className="meter mt-1 block" aria-hidden="true">
                      <span style={{ width: `${score * 100}%` }} />
                    </span>
                  </td>
                  <td className="num text-right text-slate-700 dark:text-slate-200">
                    {h.best_pchembl !== null ? h.best_pchembl.toFixed(2) : "—"}
                  </td>
                  <td className="text-right">
                    <Link
                      href={`/hypotheses/${h.id}`}
                      aria-label={`Open ${h.molecule_name} for ${h.disease}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-900/30"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
