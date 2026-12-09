"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Dna, FlaskConical } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";

interface Molecule2DCanvasProps {
  smiles: string | null | undefined;
  moleculeType?: string;
  width?: number;
  height?: number;
  className?: string;
}

export function Molecule2DCanvas({
  smiles,
  moleculeType = "Small molecule",
  width = 220,
  height = 150,
  className = "",
}: Molecule2DCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasId = useId().replace(/:/g, "");
  const [renderError, setRenderError] = useState<string | null>(null);
  const { theme } = useTheme();

  const isBiologic =
    moleculeType.toLowerCase() === "antibody" || moleculeType.toLowerCase() === "protein";

  useEffect(() => {
    if (!smiles || isBiologic || !canvasRef.current) return;
    let cancelled = false;
    setRenderError(null);

    (async () => {
      try {
        const mod = await import("smiles-drawer");
        const SmilesDrawer = (mod as unknown as { default?: Record<string, unknown> }).default ?? mod;
        if (cancelled || !canvasRef.current) return;

        const DrawerCtor = (SmilesDrawer as Record<string, unknown>).Drawer as
          | (new (opts: Record<string, unknown>) => {
              draw: (tree: unknown, target: HTMLCanvasElement, theme: string, infoOnly: boolean) => void;
            })
          | undefined;
        const parseFn = (SmilesDrawer as Record<string, unknown>).parse as
          | ((
              s: string,
              onSuccess: (tree: unknown) => void,
              onError: (err: unknown) => void
            ) => void)
          | undefined;

        if (DrawerCtor && parseFn) {
          const ctx = canvasRef.current.getContext("2d");
          if (ctx) ctx.clearRect(0, 0, width, height);

          const drawer = new DrawerCtor({
            width,
            height,
            bondThickness: 1.4,
            fontSizeLarge: 7,
            fontSizeSmall: 4.5,
            padding: 14,
            compactDrawing: true,
          });
          parseFn(
            smiles,
            (tree) => {
              if (!cancelled && canvasRef.current) {
                drawer.draw(tree, canvasRef.current, theme === "dark" ? "dark" : "light", false);
              }
            },
            () => {
              if (!cancelled) setRenderError("Structure could not be drawn");
            }
          );
        } else {
          setRenderError("2D renderer unavailable");
        }
      } catch {
        if (!cancelled) setRenderError("2D structure rendering error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [smiles, isBiologic, width, height, theme]);

  if (isBiologic) {
    return (
      <div
        style={{ width, height }}
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-aqua-200 bg-aqua-50/60 px-3 text-center dark:border-aqua-500/30 dark:bg-aqua-950/30 ${className}`}
      >
        <Dna className="h-6 w-6 text-aqua-500 dark:text-aqua-400 mb-1.5" />
        <span className="text-xs font-semibold text-aqua-900 dark:text-aqua-200">{moleculeType}</span>
        <span className="text-[11px] text-aqua-700/80 dark:text-aqua-300/75 mt-0.5 leading-tight">
          Biologic, no 2D structure
        </span>
      </div>
    );
  }

  if (!smiles) {
    return (
      <div
        style={{ width, height }}
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-center dark:border-slate-700 dark:bg-slate-900/70 ${className}`}
      >
        <FlaskConical className="h-5 w-5 text-slate-400 mb-1.5" />
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          No structure in ChEMBL
        </span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 leading-tight">
          2D structure unavailable
        </span>
      </div>
    );
  }

  if (renderError) {
    return (
      <div
        style={{ width, height }}
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50/50 px-3 text-center dark:border-amber-500/40 dark:bg-amber-950/30 ${className}`}
      >
        <AlertCircle className="h-5 w-5 text-amber-500 mb-1" />
        <span className="text-xs font-medium text-amber-800 dark:text-amber-300">{renderError}</span>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 ${className}`}
      style={{ width, height }}
    >
      <canvas ref={canvasRef} id={canvasId} width={width} height={height} role="img" aria-label="2D chemical structure" />
    </div>
  );
}
