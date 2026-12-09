"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MoleculeSummary } from "@/lib/types";

export function PhysicochemicalPanel({ molecule }: { molecule: MoleculeSummary }) {
  const [copied, setCopied] = useState(false);

  const metrics = [
    { label: "Molecular Weight", value: molecule.mol_weight ? `${molecule.mol_weight.toFixed(1)} Da` : "—" },
    { label: "Lipophilicity (cLogP)", value: molecule.alogp !== null ? molecule.alogp.toFixed(2) : "—" },
    { label: "Polar Surface Area (TPSA)", value: molecule.psa !== null ? `${molecule.psa.toFixed(1)} Å²` : "—" },
    { label: "H-Bond Donors (HBD)", value: molecule.hbd !== null ? String(Math.round(molecule.hbd)) : "—" },
    { label: "H-Bond Acceptors (HBA)", value: molecule.hba !== null ? String(Math.round(molecule.hba)) : "—" },
    { label: "Rotatable Bonds", value: molecule.rtb !== null ? String(Math.round(molecule.rtb)) : "—" },
    { label: "Aromatic Rings", value: molecule.aromatic_rings !== null ? String(Math.round(molecule.aromatic_rings)) : "—" },
    {
      label: "Lipinski Ro5 Violations",
      value: molecule.ro5_violations !== null ? String(molecule.ro5_violations) : "—",
      warn: (molecule.ro5_violations ?? 0) >= 2,
    },
  ];

  const handleCopySmiles = async () => {
    if (!molecule.smiles) return;
    try {
      await navigator.clipboard.writeText(molecule.smiles);
      setCopied(true);
    } catch {
      return;
    }
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`rounded-lg border p-2.5 ${
              m.warn
                ? "border-amber-300/80 bg-amber-50/80 dark:border-amber-500/40 dark:bg-amber-950/40"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
            <p
              className={`num mt-0.5 text-sm font-semibold ${
                m.warn
                  ? "text-amber-900 dark:text-amber-300"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {m.value}
            </p>
          </div>
        ))}
      </div>

      {molecule.smiles && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {"Chemical structure (text)"}
            </span>
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={handleCopySmiles}>
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
              <span className="sr-only"> chemical structure</span>
            </Button>
          </div>
          <code className="block break-all font-mono text-xs text-slate-700 dark:text-brand-300/90">
            {molecule.smiles}
          </code>
        </div>
      )}

      {molecule.data_quality_notes.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Data quality notes from ChEMBL
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            {molecule.data_quality_notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
