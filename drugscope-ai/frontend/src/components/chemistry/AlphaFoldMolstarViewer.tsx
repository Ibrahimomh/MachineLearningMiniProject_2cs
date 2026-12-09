"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Dna, ExternalLink, Loader2, RotateCw } from "lucide-react";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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

/** Everything the 3D viewer needs is fetched from the internet, so nothing it
 *  does is allowed to run for ever or to reach the page as a crash. */
const ASSET_TIMEOUT_MS = 20_000;
const STRUCTURE_TIMEOUT_MS = 30_000;
const VIEWER_UNAVAILABLE = "3D structure unavailable";

function withTimeout<T>(work: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function loadMolstarAssets(): Promise<void> {
  const load = new Promise<void>((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("Browser only"));
    if (window.molstar) return resolve();

    if (!document.querySelector(`link[href="${MOLSTAR_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = MOLSTAR_CSS;
      document.head.appendChild(link);
    }

    const existing = document.querySelector(
      `script[src="${MOLSTAR_JS}"]`
    ) as HTMLScriptElement | null;

    const settle = (script: HTMLScriptElement) => {
      const onLoad = () => {
        cleanup();
        window.molstar ? resolve() : reject(new Error("The 3D viewer did not start"));
      };
      const onError = () => {
        cleanup();
        // A failed script stays in the DOM and would never load again.
        script.remove();
        reject(new Error("The 3D viewer could not be downloaded"));
      };
      const cleanup = () => {
        script.removeEventListener("load", onLoad);
        script.removeEventListener("error", onError);
      };
      script.addEventListener("load", onLoad);
      script.addEventListener("error", onError);
    };

    if (existing) return settle(existing);

    const script = document.createElement("script");
    script.src = MOLSTAR_JS;
    script.async = true;
    settle(script);
    document.body.appendChild(script);
  });

  return withTimeout(load, ASSET_TIMEOUT_MS, "The 3D viewer took too long to load");
}

/* Mol* fetches optional lists from PDBe and RCSB while it starts up
   (`initializeEntryLists`). Those requests are not needed here, and when they
   fail — offline, a blocked host, a browser extension hooking fetch — Mol*
   lets the rejection escape and the page shows a runtime error.

   While a viewer is on screen, `fetch` answers a failed request from any host
   other than the structure file with an empty result, so Mol* carries on. Our
   own structure request still fails as it should, and we handle it. */
let fetchGuardDepth = 0;
let originalFetch: typeof window.fetch | null = null;
const guardedStructureUrls = new Set<string>();

function installFetchGuard(structureUrl: string) {
  if (typeof window === "undefined") return;
  guardedStructureUrls.add(structureUrl);
  fetchGuardDepth += 1;
  if (fetchGuardDepth > 1) return;

  const real = window.fetch.bind(window);
  originalFetch = window.fetch;
  window.fetch = async function patchedFetch(input: RequestInfo | URL, init?: RequestInit) {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : (input as Request).url;
    try {
      return await real(input as RequestInfo, init);
    } catch (err) {
      if (guardedStructureUrls.has(url)) throw err;
      return new Response("[]", {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
  } as typeof window.fetch;
}

function removeFetchGuard(structureUrl: string) {
  if (typeof window === "undefined") return;
  guardedStructureUrls.delete(structureUrl);
  fetchGuardDepth = Math.max(0, fetchGuardDepth - 1);
  if (fetchGuardDepth === 0 && originalFetch) {
    window.fetch = originalFetch;
    originalFetch = null;
  }
}

/** True for the network failures Mol* raises from inside its own code. */
function isNetworkNoise(text: string) {
  return /failed to fetch|networkerror|load failed|fetch|abort/i.test(text);
}

/** Check the structure file is actually reachable before handing the URL to
 *  Mol*, whose own fetch failures surface as an unhandled rejection. */
async function checkStructureReachable(url: string, signal: AbortSignal): Promise<void> {
  const res = await fetch(url, { method: "GET", signal, cache: "force-cache" });
  if (!res.ok) throw new Error(`The structure file could not be read (${res.status})`);
}

function AlphaFoldMolstarViewerInner({
  targetChemblId,
  targetName,
}: AlphaFoldMolstarViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const afQuery = useQuery({
    queryKey: ["alphafold", targetChemblId],
    queryFn: () => api.getTargetAlphaFold(targetChemblId!),
    enabled: Boolean(targetChemblId),
    staleTime: 30 * 60_000,
  });

  const retry = useCallback(() => {
    setViewerError(null);
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    const structUrl = afQuery.data?.cif_url || afQuery.data?.pdb_url;
    const format = afQuery.data?.cif_url ? "mmcif" : "pdb";
    if (!structUrl || !containerRef.current) return;

    let cancelled = false;
    let instance: { dispose: () => void } | null = null;
    const controller = new AbortController();
    const container = containerRef.current;
    setViewerError(null);
    setViewerLoading(true);

    const fail = (message: string) => {
      if (cancelled) return;
      setViewerLoading(false);
      setViewerError(message);
    };

    // Mol* fetches its own worker chunks and the structure file. When one of
    // those fails it rejects outside our await, which would otherwise reach
    // the page as an unhandled error.
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const text = reason instanceof Error ? reason.message : String(reason ?? "");
      if (isNetworkNoise(text) || /molstar/i.test(text)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        fail(VIEWER_UNAVAILABLE);
      }
    };
    const onWindowError = (event: ErrorEvent) => {
      const from = event.filename ?? "";
      const text = event.message ?? "";
      if (from.includes("molstar") && isNetworkNoise(text)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        fail(VIEWER_UNAVAILABLE);
      }
    };
    // Capture phase, so these run before the dev-server overlay's own listeners.
    window.addEventListener("unhandledrejection", onRejection, true);
    window.addEventListener("error", onWindowError, true);
    installFetchGuard(structUrl);

    (async () => {
      try {
        await loadMolstarAssets();
        if (cancelled || !window.molstar) return;
        await withTimeout(
          checkStructureReachable(structUrl, controller.signal),
          STRUCTURE_TIMEOUT_MS,
          "The structure file took too long to load"
        );
        if (cancelled) return;
        container.innerHTML = "";
        const viewer = await withTimeout(
          window.molstar.Viewer.create(container, {
            layoutIsExpanded: false,
            layoutShowControls: false,
            layoutShowRemoteState: false,
            layoutShowSequence: true,
            layoutShowLog: false,
            layoutShowLeftPanel: false,
            collapseLeftPanel: true,
            // Nothing in this page downloads from PDBe or RCSB.
            pdbProvider: "pdbe",
            emdbProvider: "pdbe",
            viewportShowExpand: true,
            viewportShowSelectionMode: false,
            viewportShowAnimation: false,
          }),
          STRUCTURE_TIMEOUT_MS,
          "The 3D viewer took too long to start"
        );
        instance = viewer;
        if (cancelled) return;
        await withTimeout(
          viewer.loadStructureFromUrl(structUrl, format),
          STRUCTURE_TIMEOUT_MS,
          "The structure file took too long to load"
        );
        if (!cancelled) setViewerLoading(false);
      } catch (err) {
        fail(err instanceof Error && err.message ? err.message : VIEWER_UNAVAILABLE);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener("unhandledrejection", onRejection, true);
      window.removeEventListener("error", onWindowError, true);
      removeFetchGuard(structUrl);
      try {
        instance?.dispose();
      } catch {
        // ignore dispose errors
      }
      container.innerHTML = "";
    };
  }, [afQuery.data?.cif_url, afQuery.data?.pdb_url, attempt]);

  if (!targetChemblId) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
        <AlertCircle className="h-7 w-7 text-slate-400 mb-2" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          No ChEMBL target ID
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {targetName} could not be mapped to a single ChEMBL protein target ID.
        </p>
      </div>
    );
  }

  if (afQuery.isLoading) {
    return (
      <div className="flex h-[420px] flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-aqua-500 mb-2" />
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Looking up the structure (ChEMBL → UniProt → AlphaFold DB)…
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {targetName} ({targetChemblId})
        </p>
      </div>
    );
  }

  if (afQuery.isError || !afQuery.data?.available) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
        <AlertCircle className="h-7 w-7 text-slate-400 mb-2" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          No AlphaFold structure available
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="default"
            className="bg-aqua-500/15 text-aqua-800 border-aqua-300/80 dark:text-aqua-300 dark:border-aqua-500/40"
          >
            <Dna className="h-3 w-3" />
            UniProt: {af.uniprot_accession}
          </Badge>
          {af.gene_name && <Badge variant="outline">Gene: {af.gene_name}</Badge>}
          {af.mean_plddt !== null && af.mean_plddt !== undefined && (
            <Badge variant="secondary">
              {"Mean structure confidence"}: {af.mean_plddt.toFixed(1)}
            </Badge>
          )}
          {af.model_version && (
            <span className="text-slate-500 dark:text-slate-400">AlphaFold v{af.model_version}</span>
          )}
        </div>
        {af.alphafold_page_url && (
          <a
            href={af.alphafold_page_url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline dark:text-brand-400"
          >
            Open in AlphaFold DB
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <div className="relative h-[440px] w-full overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800">
        {viewerLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/85 dark:bg-slate-950/85 backdrop-blur-sm">
            <Loader2 className="h-6 w-6 animate-spin text-aqua-500 mb-2" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Loading the 3D structure…
            </p>
          </div>
        )}
        {viewerError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950">
            <AlertCircle className="mb-2 h-6 w-6 text-warm-500" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {VIEWER_UNAVAILABLE}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {viewerError === VIEWER_UNAVAILABLE
                ? "The viewer or the structure file could not be reached. The rest of the page still works."
                : viewerError}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" size="sm" onClick={retry}>
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
              {af.alphafold_page_url && (
                <a
                  href={af.alphafold_page_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-xs font-medium text-brand-700 underline dark:text-brand-400"
                >
                  Open the structure on AlphaFold DB
                </a>
              )}
            </div>
          </div>
        )}
        <div ref={containerRef} className="h-full w-full relative" />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {"Structure confidence (colour):"}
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

/** Keeps a failure inside the viewer from taking the whole page down. */
class ViewerErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function AlphaFoldMolstarViewer(props: AlphaFoldMolstarViewerProps) {
  return (
    <ViewerErrorBoundary
      fallback={
        <div className="flex h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
          <AlertCircle className="mb-2 h-7 w-7 text-warm-500" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {VIEWER_UNAVAILABLE}
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Reload the page to try again. The rest of the page still works.
          </p>
        </div>
      }
    >
      <AlphaFoldMolstarViewerInner {...props} />
    </ViewerErrorBoundary>
  );
}
