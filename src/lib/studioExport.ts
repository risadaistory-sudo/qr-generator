import { cache, Canvas, FabricImage, FabricObject, StaticCanvas, TMat2D } from 'fabric';
import { jsPDF } from 'jspdf';
import {
  assertValidPdfBlob,
  createPreparedExport,
  isAndroidBrowser,
  PreparedExport,
} from './downloadManager';
import { embedFontImportsInSvg, ensureFontLoaded } from './fontLoader';
import { renderVectorQrToPdf } from './pdfExport';
import { renderQrObjectDataUrl } from './qrObjectRenderer';
import { normalizeHex } from './qrPayload';
import { QrCustomization } from '../types/qr';
import {
  PageResizeMode,
  QrFrameOptions,
  SharedDesignDocument,
} from '../types/editor';

export type StudioCanvasLike = Canvas | StaticCanvas;

function isInteractiveCanvas(fc: StudioCanvasLike): fc is Canvas {
  return typeof (fc as Canvas).getActiveObject === 'function';
}

export type StudioPdfPageSize = 'a4' | 'a5' | 'a3' | 'letter' | 'canvas';
export type StudioPdfOrientation = 'auto' | 'portrait' | 'landscape';

export interface StudioPdfOptions {
  pageSize: StudioPdfPageSize;
  orientation: StudioPdfOrientation;
  /** Print margin in mm inside trim box for fit-to-page layout. */
  marginMm?: number;
  /** Optional print bleed in mm added around all four edges of the trim box (0, 3, or 5 mm). */
  bleedMm?: number;
  /** Draw crisp corner crop/trim marks when bleedMm > 0. */
  showCropMarks?: boolean;
  /** When false, prints with a clean white background (ideal for ink-saving photocopying). */
  printBackground?: boolean;
  /** When true, proportionally fits the complete canvas inside margins so nothing is clipped. */
  fitToPage?: boolean;
  /** Preserve true vector QR codes and standard PDF Latin text where safe. */
  preserveVectors?: boolean;
}

export interface StudioPdfLayout {
  trimWidthMm: number;
  trimHeightMm: number;
  pageWidthMm: number; // Alias of mediaWidthMm (includes bleed on both sides)
  pageHeightMm: number;
  bleedMm: number;
  marginMm: number;
  trimOffsetX: number;
  trimOffsetY: number;
  orientation: 'portrait' | 'landscape';
  drawX: number; // In final PDF media coordinates (mm)
  drawY: number;
  drawW: number;
  drawH: number;
  effectiveDpi: number;
  label: string;
}

export interface ReflowBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ReflowTransform {
  offsetX: number;
  offsetY: number;
  scaleFactor: number;
}

interface ExtendedObj extends FabricObject {
  id?: string;
  customKind?: 'qr' | 'text' | 'image' | 'shape';
  qrFrame?: QrFrameOptions;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  fontStyle?: string;
  underline?: boolean;
  textAlign?: string;
  textBackgroundColor?: string;
  lineHeight?: number;
  charSpacing?: number;
  isEditing?: boolean;
  exitEditing?: () => void;
  initDimensions?: () => void;
}

const STANDARD_PDF_MM: Record<Exclude<StudioPdfPageSize, 'canvas'>, { w: number; h: number }> = {
  a4: { w: 210, h: 297 },
  a5: { w: 148, h: 210 },
  a3: { w: 297, h: 420 },
  letter: { w: 215.9, h: 279.4 },
};

/**
 * Only request CORS mode for remote http(s) URLs. Setting crossOrigin='anonymous'
 * on data: or blob: URLs can cause decoding or taint errors in Android Chrome/WebView.
 */
export function shouldUseAnonymousCors(src: string | undefined | null): boolean {
  if (!src) return false;
  return /^https?:\/\//i.test(src.trim());
}

/**
 * Computes pure transform parameters for reflowing existing canvas objects when
 * switching page sizes without losing or unexpectedly deleting elements.
 */
export function computeElementReflowPlan(params: {
  oldW: number;
  oldH: number;
  newW: number;
  newH: number;
  mode: PageResizeMode;
  contentBounds?: ReflowBox | null;
  safeMarginRatio?: number;
}): ReflowTransform {
  const { oldW, oldH, newW, newH, mode, contentBounds, safeMarginRatio = 0.06 } = params;
  const sOldW = Math.max(1, oldW);
  const sOldH = Math.max(1, oldH);
  const sNewW = Math.max(1, newW);
  const sNewH = Math.max(1, newH);

  if (mode === 'keep') {
    return {
      offsetX: (sNewW - sOldW) / 2,
      offsetY: (sNewH - sOldH) / 2,
      scaleFactor: 1,
    };
  }

  if (mode === 'scale') {
    const scaleFactor = Math.min(sNewW / sOldW, sNewH / sOldH);
    return {
      offsetX: (sNewW - sOldW * scaleFactor) / 2,
      offsetY: (sNewH - sOldH * scaleFactor) / 2,
      scaleFactor,
    };
  }

  // 'fit': compute bounding box around existing elements and fit inside safe margin area
  if (!contentBounds || contentBounds.width <= 0 || contentBounds.height <= 0) {
    const scaleFactor = Math.min(sNewW / sOldW, sNewH / sOldH);
    return {
      offsetX: (sNewW - sOldW * scaleFactor) / 2,
      offsetY: (sNewH - sOldH * scaleFactor) / 2,
      scaleFactor,
    };
  }

  const marginX = sNewW * safeMarginRatio;
  const marginY = sNewH * safeMarginRatio;
  const availW = Math.max(10, sNewW - marginX * 2);
  const availH = Math.max(10, sNewH - marginY * 2);
  const scaleFactor = Math.min(availW / contentBounds.width, availH / contentBounds.height);

  const scaledCenterX = (contentBounds.left + contentBounds.width / 2) * scaleFactor;
  const scaledCenterY = (contentBounds.top + contentBounds.height / 2) * scaleFactor;

  return {
    offsetX: sNewW / 2 - scaledCenterX,
    offsetY: sNewH / 2 - scaledCenterY,
    scaleFactor,
  };
}

/**
 * Computes a sharp export scale multiplier targeting 300 DPI for print while
 * staying safely within browser canvas memory limits (prevents Android OOM).
 */
export function computeSafeExportMultiplier(
  logicalW: number,
  logicalH: number,
  options?: {
    android?: boolean;
    maxDimOverride?: number;
    targetPrintWidthMm?: number;
    targetPrintHeightMm?: number;
    targetDpi?: number;
  }
): { multiplier: number; outW: number; outH: number; effectiveDpi: number } {
  const w = Math.max(1, Math.round(logicalW));
  const h = Math.max(1, Math.round(logicalH));
  const android = options?.android ?? isAndroidBrowser();
  const targetDpi = options?.targetDpi ?? 300;

  const maxDim = options?.maxDimOverride ?? (android ? 2400 : 3520);
  const maxArea = options?.maxDimOverride
    ? options.maxDimOverride * options.maxDimOverride
    : android
    ? 5_400_000
    : 11_000_000;

  // Desired raster scale from physical print dimensions at target DPI (e.g. A4 = 2480×3508 px at 300 DPI)
  let desiredScale = android ? 2400 / Math.max(w, h) : 2800 / Math.max(w, h);
  if (options?.targetPrintWidthMm && options?.targetPrintHeightMm) {
    const pxW = (options.targetPrintWidthMm / 25.4) * targetDpi;
    const pxH = (options.targetPrintHeightMm / 25.4) * targetDpi;
    desiredScale = Math.max(pxW / w, pxH / h);
  }

  const byDim = maxDim / Math.max(w, h);
  const byArea = Math.sqrt(maxArea / (w * h));
  const multiplier = Math.max(0.5, Math.min(3.5, desiredScale, byDim, byArea));

  const outW = Math.max(1, Math.round(w * multiplier));
  const outH = Math.max(1, Math.round(h * multiplier));
  const effectiveDpi =
    options?.targetPrintWidthMm && options.targetPrintWidthMm > 0
      ? Math.round((outW / options.targetPrintWidthMm) * 25.4)
      : Math.round((outW / Math.max(1, w)) * 96);

  return { multiplier, outW, outH, effectiveDpi };
}

/**
 * Computes exact PDF trim size, bleed media box, orientation, safe margin placement,
 * and effective print DPI so the entire Design Studio canvas prints accurately without clipping.
 */
export function resolveStudioPdfLayout(params: {
  canvasW: number;
  canvasH: number;
  printWidthMm: number;
  printHeightMm: number;
  options: StudioPdfOptions;
}): StudioPdfLayout {
  const { canvasW, canvasH, printWidthMm, printHeightMm, options } = params;
  const safeCanvasW = Math.max(1, canvasW);
  const safeCanvasH = Math.max(1, canvasH);
  const canvasAspect = safeCanvasW / safeCanvasH;
  const bleedMm = Math.max(0, Math.min(options.bleedMm ?? 0, 12));
  const fitToPage = options.fitToPage !== false;

  let trimWidthMm: number;
  let trimHeightMm: number;
  let orientation: 'portrait' | 'landscape';
  let marginMm: number;

  if (options.pageSize === 'canvas') {
    let pageW = Math.max(20, printWidthMm || 200);
    let pageH = Math.max(20, printHeightMm || 200);
    if (options.orientation === 'landscape' && pageH > pageW) {
      [pageW, pageH] = [pageH, pageW];
    } else if (options.orientation === 'portrait' && pageW > pageH) {
      [pageW, pageH] = [pageH, pageW];
    }
    trimWidthMm = pageW;
    trimHeightMm = pageH;
    orientation = pageW > pageH ? 'landscape' : 'portrait';
    marginMm = Math.max(0, Math.min(options.marginMm ?? 0, Math.min(trimWidthMm, trimHeightMm) * 0.2));
  } else {
    const base = STANDARD_PDF_MM[options.pageSize];
    orientation =
      options.orientation === 'auto'
        ? canvasAspect > 1.02
          ? 'landscape'
          : 'portrait'
        : options.orientation;
    trimWidthMm = orientation === 'landscape' ? base.h : base.w;
    trimHeightMm = orientation === 'landscape' ? base.w : base.h;
    marginMm = Math.max(0, Math.min(options.marginMm ?? 8, Math.min(trimWidthMm, trimHeightMm) * 0.2));
  }

  const pageWidthMm = trimWidthMm + bleedMm * 2;
  const pageHeightMm = trimHeightMm + bleedMm * 2;
  const trimOffsetX = bleedMm;
  const trimOffsetY = bleedMm;

  const availW = Math.max(10, trimWidthMm - marginMm * 2);
  const availH = Math.max(10, trimHeightMm - marginMm * 2);

  let drawW: number;
  let drawH: number;

  if (fitToPage) {
    // Expand edge-to-edge across bleed when margin is 0 and bleed is enabled
    const targetW = marginMm === 0 && bleedMm > 0 ? pageWidthMm : availW;
    const targetH = marginMm === 0 && bleedMm > 0 ? pageHeightMm : availH;
    drawW = targetW;
    drawH = drawW / canvasAspect;
    if (drawH > targetH) {
      drawH = targetH;
      drawW = drawH * canvasAspect;
    }
    // If bleeding edge-to-edge, cover the full bleed box proportionally without blank strips
    if (marginMm === 0 && bleedMm > 0) {
      drawW = targetW;
      drawH = drawW / canvasAspect;
      if (drawH < targetH) {
        drawH = targetH;
        drawW = drawH * canvasAspect;
      }
    }
  } else {
    // Actual physical size centered on page (capped only if larger than trim box? Keep centered, prevent extreme overflow)
    drawW = Math.max(10, printWidthMm || trimWidthMm);
    drawH = Math.max(10, printHeightMm || trimHeightMm);
  }

  const drawX = (pageWidthMm - drawW) / 2;
  const drawY = (pageHeightMm - drawH) / 2;

  const { effectiveDpi } = computeSafeExportMultiplier(safeCanvasW, safeCanvasH, {
    targetPrintWidthMm: drawW,
    targetPrintHeightMm: drawH,
    targetDpi: 300,
  });

  const sizeName = options.pageSize === 'canvas' ? 'Custom' : options.pageSize.toUpperCase();
  const orientName = orientation === 'landscape' ? 'Landscape' : 'Portrait';
  const bleedLabel = bleedMm > 0 ? ` + ${bleedMm}mm bleed` : '';

  return {
    trimWidthMm,
    trimHeightMm,
    pageWidthMm,
    pageHeightMm,
    bleedMm,
    marginMm,
    trimOffsetX,
    trimOffsetY,
    orientation,
    drawX,
    drawY,
    drawW,
    drawH,
    effectiveDpi,
    label:
      options.pageSize === 'canvas'
        ? `${Math.round(trimWidthMm)} × ${Math.round(trimHeightMm)} mm${bleedLabel}`
        : `${sizeName} ${orientName} (${Math.round(trimWidthMm)} × ${Math.round(trimHeightMm)} mm${bleedLabel})`,
  };
}

export function buildStudioExportFilename(
  designName: string,
  fileBase: string,
  ext: 'png' | 'svg' | 'pdf',
  pdfOptions?: StudioPdfOptions
): string {
  const base =
    (designName.trim() || fileBase || 'qr-design')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '') || 'qr-design';

  if (ext === 'pdf' && pdfOptions && pdfOptions.pageSize !== 'canvas') {
    const pageTag = pdfOptions.pageSize.toUpperCase();
    const orientTag = pdfOptions.orientation !== 'auto' ? `-${pdfOptions.orientation}` : '';
    return `${base}-${pageTag}${orientTag}.${ext}`;
  }
  return `${base}.${ext}`;
}

function isFabricTextObject(obj: FabricObject): obj is ExtendedObj {
  return obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text';
}

function hasPdfSafeStandardFont(fontFamily: string | undefined): 'helvetica' | 'times' | 'courier' | null {
  if (!fontFamily) return null;
  const primary = fontFamily.split(',')[0].replace(/["']/g, '').trim().toLowerCase();
  if (primary === 'arial' || primary === 'helvetica') return 'helvetica';
  if (primary === 'times new roman' || primary === 'times') return 'times';
  if (primary === 'courier new' || primary === 'courier') return 'courier';
  return null;
}

function isLatinPrintableOnly(text: string): boolean {
  // Standard jsPDF Type1 fonts only support WinAnsi (printable ASCII + Latin-1 accents)
  return /^[\x20-\x7E\xA0-\xFF\n\r]*$/.test(text);
}

function isRectIntersecting(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number }
): boolean {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

/**
 * Ensures every distinct font family, weight, and text string (including Bengali Unicode)
 * currently present on the Fabric canvas is loaded before rasterizing or exporting SVG.
 */
async function ensureAllStudioFontsReady(fc: StudioCanvasLike): Promise<string[]> {
  const seenKeys = new Set<string>();
  const families: string[] = [];
  const tasks: Array<Promise<void>> = [];

  for (const obj of fc.getObjects()) {
    if (obj.visible === false || !isFabricTextObject(obj)) continue;
    const fontFamily = obj.fontFamily || 'Inter, sans-serif';
    const fontWeight = obj.fontWeight ?? 400;
    const text = obj.text || '';
    families.push(fontFamily);
    const key = `${fontFamily}|${fontWeight}|${/[\u0980-\u09FF]/.test(text) ? 'bn' : 'en'}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      tasks.push(ensureFontLoaded(fontFamily, fontWeight, text));
    }
  }

  await Promise.all(tasks);

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((r) => window.setTimeout(r, 2500)),
    ]);
  }

  cache.clearFontCache();
  for (const obj of fc.getObjects()) {
    if (isFabricTextObject(obj)) {
      obj.initDimensions?.();
      obj.set('dirty', true);
    }
  }

  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    await new Promise<void>((r) => window.requestAnimationFrame(() => r()));
  }

  return families;
}

/**
 * Verifies every visible image (QR code, uploaded PNG/JPG/WebP/SVG, logos) on the canvas
 * has finished loading and decoding before rasterization.
 */
async function ensureAllStudioImagesReady(fc: StudioCanvasLike): Promise<void> {
  const imageObjs = fc
    .getObjects()
    .filter((o): o is FabricImage => o instanceof FabricImage && o.visible !== false);

  for (const imgObj of imageObjs) {
    const el = imgObj.getElement() as HTMLImageElement | HTMLCanvasElement | ImageBitmap | null;
    if (!el) continue;

    if (typeof HTMLImageElement !== 'undefined' && el instanceof HTMLImageElement) {
      if (!el.complete) {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => {
            cleanup();
            reject(new Error('An image on the canvas took too long to load.'));
          }, 8000);
          const onLoad = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error('An image on the canvas could not be loaded for export.'));
          };
          const cleanup = () => {
            window.clearTimeout(timeout);
            el.removeEventListener('load', onLoad);
            el.removeEventListener('error', onError);
          };
          el.addEventListener('load', onLoad);
          el.addEventListener('error', onError);
        });
      }

      if (el.naturalWidth === 0 || el.naturalHeight === 0) {
        if (typeof el.decode === 'function') {
          try {
            await Promise.race([
              el.decode(),
              new Promise<void>((_, rej) =>
                window.setTimeout(() => rej(new Error('Image decode timed out.')), 4000)
              ),
            ]);
          } catch {
            // Fall through to naturalWidth check
          }
        }
        if (el.naturalWidth === 0 || el.naturalHeight === 0) {
          throw new Error('One of the images on your canvas is not ready or invalid.');
        }
      } else if (typeof el.decode === 'function') {
        try {
          await Promise.race([el.decode(), new Promise<void>((r) => window.setTimeout(r, 2000))]);
        } catch {
          // Image already reports valid naturalWidth
        }
      }
    }
  }
}

/**
 * Safely renders the ENTIRE Fabric.js canvas (or a filtered subset excluding objects
 * rendered natively as vectors in PDF) to an offscreen HTMLCanvasElement WITHOUT resizing
 * the live DOM canvas.
 */
export async function renderCompleteStudioCanvas(params: {
  fc: StudioCanvasLike;
  logicalW: number;
  logicalH: number;
  canvasBg: string;
  transparent: boolean;
  forceOpaqueBackground?: boolean;
  maxDimOverride?: number;
  targetPrintWidthMm?: number;
  targetPrintHeightMm?: number;
  targetDpi?: number;
  excludeObjects?: Set<FabricObject>;
}): Promise<{ canvas: HTMLCanvasElement; outW: number; outH: number; effectiveDpi: number; families: string[] }> {
  const {
    fc,
    logicalW,
    logicalH,
    canvasBg,
    transparent,
    forceOpaqueBackground,
    maxDimOverride,
    targetPrintWidthMm,
    targetPrintHeightMm,
    targetDpi,
    excludeObjects,
  } = params;

  const interactive = isInteractiveCanvas(fc);
  const prevActive = interactive ? fc.getActiveObject() : undefined;
  if (prevActive && isFabricTextObject(prevActive) && prevActive.isEditing) {
    prevActive.exitEditing?.();
  }
  if (interactive) {
    fc.discardActiveObject();
  }

  const families = await ensureAllStudioFontsReady(fc);
  await ensureAllStudioImagesReady(fc);

  const { multiplier, outW, outH, effectiveDpi } = computeSafeExportMultiplier(logicalW, logicalH, {
    maxDimOverride,
    targetPrintWidthMm,
    targetPrintHeightMm,
    targetDpi,
  });

  const prevWidth = fc.width;
  const prevHeight = fc.height;
  const prevVp = (fc.viewportTransform ? [...fc.viewportTransform] : [1, 0, 0, 1, 0, 0]) as TMat2D;
  const prevRetina = fc.enableRetinaScaling;
  const prevBg = fc.backgroundColor;
  const prevSkipOffscreen = fc.skipOffscreen;
  const objects = fc.getObjects();
  const prevCaching = objects.map((o) => o.objectCaching);
  const prevVisible = objects.map((o) => o.visible);

  const bgHex = normalizeHex(canvasBg, '#FFFFFF');
  const drawSolidBg = !transparent || Boolean(forceOpaqueBackground);

  let rawCanvas: HTMLCanvasElement;
  try {
    objects.forEach((o) => {
      o.objectCaching = false;
      o.set('dirty', true);
      if (excludeObjects?.has(o)) {
        o.visible = false;
      }
    });

    fc.width = logicalW;
    fc.height = logicalH;
    fc.viewportTransform = [1, 0, 0, 1, 0, 0];
    fc.enableRetinaScaling = false;
    fc.skipOffscreen = false;
    fc.backgroundColor = drawSolidBg ? bgHex : '';

    rawCanvas = fc.toCanvasElement(multiplier, {
      width: logicalW,
      height: logicalH,
      left: 0,
      top: 0,
    });
  } finally {
    objects.forEach((o, i) => {
      o.objectCaching = prevCaching[i];
      o.visible = prevVisible[i];
      o.set('dirty', true);
    });
    fc.width = prevWidth;
    fc.height = prevHeight;
    fc.viewportTransform = prevVp;
    fc.enableRetinaScaling = prevRetina;
    fc.skipOffscreen = prevSkipOffscreen;
    fc.backgroundColor = prevBg;
    if (interactive) {
      if (prevActive) {
        fc.setActiveObject(prevActive);
      }
      fc.requestRenderAll();
    }
  }

  if (!rawCanvas || rawCanvas.width === 0 || rawCanvas.height === 0) {
    throw new Error('Could not render the canvas at export resolution.');
  }

  if (drawSolidBg || rawCanvas.width !== outW || rawCanvas.height !== outH) {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable for export.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (drawSolidBg) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, outW, outH);
    } else {
      ctx.clearRect(0, 0, outW, outH);
    }
    ctx.drawImage(rawCanvas, 0, 0, outW, outH);
    return { canvas: outCanvas, outW, outH, effectiveDpi, families };
  }

  return { canvas: rawCanvas, outW: rawCanvas.width, outH: rawCanvas.height, effectiveDpi, families };
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            resolve(blob);
          } else {
            reject(
              new Error(
                'Browser could not encode the canvas image. Try removing external images or reducing canvas size.'
              )
            );
          }
        },
        'image/png',
        1.0
      );
    } catch (err) {
      reject(
        err instanceof Error
          ? new Error(`Canvas export was blocked: ${err.message}`)
          : new Error('Canvas export was blocked by browser security.')
      );
    }
  });
}

function drawCropMarks(
  doc: jsPDF,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  bleedMm: number
): void {
  const len = Math.max(2, Math.min(bleedMm - 0.6, 4.5));
  const gap = Math.max(0.6, bleedMm - len);
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.15);

  // Top-left
  doc.line(trimX - gap - len, trimY, trimX - gap, trimY);
  doc.line(trimX, trimY - gap - len, trimX, trimY - gap);
  // Top-right
  doc.line(trimX + trimW + gap, trimY, trimX + trimW + gap + len, trimY);
  doc.line(trimX + trimW, trimY - gap - len, trimX + trimW, trimY - gap);
  // Bottom-left
  doc.line(trimX - gap - len, trimY + trimH, trimX - gap, trimY + trimH);
  doc.line(trimX, trimY + trimH + gap, trimX, trimY + trimH + gap + len);
  // Bottom-right
  doc.line(trimX + trimW + gap, trimY + trimH, trimX + trimW + gap + len, trimY + trimH);
  doc.line(trimX + trimW, trimY + trimH + gap, trimX + trimW, trimY + trimH + gap + len);
}

/**
 * Draws a QR object frame (background + rounded border) matching qrObjectRenderer.ts
 * directly in vector PDF coordinates, then overlays the true vector QR code inside.
 */
async function drawVectorQrObjectToPdf(params: {
  doc: jsPDF;
  obj: ExtendedObj;
  qrPayload: string;
  qrCustomization: QrCustomization;
  defaultFrame: QrFrameOptions;
  scaleX: number; // mm per logical px
  scaleY: number;
  offsetX: number; // PDF mm origin
  offsetY: number;
  pageBgHex: string;
}): Promise<void> {
  const { doc, obj, qrPayload, qrCustomization, defaultFrame, scaleX, scaleY, offsetX, offsetY, pageBgHex } = params;
  const frame = obj.qrFrame || defaultFrame;
  const rect = getLogicalObjectBounds(obj);
  const xMm = offsetX + rect.left * scaleX;
  const yMm = offsetY + rect.top * scaleY;
  const wMm = rect.width * scaleX;
  const hMm = rect.height * scaleY;
  const sizeMm = Math.min(wMm, hMm);

  const unitScale = sizeMm / 1024;
  const borderW = frame.showBorder ? Math.max(0, frame.borderWidth * unitScale) : 0;
  const pad = Math.max(0, frame.padding * unitScale);
  const radius = Math.max(0, frame.borderRadius * unitScale);
  const innerSizeMm = Math.max(2, sizeMm - (borderW + pad) * 2);

  if (frame.showBackground) {
    const bgHex = normalizeHex(frame.bgColor, '#FFFFFF');
    doc.setFillColor(bgHex);
    const half = borderW / 2;
    if (radius > 0) {
      doc.roundedRect(xMm + half, yMm + half, sizeMm - borderW, sizeMm - borderW, radius, radius, 'F');
    } else {
      doc.rect(xMm + half, yMm + half, sizeMm - borderW, sizeMm - borderW, 'F');
    }
  }

  const effectiveBg = frame.showBackground ? normalizeHex(frame.bgColor, '#FFFFFF') : pageBgHex;
  await renderVectorQrToPdf(
    doc,
    qrPayload,
    {
      ...qrCustomization,
      transparentBg: qrCustomization.transparentBg || frame.showBackground,
    },
    xMm + (sizeMm - innerSizeMm) / 2,
    yMm + (sizeMm - innerSizeMm) / 2,
    innerSizeMm,
    effectiveBg
  );

  if (frame.showBorder && borderW > 0) {
    doc.setDrawColor(normalizeHex(frame.borderColor, '#172033'));
    doc.setLineWidth(borderW);
    const half = borderW / 2;
    if (radius > 0) {
      doc.roundedRect(xMm + half, yMm + half, sizeMm - borderW, sizeMm - borderW, radius, radius, 'S');
    } else {
      doc.rect(xMm + half, yMm + half, sizeMm - borderW, sizeMm - borderW, 'S');
    }
  }
}

function getLogicalObjectBounds(obj: FabricObject): ReflowBox {
  const w = Math.abs(obj.getScaledWidth());
  const h = Math.abs(obj.getScaledHeight());
  const ox = obj.originX;
  const oy = obj.originY;
  const l = obj.left ?? 0;
  const t = obj.top ?? 0;

  let left = l;
  if (ox === 'center') left = l - w / 2;
  else if (ox === 'right') left = l - w;

  let top = t;
  if (oy === 'center') top = t - h / 2;
  else if (oy === 'bottom') top = t - h;

  return { left, top, width: w, height: h };
}

function drawVectorTextObjectToPdf(params: {
  doc: jsPDF;
  obj: ExtendedObj;
  fontName: 'helvetica' | 'times' | 'courier';
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
}): void {
  const { doc, obj, fontName, scaleX, scaleY, offsetX, offsetY } = params;
  const rawText = obj.text || '';
  if (!rawText) return;

  const isBold =
    obj.fontWeight === 'bold' ||
    (typeof obj.fontWeight === 'number' && obj.fontWeight >= 600) ||
    Number(obj.fontWeight) >= 600;
  const isItalic = obj.fontStyle === 'italic';
  const style = isBold && isItalic ? 'bolditalic' : isBold ? 'bold' : isItalic ? 'italic' : 'normal';

  const logicalFontSize = (obj.fontSize ?? 32) * Math.abs(obj.scaleY ?? 1);
  const mmFontSize = logicalFontSize * scaleY;
  const ptFontSize = (mmFontSize / 25.4) * 72;

  doc.setFont(fontName, style);
  doc.setFontSize(ptFontSize);
  doc.setTextColor(normalizeHex(typeof obj.fill === 'string' ? obj.fill : '#172033', '#172033'));

  const box = getLogicalObjectBounds(obj);
  const boxWMm = box.width * scaleX;
  const align = obj.textAlign === 'center' ? 'center' : obj.textAlign === 'right' ? 'right' : 'left';
  const xMm =
    align === 'center'
      ? offsetX + (box.left + box.width / 2) * scaleX
      : align === 'right'
      ? offsetX + (box.left + box.width) * scaleX
      : offsetX + box.left * scaleX;

  const lineHeightFactor = obj.lineHeight ?? 1.2;
  const lines = doc.splitTextToSize(rawText, Math.max(5, boxWMm + 0.5)) as string[];
  const lineStepMm = mmFontSize * lineHeightFactor;
  const startY = offsetY + box.top * scaleY + mmFontSize * 0.85;

  for (let i = 0; i < lines.length; i++) {
    doc.text(lines[i], xMm, startY + i * lineStepMm, { align });
  }
}

/** Exports the entire Design Studio canvas as a sharp, validated PNG PreparedExport. */
export async function prepareCompleteStudioPngExport(params: {
  fc: StudioCanvasLike;
  logicalW: number;
  logicalH: number;
  canvasBg: string;
  transparent: boolean;
  designName: string;
  fileBase: string;
}): Promise<PreparedExport> {
  const { canvas, outW, outH } = await renderCompleteStudioCanvas({
    fc: params.fc,
    logicalW: params.logicalW,
    logicalH: params.logicalH,
    canvasBg: params.canvasBg,
    transparent: params.transparent,
    forceOpaqueBackground: false,
  });

  const blob = await canvasToPngBlob(canvas);
  const filename = buildStudioExportFilename(params.designName, params.fileBase, 'png');
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'image/png',
    kind: 'png',
    dimensionsLabel: `${outW} × ${outH} px`,
  });
}

/** Exports the entire Design Studio canvas as a valid vector SVG PreparedExport. */
export async function prepareCompleteStudioSvgExport(params: {
  fc: StudioCanvasLike;
  logicalW: number;
  logicalH: number;
  canvasBg: string;
  transparent: boolean;
  designName: string;
  fileBase: string;
}): Promise<PreparedExport> {
  const { fc, logicalW, logicalH, canvasBg, transparent, designName, fileBase } = params;

  const interactive = isInteractiveCanvas(fc);
  const prevActive = interactive ? fc.getActiveObject() : undefined;
  if (prevActive && isFabricTextObject(prevActive) && prevActive.isEditing) {
    prevActive.exitEditing?.();
  }
  if (interactive) {
    fc.discardActiveObject();
  }

  const families = await ensureAllStudioFontsReady(fc);
  await ensureAllStudioImagesReady(fc);

  const prevWidth = fc.width;
  const prevHeight = fc.height;
  const prevVp = (fc.viewportTransform ? [...fc.viewportTransform] : [1, 0, 0, 1, 0, 0]) as TMat2D;
  const prevBg = fc.backgroundColor;

  let rawSvg = '';
  try {
    fc.width = logicalW;
    fc.height = logicalH;
    fc.viewportTransform = [1, 0, 0, 1, 0, 0];
    fc.backgroundColor = transparent ? '' : normalizeHex(canvasBg, '#FFFFFF');
    rawSvg = fc.toSVG({
      width: `${logicalW}`,
      height: `${logicalH}`,
      viewBox: { x: 0, y: 0, width: logicalW, height: logicalH },
    });
  } finally {
    fc.width = prevWidth;
    fc.height = prevHeight;
    fc.viewportTransform = prevVp;
    fc.backgroundColor = prevBg;
    if (interactive) {
      if (prevActive) fc.setActiveObject(prevActive);
      fc.requestRenderAll();
    }
  }

  if (!rawSvg || !rawSvg.includes('<svg')) {
    throw new Error('Could not generate valid SVG markup from the canvas.');
  }

  const svgStr = embedFontImportsInSvg(rawSvg, families);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const filename = buildStudioExportFilename(designName, fileBase, 'svg');
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'image/svg+xml;charset=utf-8',
    kind: 'svg',
    dimensionsLabel: `Vector SVG (${logicalW} × ${logicalH})`,
  });
}

/**
 * Exports the entire Design Studio canvas to a sharp, print-ready, validated PDF document
 * supporting A4, A5, A3, US Letter, or exact canvas size in Portrait or Landscape,
 * margins, optional bleed + crop marks, background printing toggle, 300 DPI raster target,
 * and true vector QR code + standard Latin text overlays when safe.
 */
export async function prepareCompleteStudioPdfExport(params: {
  fc: StudioCanvasLike;
  logicalW: number;
  logicalH: number;
  printWidthMm: number;
  printHeightMm: number;
  canvasBg: string;
  transparent: boolean;
  designName: string;
  fileBase: string;
  pdfOptions: StudioPdfOptions;
  qrPayload?: string;
  qrCustomization?: QrCustomization;
  qrFrame?: QrFrameOptions;
}): Promise<PreparedExport> {
  const { fc, logicalW, logicalH, printWidthMm, printHeightMm, canvasBg, transparent, pdfOptions } = params;
  const printBackground = pdfOptions.printBackground !== false;
  const preserveVectors = pdfOptions.preserveVectors !== false;
  const effectiveTransparent = transparent || !printBackground;

  const layout = resolveStudioPdfLayout({
    canvasW: logicalW,
    canvasH: logicalH,
    printWidthMm,
    printHeightMm,
    options: pdfOptions,
  });

  // Identify unoccluded objects eligible for infinitely crisp vector overlay in PDF
  const objects = fc.getObjects() as ExtendedObj[];
  const vectorQrObjs: ExtendedObj[] = [];
  const vectorTextObjs: Array<{ obj: ExtendedObj; fontName: 'helvetica' | 'times' | 'courier' }> = [];
  const excludeObjects = new Set<FabricObject>();

  if (preserveVectors) {
    const canVectorQr = Boolean(params.qrPayload && params.qrCustomization && params.qrFrame);

    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      if (obj.visible === false) continue;

      const angle = Math.abs((obj.angle ?? 0) % 360);
      const isUnrotated = angle < 0.5 || angle > 359.5;
      const isOpaque = (obj.opacity ?? 1) >= 0.99;
      const isUnflipped = !obj.flipX && !obj.flipY;
      if (!isUnrotated || !isOpaque || !isUnflipped) continue;

      const myBox = getLogicalObjectBounds(obj);
      const hasOverlapAbove = objects.slice(i + 1).some((upper) => {
        if (upper.visible === false) return false;
        return isRectIntersecting(myBox, getLogicalObjectBounds(upper));
      });
      if (hasOverlapAbove) continue;

      if (canVectorQr && obj.customKind === 'qr') {
        const aspect = Math.abs(myBox.width / Math.max(1, myBox.height) - 1);
        if (aspect < 0.03) {
          vectorQrObjs.push(obj);
          excludeObjects.add(obj);
        }
      } else if (isFabricTextObject(obj)) {
        const stdFont = hasPdfSafeStandardFont(obj.fontFamily);
        const text = obj.text || '';
        const noExtraStyling =
          !obj.underline &&
          !obj.textBackgroundColor &&
          Math.abs(obj.charSpacing ?? 0) < 1 &&
          isLatinPrintableOnly(text);
        if (stdFont && noExtraStyling) {
          vectorTextObjs.push({ obj, fontName: stdFont });
          excludeObjects.add(obj);
        }
      }
    }
  }

  // Render base canvas at up to 300 DPI (excluding elements drawn directly as PDF vectors)
  const { canvas, effectiveDpi } = await renderCompleteStudioCanvas({
    fc,
    logicalW,
    logicalH,
    canvasBg: printBackground ? canvasBg : '#FFFFFF',
    transparent: effectiveTransparent,
    forceOpaqueBackground: true,
    targetPrintWidthMm: layout.drawW,
    targetPrintHeightMm: layout.drawH,
    targetDpi: 300,
    excludeObjects: excludeObjects.size > 0 ? excludeObjects : undefined,
  });

  const pngBlob = await canvasToPngBlob(canvas);
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  if (pngBytes.byteLength === 0) {
    throw new Error('Could not prepare image data for PDF.');
  }

  const doc = new jsPDF({
    orientation: layout.orientation,
    unit: 'mm',
    format: [layout.pageWidthMm, layout.pageHeightMm],
    compress: true,
  });

  const pageBgHex =
    printBackground && !transparent && (pdfOptions.pageSize === 'canvas' || (layout.marginMm === 0 && layout.bleedMm > 0))
      ? normalizeHex(canvasBg, '#FFFFFF')
      : '#FFFFFF';
  doc.setFillColor(pageBgHex);
  doc.rect(0, 0, layout.pageWidthMm, layout.pageHeightMm, 'F');

  doc.addImage(
    pngBytes,
    'PNG',
    layout.drawX,
    layout.drawY,
    layout.drawW,
    layout.drawH,
    undefined,
    'FAST'
  );

  // Overlay true vector text and vector QR codes at exact PDF coordinates
  const scaleX = layout.drawW / Math.max(1, logicalW);
  const scaleY = layout.drawH / Math.max(1, logicalH);
  const canvasEffectiveBg = printBackground && !transparent ? normalizeHex(canvasBg, '#FFFFFF') : '#FFFFFF';

  for (const item of vectorTextObjs) {
    drawVectorTextObjectToPdf({
      doc,
      obj: item.obj,
      fontName: item.fontName,
      scaleX,
      scaleY,
      offsetX: layout.drawX,
      offsetY: layout.drawY,
    });
  }

  if (params.qrPayload && params.qrCustomization && params.qrFrame) {
    for (const qrObj of vectorQrObjs) {
      await drawVectorQrObjectToPdf({
        doc,
        obj: qrObj,
        qrPayload: params.qrPayload,
        qrCustomization: params.qrCustomization,
        defaultFrame: params.qrFrame,
        scaleX,
        scaleY,
        offsetX: layout.drawX,
        offsetY: layout.drawY,
        pageBgHex: canvasEffectiveBg,
      });
    }
  }

  // Optional crop/trim marks for print shops when bleed is enabled
  if (layout.bleedMm > 0 && pdfOptions.showCropMarks !== false) {
    drawCropMarks(
      doc,
      layout.trimOffsetX,
      layout.trimOffsetY,
      layout.trimWidthMm,
      layout.trimHeightMm,
      layout.bleedMm
    );
  }

  const blob = doc.output('blob');
  await assertValidPdfBlob(blob);

  const filename = buildStudioExportFilename(
    params.designName,
    params.fileBase,
    'pdf',
    pdfOptions
  );

  const vectorTag = vectorQrObjs.length > 0 ? ' · Vector QR' : '';
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'application/pdf',
    kind: 'pdf',
    dimensionsLabel: `${layout.label} · ${effectiveDpi} DPI${vectorTag}`,
  });
}

/**
 * Generates a high-resolution PNG data URL of the complete canvas for browser printing.
 */
export async function renderCompleteStudioPrintDataUrl(params: {
  fc: StudioCanvasLike;
  logicalW: number;
  logicalH: number;
  canvasBg: string;
  transparent: boolean;
  printBackground?: boolean;
}): Promise<string> {
  const showBg = params.printBackground !== false && !params.transparent;
  const { canvas } = await renderCompleteStudioCanvas({
    fc: params.fc,
    logicalW: params.logicalW,
    logicalH: params.logicalH,
    canvasBg: showBg ? params.canvasBg : '#FFFFFF',
    transparent: !showBg,
    forceOpaqueBackground: true,
    maxDimOverride: 2200,
  });
  return canvas.toDataURL('image/png', 1.0);
}

/** Generates a lightweight preview thumbnail of the complete canvas for the Print Preview dialog & main Preview card. */
export async function renderCompleteStudioPrintPreviewDataUrl(params: {
  fc: StudioCanvasLike;
  logicalW: number;
  logicalH: number;
  canvasBg: string;
  transparent: boolean;
  printBackground: boolean;
  maxDimOverride?: number;
}): Promise<string> {
  const showBg = params.printBackground && !params.transparent;
  const { canvas } = await renderCompleteStudioCanvas({
    fc: params.fc,
    logicalW: params.logicalW,
    logicalH: params.logicalH,
    canvasBg: showBg ? params.canvasBg : '#FFFFFF',
    transparent: !showBg,
    forceOpaqueBackground: true,
    maxDimOverride: params.maxDimOverride ?? 640,
  });
  return canvas.toDataURL('image/png', 0.9);
}

/** Maps a SharedDesignDocument's printSettings directly to StudioPdfOptions. */
export function buildStudioPdfOptionsFromDoc(doc: SharedDesignDocument): StudioPdfOptions {
  return {
    pageSize: doc.printSettings.pdfPageSize,
    orientation: doc.printSettings.pdfOrientation,
    marginMm: doc.printSettings.marginMm,
    bleedMm: doc.printSettings.bleedMm,
    showCropMarks: doc.printSettings.showCropMarks,
    printBackground: doc.printSettings.printBackground,
    fitToPage: doc.printSettings.fitToPage,
    preserveVectors: doc.printSettings.preserveVectors,
  };
}

/**
 * Refreshes every `customKind === 'qr'` FabricImage on a canvas in-place using
 * the latest live QR payload, customization, and frame while preserving exact
 * position, scale, rotation, opacity, and layer stacking order.
 */
export async function refreshQrObjectsOnCanvas(
  fc: StudioCanvasLike,
  qrPayload: string,
  qrCustomization: QrCustomization,
  defaultFrame: QrFrameOptions
): Promise<number> {
  if (!qrPayload) return 0;
  const qrObjs = (fc.getObjects() as ExtendedObj[]).filter((o) => o.customKind === 'qr');
  if (qrObjs.length === 0) return 0;

  let refreshed = 0;
  for (const obj of qrObjs) {
    if (obj instanceof FabricImage) {
      const extObj = obj as ExtendedObj;
      const frame = extObj.qrFrame || defaultFrame;
      const dataUrl = await renderQrObjectDataUrl(qrPayload, qrCustomization, frame, 1024);
      const prevW = obj.getScaledWidth();
      const prevH = obj.getScaledHeight();
      await obj.setSrc(
        dataUrl,
        shouldUseAnonymousCors(dataUrl) ? { crossOrigin: 'anonymous' } : undefined
      );
      obj.set({
        scaleX: prevW / (obj.width || 1024),
        scaleY: prevH / (obj.height || 1024),
      });
      extObj.qrFrame = { ...frame };
      obj.setCoords();
      refreshed += 1;
    }
  }
  return refreshed;
}

/**
 * Hydrates a headless Fabric StaticCanvas from a SharedDesignDocument's serialized
 * JSON, keeps QR layers synced with the live payload & customization, invokes `fn`,
 * and disposes the temporary canvas cleanly.
 */
async function withHydratedSharedCanvas<T>(params: {
  doc: SharedDesignDocument;
  qrPayload?: string;
  qrCustomization?: QrCustomization;
  fn: (fc: StaticCanvas) => Promise<T>;
}): Promise<T> {
  const { doc, qrPayload, qrCustomization, fn } = params;
  if (!doc.canvasJson) {
    throw new Error('No Design Studio canvas data is available yet.');
  }

  const parsed = JSON.parse(doc.canvasJson);
  const fc = new StaticCanvas(undefined, {
    width: doc.width,
    height: doc.height,
    backgroundColor: doc.transparentBg ? '' : normalizeHex(doc.backgroundColor, '#FFFFFF'),
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  });

  try {
    await fc.loadFromJSON(parsed);
    fc.backgroundColor = doc.transparentBg ? '' : normalizeHex(doc.backgroundColor, '#FFFFFF');
    if (qrPayload && qrCustomization) {
      await refreshQrObjectsOnCanvas(fc, qrPayload, qrCustomization, doc.qrFrame);
    }
    return await fn(fc);
  } finally {
    await fc.dispose();
  }
}

/**
 * Single unified entry point for exporting a SharedDesignDocument as PNG, SVG, or PDF
 * through the exact same Design Studio export engine.
 */
export async function exportSharedDesignDocument(params: {
  doc: SharedDesignDocument;
  format: 'png' | 'svg' | 'pdf';
  fileBase: string;
  qrPayload?: string;
  qrCustomization?: QrCustomization;
  pdfOptionsOverride?: Partial<StudioPdfOptions>;
}): Promise<PreparedExport> {
  const { doc, format, fileBase, qrPayload, qrCustomization, pdfOptionsOverride } = params;
  return withHydratedSharedCanvas({
    doc,
    qrPayload,
    qrCustomization,
    fn: async (fc) => {
      if (format === 'png') {
        return prepareCompleteStudioPngExport({
          fc,
          logicalW: doc.width,
          logicalH: doc.height,
          canvasBg: doc.backgroundColor,
          transparent: doc.transparentBg,
          designName: doc.designName,
          fileBase,
        });
      }
      if (format === 'svg') {
        return prepareCompleteStudioSvgExport({
          fc,
          logicalW: doc.width,
          logicalH: doc.height,
          canvasBg: doc.backgroundColor,
          transparent: doc.transparentBg,
          designName: doc.designName,
          fileBase,
        });
      }
      const pdfOptions: StudioPdfOptions = {
        ...buildStudioPdfOptionsFromDoc(doc),
        ...pdfOptionsOverride,
      };
      return prepareCompleteStudioPdfExport({
        fc,
        logicalW: doc.width,
        logicalH: doc.height,
        printWidthMm: doc.widthMm,
        printHeightMm: doc.heightMm,
        canvasBg: doc.backgroundColor,
        transparent: doc.transparentBg,
        designName: doc.designName,
        fileBase,
        pdfOptions,
        qrPayload,
        qrCustomization,
        qrFrame: doc.qrFrame,
      });
    },
  });
}

/**
 * Re-renders a fresh preview thumbnail of the shared design document (for example,
 * when the user changes QR URL or colors on the main page while a Studio design is active).
 */
export async function renderSharedDesignPreviewUrl(params: {
  doc: SharedDesignDocument;
  qrPayload?: string;
  qrCustomization?: QrCustomization;
  maxDimOverride?: number;
}): Promise<string> {
  const { doc, qrPayload, qrCustomization, maxDimOverride = 720 } = params;
  return withHydratedSharedCanvas({
    doc,
    qrPayload,
    qrCustomization,
    fn: (fc) =>
      renderCompleteStudioPrintPreviewDataUrl({
        fc,
        logicalW: doc.width,
        logicalH: doc.height,
        canvasBg: doc.backgroundColor,
        transparent: doc.transparentBg,
        printBackground: true,
        maxDimOverride,
      }),
  });
}

