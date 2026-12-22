import type { PosterConfig } from '../types/campaign';

export interface PosterDrawData {
  photoSrc: string;
  name: string;
  unit?: string;
  position?: string;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export function getPhotoSlotAspectRatio(config: PosterConfig): number {
  if (config.photo.shape === 'circle') {
    return 1;
  }
  const wPx = (config.photo.widthPct / 100) * config.canvasWidth;
  const hPx = (config.photo.heightPct / 100) * config.canvasHeight;
  return hPx > 0 ? wPx / hPx : 1;
}

export async function cropImageToBlob(
  imageSrc: string,
  crop: { zoom: number; panX: number; panY: number },
  slotAspectRatio: number,
  outputWidth = 900
): Promise<Blob> {
  const img = await loadImage(imageSrc);
  const outputHeight = Math.max(200, Math.round(outputWidth / slotAspectRatio));
  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = outputHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outputWidth, outputHeight);

  const imgAspect = img.naturalWidth / img.naturalHeight;
  const targetAspect = outputWidth / outputHeight;

  let baseW = outputWidth;
  let baseH = outputHeight;
  if (imgAspect > targetAspect) {
    baseH = outputHeight;
    baseW = baseH * imgAspect;
  } else {
    baseW = outputWidth;
    baseH = baseW / imgAspect;
  }

  const drawW = baseW * crop.zoom;
  const drawH = baseH * crop.zoom;

  const maxShiftX = Math.max(0, (drawW - outputWidth) / 2);
  const maxShiftY = Math.max(0, (drawH - outputHeight) / 2);

  const clampedPanX = Math.max(-1, Math.min(1, crop.panX));
  const clampedPanY = Math.max(-1, Math.min(1, crop.panY));

  const drawX = (outputWidth - drawW) / 2 + clampedPanX * maxShiftX;
  const drawY = (outputHeight - drawH) / 2 + clampedPanY * maxShiftY;

  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  return canvasToBlob(canvas, 'image/jpeg', 0.93);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const scale = Math.max(w / imgW, h / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  options: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    fontWeight: string;
    color: string;
    align: 'left' | 'center' | 'right';
  }
) {
  if (!text.trim()) return;
  let size = options.fontSize;
  const minSize = Math.max(14, Math.round(options.fontSize * 0.45));
  const family = `'Plus Jakarta Sans', 'Outfit', 'Segoe UI', Arial, sans-serif`;

  while (size > minSize) {
    ctx.font = `${options.fontWeight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= options.maxWidth) {
      break;
    }
    size -= 2;
  }

  ctx.font = `${options.fontWeight} ${size}px ${family}`;
  ctx.fillStyle = options.color;
  ctx.textAlign = options.align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, options.x, options.y, options.maxWidth);
}

export async function renderPosterCanvas(
  canvas: HTMLCanvasElement,
  config: PosterConfig,
  data: PosterDrawData
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = config.canvasWidth;
  const H = config.canvasHeight;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context.');
  }

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const templateImg = await loadImage(config.templateImageUrl);
  ctx.drawImage(templateImg, 0, 0, W, H);

  if (data.photoSrc) {
    const photoImg = await loadImage(data.photoSrc);
    const cx = (config.photo.xPct / 100) * W;
    const cy = (config.photo.yPct / 100) * H;
    const pw = (config.photo.widthPct / 100) * W;
    const ph = config.photo.shape === 'circle' ? pw : (config.photo.heightPct / 100) * H;
    const px = cx - pw / 2;
    const py = cy - ph / 2;

    const defineShape = () => {
      if (config.photo.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(cx, cy, pw / 2, 0, Math.PI * 2);
        ctx.closePath();
      } else if (config.photo.shape === 'rounded') {
        drawRoundedRectPath(ctx, px, py, pw, ph, Math.min(pw, ph) * 0.12);
      } else {
        ctx.beginPath();
        ctx.rect(px, py, pw, ph);
        ctx.closePath();
      }
    };

    ctx.save();
    defineShape();
    ctx.clip();
    drawImageCover(ctx, photoImg, px, py, pw, ph);
    ctx.restore();

    if (config.photo.borderWidth > 0) {
      ctx.save();
      defineShape();
      ctx.lineWidth = config.photo.borderWidth;
      ctx.strokeStyle = config.photo.borderColor;
      ctx.stroke();
      ctx.restore();
    }
  }

  if (config.nameText.enabled && data.name.trim()) {
    const displayName = config.nameText.uppercase ? data.name.trim().toUpperCase() : data.name.trim();
    drawFittedText(ctx, displayName, {
      x: (config.nameText.xPct / 100) * W,
      y: (config.nameText.yPct / 100) * H,
      maxWidth: (config.nameText.maxWidthPct / 100) * W,
      fontSize: config.nameText.fontSize,
      fontWeight: config.nameText.fontWeight,
      color: config.nameText.color,
      align: config.nameText.align,
    });
  }

  if (config.roleText.enabled) {
    const parts: string[] = [];
    if (config.roleText.showPosition && data.position?.trim()) {
      parts.push(data.position.trim());
    }
    if (config.roleText.showUnit && data.unit?.trim()) {
      parts.push(data.unit.trim());
    }
    const roleLine = parts.join(config.roleText.separator || '  •  ');
    if (roleLine) {
      drawFittedText(ctx, roleLine, {
        x: (config.roleText.xPct / 100) * W,
        y: (config.roleText.yPct / 100) * H,
        maxWidth: (config.roleText.maxWidthPct / 100) * W,
        fontSize: config.roleText.fontSize,
        fontWeight: config.roleText.fontWeight,
        color: config.roleText.color,
        align: config.roleText.align,
      });
    }
  }
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality = 0.95
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to export poster image.'));
          return;
        }
        resolve(blob);
      },
      type,
      quality
    );
  });
}

export async function renderPosterToPngAndUrl(
  config: PosterConfig,
  data: PosterDrawData
): Promise<{ blob: Blob; dataUrl: string }> {
  const offscreen = document.createElement('canvas');
  await renderPosterCanvas(offscreen, config, data);
  const blob = await canvasToBlob(offscreen, 'image/png', 0.95);
  const dataUrl = offscreen.toDataURL('image/png');
  return { blob, dataUrl };
}
