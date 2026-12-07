"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Dna, ExternalLink, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";

interface AlphaFoldMolstarViewerProps {
  targetChemblId: string | null | undefined;
  targetName: string;
}

declare global {
  interface Window {
    molstar?: {
      Viewer: {
        create: (
          element: HTMLElement,
          options?: Record<string, unknown>
        ) => Promise<{
          loadStructureFromUrl: (url: string, format?: string) => Promise<void>;
          dispose: () => void;
        }>;
      };
    };
  }
}

const MOLSTAR_JS = "https://cdn.jsdelivr.net/npm/molstar@4.5.0/build/viewer/molstar.js";
const MOLSTAR_CSS = "https://cdn.jsdelivr.net/npm/molstar@4.5.0/build/viewer/molstar.css";

function loadMolstarAssets(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("Browser only"));
    if (window.molstar) return resolve();

    if (!document.querySelector(`link[href="${MOLSTAR_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = MOLSTAR_CSS;
      document.head.appendChild(link);
    }

    const existing = document.querySelector(`script[src="${MOLSTAR_JS}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Mol*")));
      return;
    }

    const script = document.createElement("script");
    script.src = MOLSTAR_JS;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Mol* script"));
    document.body.appendChild(script);
  });
}

export function AlphaFoldMolstarViewer({
  targetChemblId,
  targetName,
}: AlphaFoldMolstarViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);

  const afQuery = useQuery({
    queryKey: ["alphafold", targetChemblId],
    queryFn: () => api.getTargetAlphaFold(targetChemblId!),
    enabled: Boolean(targetChemblId),
    staleTime: 30 * 60_000,
  });

  useEffect(() => {
    const structUrl = afQuery.data?.cif_url || afQuery.data?.pdb_url;
    const format = afQuery.data?.cif_url ? "mmcif" : "pdb";
    if (!structUrl || !containerRef.current) return;

    let cancelled = false;
    let instance: { dispose: () => void } | null = null;
    setViewerError(null);
    setViewerLoading(true);

    (async () => {
      try {
        await loadMolstarAssets();
        if (cancelled || !containerRef.current || !window.molstar) return;
        containerRef.current.innerHTML = "";
        const viewer = await window.molstar.Viewer.create(containerRef.current, {
          layoutIsExpanded: false,
          layoutShowControls: false,
          layoutShowRemoteState: false,
          layoutShowSequence: true,
          layoutShowLog: false,
          layoutShowLeftPanel: false,
          viewportShowExpand: true,
          viewportShowSelectionMode: false,
          viewportShowAnimation: false,
        });
        instance = viewer;
        await viewer.loadStructureFromUrl(structUrl, format);
        if (!cancelled) setViewerLoading(false);
      } catch (err) {
        if (!cancelled) {
          setViewerLoading(false);
          setViewerError(
            err instanceof Error ? err.message : "Could not initialize Mol* 3D viewer"
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        instance?.dispose();
      } catch {
        // ignore dispose errors
      }
    };
  }, [afQuery.data?.cif_url, afQuery.data?.pdb_url]);

  if (!targetChemblId) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
        <AlertCircle className="h-7 w-7 text-slate-400 mb-2" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          No ChEMBL Target ID Linked
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {targetName} could not be mapped to a single ChEMBL protein target ID.
        </p>
      </div>
    );
  }

  if (afQuery.isLoading) {
    return (
      <div className="flex h-[420px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500 mb-2" />
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Resolving ChEMBL → UniProt → AlphaFold DB...
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Fetching predicted 3D kinase structure for {targetName} ({targetChemblId})
        </p>
      </div>
    );
  }

  if (afQuery.isError || !afQuery.data?.available) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
        <AlertCircle className="h-7 w-7 text-slate-400 mb-2" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          AlphaFold 3D Structure Not Available
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          {afQuery.data?.reason || "Could not retrieve predicted structure from AlphaFold DB."}
        </p>
      </div>
    );
  }

  const af = afQuery.data;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="default"
            className="bg-indigo-500/15 text-indigo-800 border-indigo-300/80 dark:text-indigo-300 dark:border-indigo-500/40"
          >
            <Dna className="h-3 w-3" />
            UniProt: {af.uniprot_accession}
          </Badge>
          {af.gene_name && <Badge variant="outline">Gene: {af.gene_name}</Badge>}
          {af.mean_plddt !== null && af.mean_plddt !== undefined && (
            <Badge variant="secondary">Mean pLDDT: {af.mean_plddt.toFixed(1)}</Badge>
          )}
          {af.model_version && (
            <span className="text-slate-500 dark:text-slate-400">AlphaFold v{af.model_version}</span>
          )}
        </div>
        {af.alphafold_page_url && (
          <a
            href={af.alphafold_page_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            AlphaFold DB Entry
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <div className="relative h-[440px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800">
        {viewerLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/85 dark:bg-slate-950/85 backdrop-blur-sm">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500 mb-2" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Loading Mol* 3D protein structure...
            </p>
          </div>
        )}
        {viewerError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center">
            <AlertCircle className="h-6 w-6 text-amber-500 mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{viewerError}</p>
            {af.alphafold_page_url && (
              <a
                href={af.alphafold_page_url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 text-xs text-teal-600 dark:text-teal-400 underline"
              >
                Open structure directly on AlphaFold DB
              </a>
            )}
          </div>
        )}
        <div ref={containerRef} className="h-full w-full relative" />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          AlphaFold Model Confidence (pLDDT):
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Very high (&gt;90)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Confident (70–90)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" /> Low (50–70)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Very low (&lt;50, disordered)
        </span>
      </div>
    </div>
  );
}
