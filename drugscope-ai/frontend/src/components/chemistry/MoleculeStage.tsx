"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useTheme } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/utils";

interface StageViewer {
  clear: () => void;
  addModel: (data: string, format: string) => void;
  setStyle: (sel: Record<string, unknown>, style: Record<string, unknown>) => void;
  setBackgroundColor: (color: string, alpha?: number) => void;
  zoomTo: () => void;
  zoom: (factor: number) => void;
  render: () => void;
  spin: (axis: string | boolean, speed?: number) => void;
}

interface MoleculeStageProps {
  moleculeChemblId: string;
  /** Turns the molecule slowly, so the shape reads as three-dimensional. */
  spin?: boolean;
  /** Always draw on a dark backdrop, for pages that are dark in both themes. */
  forceDark?: boolean;
  className?: string;
}

/**
 * A molecule on its own, with no toolbar and no frame: just the shape, turning.
 * Everything is computed by the backend and drawn by the bundled library, so it
 * needs no internet. If either is unavailable it says so in one quiet line.
 */
export function MoleculeStage({
  moleculeChemblId,
  spin = true,
  forceDark = false,
  className,
}: MoleculeStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<StageViewer | null>(null);
  const [failed, setFailed] = useState(false);
  const { theme } = useTheme();
  const isDark = forceDark || theme === "dark";

  const conformerQuery = useQuery({
    queryKey: ["conformer-3d", moleculeChemblId],
    queryFn: () => api.getMoleculeConformer(moleculeChemblId),
    enabled: Boolean(moleculeChemblId),
    staleTime: 10 * 60_000,
    retry: 1,
  });

  const sdf = conformerQuery.data?.sdf_block;

  useEffect(() => {
    if (!sdf || !containerRef.current) return;
    let cancelled = false;
    setFailed(false);

    (async () => {
      try {
        const $3Dmol = await import("3dmol");
        if (cancelled || !containerRef.current) return;
        containerRef.current.innerHTML = "";
        const viewer = $3Dmol.createViewer(containerRef.current, {
          backgroundColor: isDark ? "#0B1220" : "#F5F8FB",
        }) as unknown as StageViewer;
        viewer.addModel(sdf, "sdf");
        viewer.setStyle(
          {},
          {
            stick: { radius: 0.17, colorscheme: "Jmol" },
            sphere: { scale: 0.3, colorscheme: "Jmol" },
          },
        );
        viewer.zoomTo();
        viewer.zoom(1.15);
        viewer.render();
        if (spin) viewer.spin("y", 0.35);
        viewerRef.current = viewer;
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      viewerRef.current = null;
    };
  }, [sdf, isDark, spin]);

  useEffect(() => {
    viewerRef.current?.spin(spin ? "y" : false, 0.35);
  }, [spin]);

  const unavailable =
    failed || conformerQuery.isError || (conformerQuery.data && !conformerQuery.data.available);

  return (
    <div className={cn("relative", className)}>
      <div ref={containerRef} className="absolute inset-0" aria-hidden="true" />
      {conformerQuery.isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="h-10 w-10 animate-pulse rounded-full bg-brand-600/15 dark:bg-brand-300/15" />
        </div>
      )}
      {unavailable && (
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">3D shape unavailable</p>
        </div>
      )}
    </div>
  );
}
