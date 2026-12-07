"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, ChevronLeft, ChevronRight, FlaskConical, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import type { MoleculeSummary } from "@/lib/types";
import { formatClinicalPhase } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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

  const query = useQuery({
    queryKey: ["molecules", { search, moleculeType, onlyApproved, page }],
    queryFn: () =>
      api.getMolecules({
        search: search || undefined,
        molecule_type: moleculeType || undefined,
        only_approved: onlyApproved || undefined,
        page,
        page_size: 18,
      }),
  });

  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 18));

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/20 bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 p-6 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-teal-400/20 blur-3xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">
          ChEMBL{" "}
          <span className="bg-gradient-to-r from-teal-300 to-cyan-300 bg-clip-text text-transparent">
            Molecule Library
          </span>
        </h1>
        <p className="text-sm text-slate-300 mt-1 max-w-2xl">
          Inspect small molecules, rule-lead candidates, and biologics (antibodies/proteins handled
          gracefully without SMILES). Click any compound for 3D RDKit conformers &amp; Lipinski metrics.
        </p>
      </section>

      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search drug name or ChEMBL ID (e.g. Bosutinib, Margetuximab)..."
              className="pl-8"
            />
          </div>
          <select
            value={moleculeType}
            onChange={(e) => {
              setMoleculeType(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">All Molecule Types</option>
            <option value="Small molecule">Small molecule</option>
            <option value="Antibody">Antibody (Biologic)</option>
            <option value="Protein">Protein (Biologic)</option>
            <option value="Unknown">Unknown</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyApproved}
              onChange={(e) => {
                setOnlyApproved(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-teal-600"
            />
            Approved (Phase 4) only
          </label>
          <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">
            <strong className="text-slate-900 dark:text-white">{total}</strong> molecules
          </span>
        </CardContent>
      </Card>

      {selected && (
        <Card className="border-teal-400/70 shadow-xl overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-teal-500 to-cyan-500" />
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="flex items-center gap-2">
              <Box className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              {selected.name}{" "}
              <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                ({selected.molecule_chembl_id})
              </span>
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
              <X className="h-4 w-4" /> Close
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-12">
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
      )}

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {query.data?.items.map((mol) => (
            <Card
              key={mol.molecule_chembl_id}
              onClick={() => setSelected(mol)}
              className={`cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400/70 hover:shadow-lg ${
                selected?.molecule_chembl_id === mol.molecule_chembl_id
                  ? "ring-2 ring-teal-500 border-teal-500"
                  : ""
              }`}
            >
              <CardContent className="p-4 flex flex-col items-center gap-3">
                <Molecule2DCanvas
                  smiles={mol.smiles}
                  moleculeType={mol.molecule_type}
                  width={230}
                  height={140}
                />
                <div className="w-full space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className="text-sm font-bold text-slate-900 dark:text-white truncate"
                      title={mol.name}
                    >
                      {mol.name}
                    </p>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {mol.molecule_type}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">{mol.molecule_chembl_id}</span>
                    <span>{formatClinicalPhase(mol.max_phase)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    <span>MW: {mol.mol_weight ? `${mol.mol_weight.toFixed(0)} Da` : "—"}</span>
                    <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-semibold">
                      <FlaskConical className="h-3 w-3" />
                      Inspect 3D &amp; Ro5
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" /> Previous
          </Button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Page {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
