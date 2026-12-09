"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Box, Download, Loader2, Rotate3d, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/providers/ThemeProvider";

type StyleMode = "stick" | "ball_stick" | "sphere";

interface Molecule3DViewerProps {
  moleculeChemblId: string;
  moleculeName: string;
  hasSmiles: boolean;
  moleculeType: string;
}

interface Viewer3DHandle {
  clear: () => void;
  addModel: (data: string, format: string) => void;
  setStyle: (sel: Record<string, unknown>, style: Record<string, unknown>) => void;
  setBackgroundColor: (color: string) => void;
  zoomTo: () => void;
  render: () => void;
  spin: (axis: string | boolean, speed?: number) => void;
  resize: () => void;
}

export function Molecule3DViewer({
  moleculeChemblId,
  moleculeName,
  hasSmiles,
  moleculeType,
}: Molecule3DViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer3DHandle | null>(null);
  const [styleMode, setStyleMode] = useState<StyleMode>("ball_stick");
  const [renderError, setRenderError] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const { theme } = useTheme();

  const conformerQuery = useQuery({
    queryKey: ["conformer-3d", moleculeChemblId],
    queryFn: () => api.getMoleculeConformer(moleculeChemblId),
    enabled: Boolean(moleculeChemblId),
    staleTime: 10 * 60_000,
  });

  const applyStyle = (viewer: Viewer3DHandle, mode: StyleMode) => {
    if (mode === "stick") {
      viewer.setStyle({}, { stick: { radius: 0.16, colorscheme: "Jmol" } });
    } else if (mode === "sphere") {
      viewer.setStyle({}, { sphere: { scale: 0.85, colorscheme: "Jmol" } });
    } else {
      viewer.setStyle(
        {},
        {
          stick: { radius: 0.14, colorscheme: "Jmol" },
          sphere: { scale: 0.28, colorscheme: "Jmol" },
        }
      );
    }
    viewer.render();
  };

  useEffect(() => {
    const sdf = conformerQuery.data?.sdf_block;
    if (!sdf || !containerRef.current) return;

    let cancelled = false;
    setRenderError(false);

    (async () => {
      try {
        const $3Dmol = await import("3dmol");
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = "";
        const viewer = $3Dmol.createViewer(containerRef.current, {
          backgroundColor: theme === "dark" ? "#0b1120" : "#f8fafc",
        }) as unknown as Viewer3DHandle;
        viewer.addModel(sdf, "sdf");
        applyStyle(viewer, styleMode);
        viewer.zoomTo();
        viewer.render();
        viewerRef.current = viewer;
      } catch {
        // The drawing library could not start: show a plain message instead.
        if (!cancelled) setRenderError(true);
      }
    })();

    return () => {
      cancelled = true;
      viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conformerQuery.data?.sdf_block]);

  useEffect(() => {
    if (viewerRef.current) {
      viewerRef.current.setBackgroundColor(theme === "dark" ? "#0b1120" : "#f8fafc");
      viewerRef.current.render();
    }
  }, [theme]);

  useEffect(() => {
    if (viewerRef.current) {
      applyStyle(viewerRef.current, styleMode);
    }
  }, [styleMode]);

  useEffect(() => {
    if (viewerRef.current) {
      viewerRef.current.spin(spinning ? "y" : false, 0.8);
    }
  }, [spinning]);

  const handleDownloadSdf = () => {
    const sdf = conformerQuery.data?.sdf_block;
    if (!sdf) return;
    const blob = new Blob([sdf], { type: "chemical/x-mdl-sdfile" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${moleculeChemblId}_3d.sdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (conformerQuery.isLoading) {
    return (
      <div className="flex h-[380px] flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-400">
        <Loader2 className="mb-2 h-6 w-6 animate-spin text-brand-700 dark:text-brand-400" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {"Computing the 3D shape…"}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Energy-minimising coordinates for {moleculeName}
        </p>
      </div>
    );
  }

  if (conformerQuery.isError || renderError) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
        <AlertCircle className="mb-2 h-7 w-7 text-slate-400" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {"3D shape unavailable"}
        </p>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {renderError
            ? `The 3D view could not start in this browser. Everything else about ${moleculeName} still works.`
            : `The 3D shape of ${moleculeName} could not be loaded. Check that the backend is running, then try again.`}
        </p>
        {!renderError && (
          <Button
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => void conformerQuery.refetch()}
          >
            Try again
          </Button>
        )}
      </div>
    );
  }

  if (!hasSmiles || !conformerQuery.data?.available) {
    return (
      <div className="flex h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
        <AlertCircle className="h-7 w-7 text-slate-400 mb-2" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {"No 3D shape available"}
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {conformerQuery.data?.reason ||
            `${moleculeName} (${moleculeType}) has no small-molecule structure in ChEMBL.`}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Display style" className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={styleMode === "ball_stick" ? "default" : "outline"}
            aria-pressed={styleMode === "ball_stick"}
            onClick={() => setStyleMode("ball_stick")}
          >
            Ball &amp; Stick
          </Button>
          <Button
            size="sm"
            variant={styleMode === "stick" ? "default" : "outline"}
            aria-pressed={styleMode === "stick"}
            onClick={() => setStyleMode("stick")}
          >
            Sticks
          </Button>
          <Button
            size="sm"
            variant={styleMode === "sphere" ? "default" : "outline"}
            aria-pressed={styleMode === "sphere"}
            onClick={() => setStyleMode("sphere")}
          >
            Spacefill
          </Button>
        </div>

        <div role="group" aria-label="Display style" className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={spinning ? "secondary" : "outline"}
            aria-pressed={spinning}
            onClick={() => setSpinning((s) => !s)}
          >
            <Rotate3d className="h-3.5 w-3.5" aria-hidden="true" />
            {spinning ? "Stop" : "Spin"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              viewerRef.current?.zoomTo();
              viewerRef.current?.render();
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset view
          </Button>
          <Button size="sm" variant="outline" onClick={handleDownloadSdf}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            SDF
          </Button>
        </div>
      </div>

      <div className="relative h-[380px] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
        <div ref={containerRef} className="h-full w-full" role="img" aria-label={`3D model of ${moleculeName}`} />
        <div className="pointer-events-none absolute bottom-2.5 left-3 flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] text-slate-600 shadow-sm border border-slate-200/80 dark:bg-slate-900/90 dark:text-slate-300 dark:border-slate-700">
          <Box className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" aria-hidden="true" />
          <span>Drag to rotate · scroll to zoom</span>
        </div>
      </div>
    </div>
  );
}
