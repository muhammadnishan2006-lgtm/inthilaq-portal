import { useEffect, useRef, useState } from 'react';
import { Check, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { cropImageToBlob, loadImage } from '../../lib/posterRenderer';

interface PhotoCropModalProps {
  open: boolean;
  imageSrc: string;
  aspectRatio: number;
  shape: 'circle' | 'rounded' | 'square';
  onCancel: () => void;
  onConfirm: (croppedBlob: Blob, previewUrl: string) => void;
}

export function PhotoCropModal({
  open,
  imageSrc,
  aspectRatio,
  shape,
  onCancel,
  onConfirm,
}: PhotoCropModalProps) {
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [saving, setSaving] = useState(false);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    basePanX: number;
    basePanY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
  });

  useEffect(() => {
    if (!open || !imageSrc) return;
    setZoom(1);
    setPanX(0);
    setPanY(0);
    loadImage(imageSrc)
      .then((img) => setImgDims({ w: img.naturalWidth, h: img.naturalHeight }))
      .catch(() => setImgDims(null));
  }, [open, imageSrc]);

  if (!open) return null;

  const boxSize = 276;
  const frameWidth = aspectRatio >= 1 ? boxSize : Math.round(boxSize * aspectRatio);
  const frameHeight = aspectRatio >= 1 ? Math.round(boxSize / aspectRatio) : boxSize;

  let baseW = frameWidth;
  let baseH = frameHeight;
  if (imgDims && imgDims.h > 0) {
    const imgAspect = imgDims.w / imgDims.h;
    if (imgAspect > aspectRatio) {
      baseH = frameHeight;
      baseW = baseH * imgAspect;
    } else {
      baseW = frameWidth;
      baseH = baseW / imgAspect;
    }
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const maxShiftX = Math.max(0, (drawW - frameWidth) / 2);
  const maxShiftY = Math.max(0, (drawH - frameHeight) / 2);
  const translateX = panX * maxShiftX;
  const translateY = panY * maxShiftY;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      basePanX: panX,
      basePanY: panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (maxShiftX > 0) {
      setPanX(Math.max(-1, Math.min(1, dragRef.current.basePanX + dx / maxShiftX)));
    }
    if (maxShiftY > 0) {
      setPanY(Math.max(-1, Math.min(1, dragRef.current.basePanY + dy / maxShiftY)));
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleApply = async () => {
    setSaving(true);
    try {
      const blob = await cropImageToBlob(imageSrc, { zoom, panX, panY }, aspectRatio, 900);
      const url = URL.createObjectURL(blob);
      onConfirm(blob, url);
    } finally {
      setSaving(false);
    }
  };

  const frameRadiusClass =
    shape === 'circle' ? 'rounded-full' : shape === 'rounded' ? 'rounded-3xl' : 'rounded-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03261C]/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-emerald-950/15 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-white">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#053B2C]">Adjust Portrait Framing</h3>
            <p className="text-xs text-[#476256]">Drag and zoom to center your face in the poster slot</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close cropper"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center gap-4 bg-[#F5F9F6]">
          <div
            className={`relative overflow-hidden bg-slate-200 border-4 border-[#84CC16] ring-4 ring-[#053B2C]/10 shadow-md cursor-grab active:cursor-grabbing touch-none select-none ${frameRadiusClass}`}
            style={{ width: frameWidth, height: frameHeight }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <img
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              className="pointer-events-none max-w-none absolute top-1/2 left-1/2"
              style={{
                width: `${drawW}px`,
                height: `${drawH}px`,
                transform: `translate(calc(-50% + ${translateX}px), calc(-50% + ${translateY}px))`,
              }}
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs font-medium text-[#476256]">
            <Move className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Drag image to reposition • Slider to zoom</span>
          </div>

          <div className="w-full flex items-center gap-3 px-2">
            <ZoomOut className="h-4 w-4 text-[#476256] shrink-0" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-[#053B2C]"
              aria-label="Photo zoom"
            />
            <ZoomIn className="h-4 w-4 text-[#476256] shrink-0" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-4 bg-white border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPanX(0);
              setPanY(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-2 text-xs font-bold text-[#476256] hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#053B2C] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Check className="h-4 w-4 text-[#A3E635] shrink-0" />
              {saving ? 'Cropping...' : 'Apply Photo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
