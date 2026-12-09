"use client";

import { ArrowLeftRight } from "lucide-react";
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <ArrowLeftRight className="h-4 w-4 text-brand-700 dark:text-brand-400" aria-hidden="true" />
          <span>
            3D comparison for <span className="text-aqua-700 dark:text-aqua-300">{targetName}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tanimotoSimilarity !== null && (
            <Badge variant="default">
              {"Structural similarity"} {tanimotoSimilarity.toFixed(3)}
            </Badge>
          )}
          <span className="text-slate-600 dark:text-slate-300">
            Turn both shapes to see where they match and where they differ
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Candidate: {candidateName}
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

        <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Reference drug: {referenceName}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {referenceId ?? "No ChEMBL ID"}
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
              {referenceName} has no small-molecule structure in the dataset, so it cannot be shown in 3D.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
