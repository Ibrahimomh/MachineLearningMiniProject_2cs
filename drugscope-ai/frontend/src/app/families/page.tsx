"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, ChevronRight, Dna, FlaskConical, HeartPulse } from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, SearchInput } from "@/components/ui/input";
import { PageHeader, Stat } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { TierBadge } from "@/components/hypotheses/HypothesisCard";
import { buttonVariants } from "@/components/ui/button";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { HelpTip } from "@/components/ui/term";
import { Skeleton } from "@/components/ui/skeleton";
import { Molecule2DCanvas } from "@/components/chemistry/Molecule2DCanvas";


export default function ChemicalFamiliesPage() {
  const [search, setSearch] = useState("");
  const [onlyMined, setOnlyMined] = useState(true);
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const groupWord = "Group";

  const listQuery = useQuery({
    queryKey: ["families", { search: debouncedSearch, onlyMined }],
    queryFn: () =>
      api.getFamilies({
        search: debouncedSearch || undefined,
        only_mined: onlyMined || undefined,
      }),
  });

  const activeId = selectedFamilyId ?? listQuery.data?.items[0]?.family_id ?? null;

  const detailQuery = useQuery({
    queryKey: ["family-detail", activeId],
    queryFn: () => api.getFamilyDetail(activeId!),
    enabled: activeId !== null,
  });

  const totalMols = listQuery.data?.total_clustered_molecules ?? 35263;
  const minedCount = listQuery.data?.mined_families_count ?? 24;
  const totalFamilies = listQuery.data?.total_families ?? 30;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Compound groups"
        description={`${totalMols.toLocaleString()} molecules in ${totalFamilies} groups, by structural similarity.`}
      >
        <div className="grid grid-cols-2 gap-3 sm:max-w-2xl">
          <Stat
            accent
            label={"Grouped molecules"}
            value={totalMols.toLocaleString()}
            hint={"Molecules placed in a group of similar compounds"}
          />
          <Stat
            label={"Groups analysed for patterns"}
            value={`${minedCount} / ${totalFamilies}`}
            meter={minedCount / Math.max(totalFamilies, 1)}
            hint={"The other groups are too loose to read patterns from"}
          />
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left: Family Selector */}
        <div className="space-y-3 lg:sticky lg:top-20 lg:col-span-5">
          <div className="panel space-y-3 p-3.5">
            <div>
              <label htmlFor="fam-search" className="field-label inline-flex items-center gap-1">
                {"Search groups"} <HelpTip term="family" align="start" />
              </label>
              <SearchInput
                id="fam-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={"Group number, kinase or drug"}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Checkbox
                checked={onlyMined}
                onChange={(e) => setOnlyMined(e.target.checked)}
                label={`Only the ${minedCount} analysed groups`}
              />
              <span className="num text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
                {listQuery.data?.items.length ?? 0} shown
              </span>
            </div>
          </div>

          {listQuery.isError && (
            <ErrorState
              title={"Could not load the groups"}
              error={listQuery.error}
              onRetry={() => listQuery.refetch()}
            />
          )}

          {listQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-lg" />
              ))}
            </div>
          ) : listQuery.data && listQuery.data.items.length === 0 ? (
            <EmptyState
              title={"No group matches this search"}
              description={"Try a kinase name, a drug name or a group number."}
            />
          ) : (
            <ul
              className="scroll-area max-h-[min(720px,calc(100vh-15rem))] space-y-2 overflow-y-auto pr-1"
              aria-label="Families"
            >
              {listQuery.data?.items.map((fam) => {
                const selected = activeId === fam.family_id;
                return (
                  <li key={fam.family_id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedFamilyId(fam.family_id);
                      if (window.innerWidth < 1024) {
                        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {groupWord} #{fam.family_id}
                        </span>
                        {fam.is_mined_for_rules && (
                          <Badge variant="default" className="text-[10px]">
                            {`Analysed, ${fam.n_rules} patterns`}
                          </Badge>
                        )}
                      </div>
                      <span className="num text-xs font-medium text-slate-600 dark:text-slate-300">
                        {fam.n_molecules.toLocaleString()} mols
                      </span>
                    </div>

                    <p className="mt-1.5 truncate text-xs text-slate-600 dark:text-slate-400">
                      Top kinase: {fam.top_kinase} ({fam.top_kinase_fold.toFixed(1)}× more often than average)
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                      {fam.n_strong_rules_lift3 > 0 && (
                        <span className="rounded-md bg-aqua-500/15 px-1.5 py-0.5 font-semibold text-aqua-700 dark:text-aqua-300">
                          {`${fam.n_strong_rules_lift3} strong patterns (3× or more)`}
                        </span>
                      )}
                      {fam.n_leads > 0 && (
                        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                          {`${fam.n_leads} leads (${fam.n_tier_a_leads} measured, ${fam.n_tier_b_leads} untested)`}
                        </span>
                      )}
                      {fam.example_approved.slice(0, 2).map((drug) => (
                        <span
                          key={drug}
                          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {drug}
                        </span>
                      ))}
                    </div>
                  </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Family Detail Inspector */}
        <div ref={detailRef} className="scroll-mt-20 space-y-4 lg:col-span-7">
          {detailQuery.isError ? (
            <ErrorState
              title={"Could not load this group"}
              error={detailQuery.error}
              onRetry={() => detailQuery.refetch()}
            />
          ) : activeId === null && !listQuery.isLoading ? (
            <EmptyState
              title={"Pick a group"}
              description={"Select a group on the left to see its details."}
            />
          ) : detailQuery.isLoading || !detailQuery.data ? (
            <Skeleton className="h-[520px] rounded-lg" />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        {groupWord} #{detailQuery.data.family_id}
                      </CardTitle>
                      <CardDescription>
                        {detailQuery.data.n_molecules.toLocaleString()} molecules ·{" "}
                        {detailQuery.data.n_scaffolds.toLocaleString()} {"different core structures"} ·{" "}
                        {detailQuery.data.n_approved} approved drugs
                      </CardDescription>
                    </div>
                    <Link
                      href={`/rules?family=${detailQuery.data.family_id}`}
                      className={buttonVariants({ size: "sm" })}
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      {`See its ${detailQuery.data.n_rules} patterns`}
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-center">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <Molecule2DCanvas
                      smiles={detailQuery.data.top_scaffold_smiles}
                      moleculeType="Small molecule"
                      width={230}
                      height={155}
                    />
                    <span className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {"Most common core ring structure"}
                    </span>
                  </div>
                  <div className="sm:col-span-7 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <p className="text-slate-500 dark:text-slate-400">With bioactivity</p>
                        <p className="num text-base font-semibold text-slate-900 dark:text-white">
                          {detailQuery.data.n_with_activity.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <p className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          {"Average similarity inside the group"}
                          <HelpTip term="tanimoto" align="end" />
                        </p>
                        <p className="num text-base font-semibold text-slate-900 dark:text-white">
                          {detailQuery.data.mean_intra_tanimoto.toFixed(3)}
                        </p>
                      </div>
                    </div>

                    {detailQuery.data.example_approved.length > 0 && (
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Approved kinase drugs in this family
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {detailQuery.data.example_approved.map((d) => (
                            <Badge key={d} variant="secondary" className="text-[11px]">
                              {d}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Enriched Kinases & Diseases */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Dna className="h-4 w-4 text-aqua-600 dark:text-aqua-400" aria-hidden="true" />
                      {"Kinases this group is often active on"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailQuery.data.enriched_targets.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{"No kinase stands out for this group."}</p>
                    ) : (
                      detailQuery.data.enriched_targets.slice(0, 6).map((t) => (
                        <div
                          key={t.target_chembl_id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {t.target_name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t.potent_in_cluster} potent / {t.tested_in_cluster} tested
                            </p>
                          </div>
                          <span className="num shrink-0 rounded-md bg-aqua-50 px-2 py-0.5 font-semibold text-aqua-700 dark:bg-aqua-500/10 dark:text-aqua-300">
                            {t.fold_enrichment.toFixed(1)}×
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <HeartPulse className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                      {"Diseases linked to this group"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailQuery.data.enriched_diseases.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        {"No disease stands out for this group."}
                      </p>
                    ) : (
                      detailQuery.data.enriched_diseases.slice(0, 6).map((d) => (
                        <div
                          key={d.efo_term}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <span className="font-semibold capitalize text-slate-900 dark:text-white truncate">
                            {d.efo_term}
                          </span>
                          <span className="num shrink-0 rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                            {d.fold_enrichment.toFixed(1)}× ({d.n_in_cluster})
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Family Repurposing Leads */}
              {detailQuery.data.leads.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FlaskConical className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                      Repurposing leads in {groupWord.toLowerCase()} #{detailQuery.data.family_id} (
                      {detailQuery.data.leads.length})
                    </CardTitle>
                    <CardDescription>
                      {"All are hypotheses for lab testing."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailQuery.data.leads.slice(0, 8).map((lead) => (
                      <Link
                        key={lead.id}
                        href={`/hypotheses/${encodeURIComponent(lead.id)}`}
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs transition-colors hover:border-brand-600/60 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-brand-400/50 dark:hover:bg-slate-800/50"
                      >
                        <TierBadge tier={lead.tier} source="association_rule_lead" />
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {lead.candidate}
                          </span>
                          <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate font-semibold text-aqua-700 dark:text-aqua-300">
                            {lead.target_name}
                          </span>
                          <span className="hidden shrink-0 text-slate-500 sm:inline dark:text-slate-400">
                            (vs {lead.known_reference_drug})
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
