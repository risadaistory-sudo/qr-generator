import { jsPDF } from 'jspdf';
import {
  QrCustomization,
  QrFinderStyle,
  QrGradientDirection,
  QrLogoShape,
  QrLogoTone,
} from '../types/qr';
import {
  buildStudioTemplate,
  getPageDimensionsMm,
  StudioDesignState,
  StudioImageElement,
  StudioQrElement,
  StudioTextElement,
} from '../types/studio';
import {
  clampLogoOffset,
  clampLogoSizeRatio,
  getGradientT,
  getQrMatrix,
  interpolateHexColor,
  isInAlignmentPattern,
  isInFinderPattern,
  isModuleInLogoCutout,
  resolveFinderStyle,
  resolveModuleStyle,
} from './qrExport';
import {
  assertValidPdfBlob,
  createPreparedExport,
  PreparedExport,
} from './downloadManager';
import { normalizeHex } from './qrPayload';

export type QuickPdfPageSize = 'a4' | 'a5' | 'letter' | 'square';

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = normalizeHex(hex, '#172033').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function setPdfFillHex(doc: jsPDF, hex: string): void {
  const [r, g, b] = hexToRgbTuple(hex);
  doc.setFillColor(r, g, b);
}

function setPdfTextHex(doc: jsPDF, hex: string): void {
  const [r, g, b] = hexToRgbTuple(hex);
  doc.setTextColor(r, g, b);
}

/**
 * Rasterizes SVG/WebP (or tone-filtered uploads) to high-DPI PNG data URLs
 * because jsPDF.addImage expects PNG/JPEG. Never sets crossOrigin on data: URLs.
 */
async function ensureRasterImageForPdf(
  dataUrl: string,
  targetPx = 900,
  toneFilter?: 'black' | 'white'
): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' }> {
  if (!toneFilter) {
    if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
      return { dataUrl, format: 'JPEG' };
    }
    if (dataUrl.startsWith('data:image/png')) {
      return { dataUrl, format: 'PNG' };
    }
  }
  if (typeof document === 'undefined') {
    return { dataUrl, format: 'PNG' };
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(dataUrl)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      const natW = img.naturalWidth || img.width || targetPx;
      const natH = img.naturalHeight || img.height || targetPx;
      const ratio = natW > 0 && natH > 0 ? natW / natH : 1;
      const w = ratio >= 1 ? targetPx : Math.max(1, Math.round(targetPx * ratio));
      const h = ratio >= 1 ? Math.max(1, Math.round(targetPx / ratio)) : targetPx;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable for image conversion.'));
        return;
      }
      if (toneFilter === 'black') {
        ctx.filter = 'grayscale(1) contrast(1.6) brightness(0.7)';
      } else if (toneFilter === 'white') {
        ctx.filter = 'grayscale(1) invert(1) contrast(1.3)';
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      resolve({ dataUrl: canvas.toDataURL('image/png', 1.0), format: 'PNG' });
    };
    img.onerror = () => reject(new Error('Could not decode image for PDF export.'));
    img.src = dataUrl;
  });
}

function drawVectorFinderPdf(
  doc: jsPDF,
  ox: number,
  oy: number,
  m: number,
  eyeStyle: Exclude<QrFinderStyle, 'auto'>,
  fillHex: string,
  cutoutHex: string
): void {
  const outer = m * 7;
  const middle = m * 5;
  const inner = m * 3;

  const drawBox = (
    x: number,
    y: number,
    size: number,
    colorHex: string,
    kind: 'outer' | 'mid' | 'inner'
  ) => {
    setPdfFillHex(doc, colorHex);
    if (eyeStyle === 'square') {
      doc.rect(x, y, size, size, 'F');
    } else if (eyeStyle === 'rounded') {
      const r = kind === 'outer' ? m * 1.55 : kind === 'mid' ? m * 1.05 : m * 0.7;
      doc.roundedRect(x, y, size, size, r, r, 'F');
    } else if (eyeStyle === 'circle') {
      doc.circle(x + size / 2, y + size / 2, size / 2, 'F');
    } else {
      // Leaf finder: vector path with rounded TL & BR corners using cubic bezier approximation
      const r = kind === 'outer' ? m * 2.2 : kind === 'mid' ? m * 1.45 : m * 0.95;
      const k = r * 0.55228475;
      doc.lines(
        [
          [size - r, 0],
          [0, size - r],
          [0, k, -r + k, r, -r, r],
          [-(size - r), 0],
          [0, -(size - r)],
          [0, -k, r - k, -r, r, -r],
        ],
        x + r,
        y,
        [1, 1],
        'F',
        true
      );
    }
  };

  drawBox(ox, oy, outer, fillHex, 'outer');
  drawBox(ox + m, oy + m, middle, cutoutHex, 'mid');
  drawBox(ox + m * 2, oy + m * 2, inner, fillHex, 'inner');
}

function drawVectorDiamondPdf(doc: jsPDF, x: number, y: number, m: number): void {
  const cx = x + m / 2;
  const cy = y + m / 2;
  const half = m * 0.51;
  const bevel = m * 0.14;
  // Relative vertices tracing the geometric chamfered octagon/diamond
  const p0x = cx - bevel;
  const p0y = cy - half;
  const pts: Array<[number, number]> = [
    [bevel * 2, 0],
    [half - bevel, half - bevel],
    [0, bevel * 2],
    [-(half - bevel), half - bevel],
    [-bevel * 2, 0],
    [-(half - bevel), -(half - bevel)],
    [0, -bevel * 2],
  ];
  doc.lines(pts, p0x, p0y, [1, 1], 'F', true);
}

export async function renderVectorQrToPdf(
  doc: jsPDF,
  payload: string,
  customization: QrCustomization,
  xMm: number,
  yMm: number,
  sizeMm: number,
  pageBgHex: string
): Promise<void> {
  const dark1 = normalizeHex(customization.fgColor, '#172033');
  const dark2 = normalizeHex(customization.gradientColor2 || '#2563EB', '#2563EB');
  const useGradient = Boolean(customization.useGradient);
  const direction: QrGradientDirection = customization.gradientDirection || 'diagonal';
  const transparentBg = Boolean(customization.transparentBg);
  const light = normalizeHex(customization.bgColor, '#FFFFFF');
  const cutoutHex = transparentBg ? normalizeHex(pageBgHex, '#FFFFFF') : light;
  const margin = Math.max(1, Math.min(customization.margin, 8));
  const style = resolveModuleStyle(customization.moduleStyle);
  const eyeStyle = resolveFinderStyle(customization.finderStyle, style);
  const hasLogo = Boolean(customization.logoDataUrl);
  const logoSizeRatio = clampLogoSizeRatio(customization.logoSizeRatio);
  const logoShape: QrLogoShape = customization.logoShape || 'rounded';
  const logoOffsetX = clampLogoOffset(customization.logoOffsetX);
  const logoOffsetY = clampLogoOffset(customization.logoOffsetY);
  const logoBgHex = customization.logoBgColor ? normalizeHex(customization.logoBgColor, cutoutHex) : cutoutHex;

  const matrix = getQrMatrix(payload, customization.errorCorrectionLevel);
  const totalModules = matrix.size + margin * 2;
  const m = sizeMm / totalModules;

  if (!transparentBg) {
    setPdfFillHex(doc, light);
    doc.rect(xMm, yMm, sizeMm, sizeMm, 'F');
  }

  const colorAt = (col: number, row: number): string => {
    if (!useGradient) return dark1;
    const tx = (margin + col + 0.5) / totalModules;
    const ty = (margin + row + 0.5) / totalModules;
    return interpolateHexColor(dark1, dark2, getGradientT(tx, ty, direction));
  };

  // Three finder eyes
  drawVectorFinderPdf(doc, xMm + margin * m, yMm + margin * m, m, eyeStyle, colorAt(3, 3), cutoutHex);
  drawVectorFinderPdf(
    doc,
    xMm + (margin + matrix.size - 7) * m,
    yMm + margin * m,
    m,
    eyeStyle,
    colorAt(matrix.size - 4, 3),
    cutoutHex
  );
  drawVectorFinderPdf(
    doc,
    xMm + margin * m,
    yMm + (margin + matrix.size - 7) * m,
    m,
    eyeStyle,
    colorAt(3, matrix.size - 4),
    cutoutHex
  );

  // Data modules drawn as true vector PDF paths
  for (let row = 0; row < matrix.size; row++) {
    for (let col = 0; col < matrix.size; col++) {
      if (isInFinderPattern(row, col, matrix.size)) continue;
      if (!matrix.data[row * matrix.size + col]) continue;
      if (
        isModuleInLogoCutout(
          row,
          col,
          matrix,
          margin,
          totalModules,
          hasLogo,
          logoSizeRatio,
          logoOffsetX,
          logoOffsetY,
          logoShape
        )
      ) {
        continue;
      }

      setPdfFillHex(doc, colorAt(col, row));
      const mx = xMm + (margin + col) * m;
      const my = yMm + (margin + row) * m;

      if (style === 'square' || isInAlignmentPattern(row, col, matrix.size)) {
        doc.rect(mx, my, m + 0.04, m + 0.04, 'F');
      } else if (style === 'rounded') {
        const pad = m * 0.05;
        const s = m * 0.9;
        doc.roundedRect(mx + pad, my + pad, s, s, s * 0.36, s * 0.36, 'F');
      } else if (style === 'dots') {
        doc.circle(mx + m / 2, my + m / 2, m * 0.48, 'F');
      } else if (style === 'modern') {
        drawVectorDiamondPdf(doc, mx, my, m);
      }
    }
  }

  // Optional center logo
  if (customization.logoDataUrl) {
    try {
      const logoTone: QrLogoTone = customization.logoTone || 'original';
      const toneFilter =
        customization.logoSource !== 'library' && (logoTone === 'black' || logoTone === 'white')
          ? logoTone
          : undefined;
      const converted = await ensureRasterImageForPdf(customization.logoDataUrl, 900, toneFilter);
      const logoDim = sizeMm * logoSizeRatio;
      const pad = Math.max(m * 0.85, logoDim * 0.18);
      const boxDim = logoDim + pad * 2;
      const centerX = xMm + sizeMm * (0.5 + logoOffsetX);
      const centerY = yMm + sizeMm * (0.5 + logoOffsetY);
      const boxX = centerX - boxDim / 2;
      const boxY = centerY - boxDim / 2;

      setPdfFillHex(doc, logoBgHex);
      if (logoShape === 'circle') {
        doc.circle(centerX, centerY, boxDim / 2, 'F');
      } else if (logoShape === 'square') {
        const r = boxDim * 0.04;
        doc.roundedRect(boxX, boxY, boxDim, boxDim, r, r, 'F');
      } else {
        const r = boxDim * 0.2;
        doc.roundedRect(boxX, boxY, boxDim, boxDim, r, r, 'F');
      }

      // Preserve aspect ratio cleanly inside the logo box
      let ratio = 1;
      try {
        const props = doc.getImageProperties(converted.dataUrl);
        if (props.width > 0 && props.height > 0) ratio = props.width / props.height;
      } catch {
        ratio = 1;
      }
      const drawW = ratio >= 1 ? logoDim : logoDim * ratio;
      const drawH = ratio >= 1 ? logoDim / ratio : logoDim;
      doc.addImage(
        converted.dataUrl,
        converted.format,
        centerX - drawW / 2,
        centerY - drawH / 2,
        drawW,
        drawH
      );
    } catch {
      // Leave crisp vector QR intact if logo fails conversion
    }
  }
}

/** Renders non-Latin-1 Unicode text (e.g., Bengali) via high-DPI Canvas so PDFs never show garbled glyphs. */
function renderUnicodeTextViaCanvas(doc: jsPDF, el: StudioTextElement): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const pxPerMm = 12;
    const widthPx = Math.max(120, Math.round(el.widthMm * pxPerMm));
    const fontPx = Math.round(el.fontSizePt * 0.352778 * pxPerMm);
    const lineHeightPx = Math.round(fontPx * (el.lineHeight || 1.35));

    const measure = document.createElement('canvas');
    const mctx = measure.getContext('2d');
    if (!mctx) return false;
    const fontStr = `${el.fontWeight >= 600 ? 700 : 400} ${fontPx}px "Inter", "Noto Sans Bengali", sans-serif`;
    mctx.font = fontStr;

    const words = el.text.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (mctx.measureText(test).width > widthPx && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const padY = Math.round(fontPx * 0.35);
    const heightPx = Math.max(fontPx + padY * 2, lines.length * lineHeightPx + padY * 2);
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    ctx.font = fontStr;
    ctx.fillStyle = el.color;
    ctx.textBaseline = 'top';
    ctx.textAlign = el.align;
    const tx = el.align === 'center' ? widthPx / 2 : el.align === 'right' ? widthPx : 0;
    lines.forEach((line, i) => ctx.fillText(line, tx, padY + i * lineHeightPx));

    doc.addImage(
      canvas.toDataURL('image/png', 1.0),
      'PNG',
      el.xMm,
      el.yMm,
      el.widthMm,
      heightPx / pxPerMm
    );
    return true;
  } catch {
    return false;
  }
}

function renderSelectableTextToPdf(doc: jsPDF, el: StudioTextElement): void {
  if (!el.text.trim()) return;
  // Built-in jsPDF PDF fonts only support Latin-1; use shaped Canvas fallback for Bengali/Unicode.
  if (/[^\x00-\xFF]/.test(el.text) && renderUnicodeTextViaCanvas(doc, el)) {
    return;
  }

  const pdfWeight = el.fontWeight >= 600 ? 'bold' : 'normal';
  doc.setFont(el.fontFamily, pdfWeight);
  doc.setFontSize(el.fontSizePt);
  setPdfTextHex(doc, el.color);

  const lines = doc.splitTextToSize(el.text, Math.max(10, el.widthMm)) as string[];
  const fontMm = el.fontSizePt * 0.352778;
  const lineStepMm = fontMm * (el.lineHeight || 1.3);
  const firstBaselineY = el.yMm + fontMm * 0.82;

  let anchorX = el.xMm;
  if (el.align === 'center') anchorX = el.xMm + el.widthMm / 2;
  if (el.align === 'right') anchorX = el.xMm + el.widthMm;

  lines.forEach((line, index) => {
    doc.text(line, anchorX, firstBaselineY + index * lineStepMm, {
      align: el.align,
    });
  });
}

async function renderImageToPdf(doc: jsPDF, el: StudioImageElement): Promise<void> {
  try {
    const converted = await ensureRasterImageForPdf(el.src, 1200);
    const heightMm = el.widthMm / (el.aspectRatio || 1);
    doc.addImage(converted.dataUrl, converted.format, el.xMm, el.yMm, el.widthMm, heightMm);
  } catch {
    // Skip unreadable image rather than aborting entire PDF export
  }
}

export async function buildStudioPdfDocument(
  design: StudioDesignState,
  payload: string,
  customization: QrCustomization
): Promise<{ doc: jsPDF; dims: { width: number; height: number } }> {
  const dims = getPageDimensionsMm(design.page);
  const orientation = dims.width > dims.height ? 'landscape' : 'portrait';
  const format: [number, number] = [dims.width, dims.height];

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format,
    compress: true,
  });

  // Page background
  const pageBg = normalizeHex(design.page.backgroundColor, '#FFFFFF');
  if (pageBg !== '#FFFFFF') {
    setPdfFillHex(doc, pageBg);
    doc.rect(0, 0, dims.width, dims.height, 'F');
  }

  // Render elements sorted by layer order
  const sorted = [...design.elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const el of sorted) {
    if (el.kind === 'image') {
      await renderImageToPdf(doc, el);
    } else if (el.kind === 'qr') {
      const qrEl = el as StudioQrElement;
      await renderVectorQrToPdf(
        doc,
        payload,
        customization,
        qrEl.xMm,
        qrEl.yMm,
        qrEl.widthMm,
        pageBg
      );
    } else if (el.kind === 'text') {
      renderSelectableTextToPdf(doc, el as StudioTextElement);
    }
  }

  return { doc, dims };
}

export async function prepareStudioPdfExport(
  design: StudioDesignState,
  payload: string,
  customization: QrCustomization,
  fileBase: string
): Promise<PreparedExport> {
  const { doc, dims } = await buildStudioPdfDocument(design, payload, customization);
  const sizeTag =
    design.page.preset === 'custom'
      ? `${Math.round(dims.width)}x${Math.round(dims.height)}mm`
      : design.page.preset.toUpperCase();
  const cleanBase =
    (fileBase || 'QR-Code').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'QR-Code';
  const filename = `${cleanBase}-${sizeTag}.pdf`;

  const blob = doc.output('blob');
  await assertValidPdfBlob(blob);
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'application/pdf',
    kind: 'pdf',
    dimensionsLabel: `${Math.round(dims.width)} × ${Math.round(dims.height)} mm`,
  });
}

export async function buildQuickQrPdfDocument(
  payload: string,
  customization: QrCustomization,
  label: string,
  displayText: string,
  pageSize: QuickPdfPageSize = 'a4'
): Promise<{ doc: jsPDF; filename: string; dimsLabel: string }> {
  if (pageSize === 'square') {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [120, 120],
      compress: true,
    });
    const bgHex = customization.transparentBg
      ? '#FFFFFF'
      : normalizeHex(customization.bgColor, '#FFFFFF');
    if (bgHex !== '#FFFFFF') {
      setPdfFillHex(doc, bgHex);
      doc.rect(0, 0, 120, 120, 'F');
    }
    await renderVectorQrToPdf(doc, payload, customization, 10, 10, 100, bgHex);
    return { doc, filename: 'QR-Code-Square.pdf', dimsLabel: '120 × 120 mm' };
  }

  const defaultDesign = buildStudioTemplate(
    'minimal',
    {
      preset: pageSize,
      orientation: 'portrait',
      customWidthMm: 210,
      customHeightMm: 297,
      marginMm: pageSize === 'a5' ? 14 : 18,
      backgroundColor: '#FFFFFF',
    },
    label || 'Scan Me',
    displayText
  );
  const { doc, dims } = await buildStudioPdfDocument(defaultDesign, payload, customization);
  const tag = pageSize.toUpperCase();
  return {
    doc,
    filename: `QR-Code-${tag}.pdf`,
    dimsLabel: `${Math.round(dims.width)} × ${Math.round(dims.height)} mm`,
  };
}

export async function prepareQuickQrPdfExport(
  payload: string,
  customization: QrCustomization,
  label: string,
  displayText: string,
  fileBase: string,
  pageSize: QuickPdfPageSize = 'a4'
): Promise<PreparedExport> {
  const { doc, dimsLabel } = await buildQuickQrPdfDocument(
    payload,
    customization,
    label,
    displayText,
    pageSize
  );
  const cleanBase = (fileBase || 'QR-Code')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const tag = pageSize === 'square' ? 'Square' : pageSize.toUpperCase();
  const filename =
    cleanBase && cleanBase !== 'qr-url'
      ? `QR-Code-${cleanBase}-${tag}.pdf`
      : `QR-Code-${tag}.pdf`;

  const blob = doc.output('blob');
  await assertValidPdfBlob(blob);
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'application/pdf',
    kind: 'pdf',
    dimensionsLabel: dimsLabel,
  });
}
