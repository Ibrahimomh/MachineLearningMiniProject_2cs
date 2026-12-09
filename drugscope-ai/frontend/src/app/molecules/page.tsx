"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, ChevronRight, X } from "lucide-react";
import { api } from "@/lib/api";
import type { MoleculeSummary } from "@/lib/types";
import { formatClinicalPhase } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Stat } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/pagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, SearchInput, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Molecule2DCanvas } from "@/components/chemistry/Molecule2DCanvas";
import { Molecule3DViewer } from "@/components/chemistry/Molecule3DViewer";
import { PhysicochemicalPanel } from "@/components/chemistry/PhysicochemicalPanel";

export default function MoleculesDirectoryPage() {
  const [search, setSearch] = useState("");
  const [moleculeType, setMoleculeType] = useState("");
  const [onlyApproved, setOnlyApproved] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MoleculeSummary | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const detailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    if (selected) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  const query = useQuery({
    queryKey: ["molecules", { search: debouncedSearch, moleculeType, onlyApproved, page }],
    placeholderData: (prev) => prev,
    queryFn: () =>
      api.getMolecules({
        search: debouncedSearch || undefined,
        molecule_type: moleculeType || undefined,
        only_approved: onlyApproved || undefined,
        page,
        page_size: 20,
      }),
  });

  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: () => api.getStats() });
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Molecules"
        description="Pick one to see its 3D shape and properties."
      >
        <div className="grid grid-cols-2 gap-3 sm:max-w-2xl lg:grid-cols-3">
          <Stat
            accent
            label="Molecules in the catalogue"
            value={(statsQuery.data?.total_molecules ?? 466).toLocaleString()}
            hint="Kinase drugs and clinical compounds"
          />
          <Stat
            label="With a drawable structure"
            value={(statsQuery.data?.small_molecules_with_smiles ?? 404).toLocaleString()}
            hint="Small molecules that can be drawn in 2D and 3D"
          />
          <Stat
            label="Biologics, no structure"
            value={(statsQuery.data?.biologics_or_no_smiles ?? 62).toLocaleString()}
            hint="Antibodies and proteins, shown without a drawing"
          />
        </div>
      </PageHeader>

      <section
        aria-label="Molecule filters"
        className="panel grid grid-cols-1 items-end gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_auto_auto]"
      >
        <div>
          <label htmlFor="m-search" className="field-label">
            Search
          </label>
          <SearchInput
            id="m-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Drug name or ChEMBL ID (e.g. Bosutinib)"
          />
        </div>
        <div>
          <label htmlFor="m-type" className="field-label">
            Molecule type
          </label>
          <Select
            id="m-type"
            value={moleculeType}
            onChange={(e) => {
              setMoleculeType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            <option value="Small molecule">Small molecule</option>
            <option value="Antibody">Antibody</option>
            <option value="Protein">Protein</option>
            <option value="Unknown">Unknown</option>
          </Select>
        </div>
        <Checkbox
          className="h-9"
          checked={onlyApproved}
          onChange={(e) => {
            setOnlyApproved(e.target.checked);
            setPage(1);
          }}
          label="Approved only"
        />
        <p className="num flex h-9 items-center justify-end text-xs text-slate-600 dark:text-slate-400" aria-live="polite">
          <strong className="mr-1 text-base font-semibold text-slate-900 dark:text-white">{total.toLocaleString()}</strong>
          molecules
        </p>
      </section>

      {selected && (
        <div ref={detailRef} className="scroll-mt-20">
        <Card className="border-brand-600/50 dark:border-brand-400/40">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2">
              <Box className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
              {selected.name}{" "}
              <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                ({selected.molecule_chembl_id})
              </span>
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
              <X className="h-4 w-4" aria-hidden="true" /> Close
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Molecule3DViewer
                moleculeChemblId={selected.molecule_chembl_id}
                moleculeName={selected.name}
                hasSmiles={selected.has_smiles}
                moleculeType={selected.molecule_type}
              />
            </div>
            <div className="lg:col-span-6">
              <PhysicochemicalPanel molecule={selected} />
            </div>
          </CardContent>
        </Card>
        </div>
      )}

      {query.isError && (
        <ErrorState title="Could not load molecules" error={query.error} onRetry={() => query.refetch()} />
      )}

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-lg" />
          ))}
        </div>
      ) : query.data && query.data.items.length === 0 ? (
        <EmptyState
          title="No molecule matches these filters"
          description="Check the spelling, or clear the type and approval filters."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Molecules">
          {query.data?.items.map((mol) => {
            const isSelected = selected?.molecule_chembl_id === mol.molecule_chembl_id;
            return (
              <li key={mol.molecule_chembl_id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(mol)}
                  className={`card-interactive flex h-full w-full flex-col items-center gap-2.5 rounded-lg border bg-white p-3 text-left transition-colors hover:border-brand-600/50 dark:bg-slate-900 dark:hover:border-brand-400/40 ${
                    isSelected
                      ? "border-brand-600 ring-1 ring-brand-600 dark:border-brand-400 dark:ring-brand-400"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <Molecule2DCanvas
                    smiles={mol.smiles}
                    moleculeType={mol.molecule_type}
                    width={210}
                    height={120}
                  />
                  <div className="w-full space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className="truncate text-sm font-semibold text-slate-900 dark:text-white"
                        title={mol.name}
                      >
                        {mol.name}
                      </p>
                      <Badge variant="secondary" className="shrink-0 text-[11px]">
                        {mol.molecule_type}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{mol.molecule_chembl_id}</span>
                      <span>{formatClinicalPhase(mol.max_phase)}</span>
                    </div>
                    <div className="num flex items-center justify-between border-t border-slate-100 pt-1.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span>MW {mol.mol_weight ? `${mol.mol_weight.toFixed(0)} Da` : "—"}</span>
                      <span className="inline-flex items-center gap-0.5 font-medium text-brand-700 dark:text-brand-400">
                        View 3D
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} label="Molecule pages" />
    </div>
  );
}
