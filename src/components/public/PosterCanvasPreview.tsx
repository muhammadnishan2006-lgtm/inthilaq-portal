import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { renderPosterCanvas, type PosterDrawData } from '../../lib/posterRenderer';
import type { PosterConfig } from '../../types/campaign';

interface PosterCanvasPreviewProps {
  config: PosterConfig;
  data: PosterDrawData;
  className?: string;
}

export function PosterCanvasPreview({ config, data, className = '' }: PosterCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    setRendering(true);
    setError(null);

    renderPosterCanvas(canvas, config, data)
      .then(() => {
        if (!cancelled) setRendering(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setRendering(false);
          setError(err instanceof Error ? err.message : 'Unable to render poster preview.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [config, data.photoSrc, data.name, data.unit, data.position]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-emerald-950/15 bg-white shadow-sm ${className}`}
      style={{ aspectRatio: `${config.canvasWidth} / ${config.canvasHeight}` }}
    >
      <canvas ref={canvasRef} className="h-full w-full block object-contain" />
      {rendering && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/65 backdrop-blur-[1px]">
          <Loader2 className="h-6 w-6 animate-spin text-[#053B2C]" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-50/95 p-4 text-center text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
