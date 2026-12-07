"use client";

import { ArrowLeftRight, Sparkles } from "lucide-react";
import { Molecule3DViewer } from "@/components/chemistry/Molecule3DViewer";
import { Badge } from "@/components/ui/badge";

interface SideBySide3DLeadMapProps {
  candidateId: string;
  candidateName: string;
  candidateHasSmiles: boolean;
  candidateType: string;
  referenceId: string | null;
  referenceName: string;
  tanimotoSimilarity: number | null;
  targetName: string;
}

export function SideBySide3DLeadMap({
  candidateId,
  candidateName,
  candidateHasSmiles,
  candidateType,
  referenceId,
  referenceName,
  tanimotoSimilarity,
  targetName,
}: SideBySide3DLeadMapProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-500/30 bg-gradient-to-r from-teal-500/10 via-cyan-500/10 to-indigo-500/10 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <ArrowLeftRight className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span>
            3D Scaffold Comparison for <span className="text-indigo-700 dark:text-indigo-300">{targetName}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tanimotoSimilarity !== null && (
            <Badge variant="default">
              <Sparkles className="h-3 w-3" />
              2D Tanimoto: {tanimotoSimilarity.toFixed(3)}
            </Badge>
          )}
          <span className="text-slate-600 dark:text-slate-300">
            Compare hinge-binding core &amp; 3D substituent geometry side-by-side
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-teal-500/30 bg-slate-50/50 p-3 dark:bg-slate-950/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-800 dark:text-teal-300">
              Candidate Lead: {candidateName}
            </span>
            <span className="font-mono text-[11px] text-slate-500">{candidateId}</span>
          </div>
          <Molecule3DViewer
            moleculeChemblId={candidateId}
            moleculeName={candidateName}
            hasSmiles={candidateHasSmiles}
            moleculeType={candidateType}
          />
        </div>

        <div className="space-y-2 rounded-2xl border border-indigo-500/30 bg-slate-50/50 p-3 dark:bg-slate-950/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
              Known Reference Drug: {referenceName}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {referenceId ?? "Not mapped in raw CSV"}
            </span>
          </div>
          {referenceId ? (
            <Molecule3DViewer
              moleculeChemblId={referenceId}
              moleculeName={referenceName}
              hasSmiles={true}
              moleculeType="Small molecule"
            />
          ) : (
            <div className="flex h-[380px] items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Reference drug {referenceName} does not have a matching small-molecule SMILES entry
              in molecules_raw.csv for 3D rendering.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
