"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { MoleculeStage } from "@/components/chemistry/MoleculeStage";
import { cn } from "@/lib/utils";

const LEAD_COUNT = 8;
const CANDIDATE_POOL = 60;

function displayName(name: string) {
  return name.startsWith("ID_") ? "Unnamed compound" : name;
}

const KINASE_PREFIXES = [
  "Receptor-type tyrosine-protein kinase ",
  "Receptor tyrosine-protein kinase ",
  "Non-receptor tyrosine-protein kinase ",
  "Serine/threonine-protein kinase ",
  "Dual specificity protein kinase ",
  "Mitogen-activated protein kinase ",
  "Proto-oncogene tyrosine-protein kinase receptor ",
  "Proto-oncogene serine/threonine-protein kinase ",
  "Proto-oncogene tyrosine-protein kinase ",
  "Tyrosine-protein kinase receptor ",
  "Tyrosine-protein kinase ",
  "Receptor protein-tyrosine kinase ",
  "Cyclin-dependent kinase ",
  "Receptor ",
];

/** "Non-receptor tyrosine-protein kinase TYK2" reads better as "TYK2". */
function shortKinase(name: string) {
  let out = name;
  let changed = true;
  while (changed) {
    changed = false;
    for (const prefix of KINASE_PREFIXES) {
      if (out.startsWith(prefix)) {
        const rest = out.slice(prefix.length).trim();
        if (rest) {
          out = rest;
          changed = true;
          break;
        }
      }
    }
  }
  return out;
}

/** Kept for reference: the minimal 3D stage home page (Round 11). Not routed. */
export default function StageLandingSpare() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const leadsQuery = useQuery({
    queryKey: ["top-leads"],
    queryFn: () =>
      api.getHypotheses({
        source: "association_rule_lead",
        sort_by: "confidence_score",
        page: 1,
        page_size: CANDIDATE_POOL,
      }),
    staleTime: 5 * 60_000,
  });

  /** The best lead per kinase, so the row is not eight chips for one target. */
  const leads = useMemo(() => {
    const items = leadsQuery.data?.items ?? [];
    const seen = new Set<string>();
    const picked: typeof items = [];
    for (const item of items) {
      const key = item.target_chembl_id ?? item.target_name;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(item);
      if (picked.length === LEAD_COUNT) break;
    }
    return picked;
  }, [leadsQuery.data]);

  useEffect(() => {
    if (!selectedId && leads.length > 0) setSelectedId(leads[0].id);
  }, [leads, selectedId]);

  const detailQuery = useQuery({
    queryKey: ["hypothesis", selectedId],
    queryFn: () => api.getHypothesisDetail(selectedId as string),
    enabled: Boolean(selectedId),
    staleTime: 5 * 60_000,
  });

  const detail = detailQuery.data;
  const reference = detail?.explainability.comparator_drugs[0] ?? null;
  const alike =
    detail?.tanimoto_similarity !== null && detail?.tanimoto_similarity !== undefined
      ? Math.round(detail.tanimoto_similarity * 100)
      : null;

  return (
    <div className="space-y-10">
      <section className="pt-2">
        <h1 className="max-w-3xl text-[2.25rem] font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-[3rem] dark:text-white">
          Old molecules, new kinases.
        </h1>
        <p className="mt-3 max-w-xl text-base text-slate-600 dark:text-slate-300">
          Each candidate sits beside the approved drug it resembles.
        </p>
      </section>

      <section
        key={selectedId ?? "empty"}
        className="fade-swap overflow-hidden rounded-3xl border border-slate-200 bg-[#F5F8FB] dark:border-slate-800 dark:bg-[#0B1220]"
      >
        <div className="grid items-center gap-2 px-4 py-6 sm:px-8 lg:grid-cols-[1fr_auto_1fr]">
          <figure className="order-1">
            <MoleculeStage
              moleculeChemblId={detail?.molecule_chembl_id ?? ""}
              className="h-[300px] w-full sm:h-[360px]"
            />
            <figcaption className="mt-2 text-center">
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                {detail ? displayName(detail.molecule_name) : "—"}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Candidate</span>
            </figcaption>
          </figure>

          <div className="order-3 flex items-center justify-center lg:order-2">
            <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 border-aqua-500/40 text-center dark:border-aqua-400/40">
              <span className="num text-2xl font-semibold text-slate-900 dark:text-white">
                {alike !== null ? `${alike}%` : "—"}
              </span>
              <span className="mt-0.5 text-[0.6875rem] leading-tight text-slate-500 dark:text-slate-400">
                alike
              </span>
            </div>
          </div>

          <figure className="order-2 lg:order-3">
            <MoleculeStage
              moleculeChemblId={reference?.molecule_chembl_id ?? ""}
              className="h-[300px] w-full sm:h-[360px]"
            />
            <figcaption className="mt-2 text-center">
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                {reference?.name ?? "—"}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Approved drug
              </span>
            </figcaption>
          </figure>
        </div>

        <div className="border-t border-slate-200/70 px-4 py-4 text-center sm:px-8 dark:border-slate-800/70">
          <p className="text-lg font-medium text-slate-900 dark:text-white">
            {detail ? detail.target_name : " "}
          </p>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {detail ? detail.disease : " "}
          </p>
          {detail && (
            <Link
              href={`/hypotheses/${detail.id}`}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-800 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-700 dark:bg-brand-300 dark:text-slate-900 dark:hover:bg-brand-200"
            >
              Open lead <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </section>

      <section className="scroll-area -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {leads.map((lead) => {
          const active = lead.id === selectedId;
          return (
            <button
              key={lead.id}
              type="button"
              onClick={() => setSelectedId(lead.id)}
              aria-pressed={active}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm transition-colors",
                active
                  ? "border-brand-800 bg-brand-800 text-white dark:border-brand-300 dark:bg-brand-300 dark:text-slate-900"
                  : "border-slate-200 text-slate-600 hover:border-brand-600/40 hover:text-brand-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-brand-400/40 dark:hover:text-brand-200",
              )}
            >
              <span className="block max-w-[14rem] truncate">{shortKinase(lead.target_name)}</span>
            </button>
          );
        })}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <p>Every lead is a hypothesis to test in the lab, not evidence of activity.</p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          All 59 leads <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
