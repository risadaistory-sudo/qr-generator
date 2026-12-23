import QRCode from 'qrcode';
import {
  QrCustomization,
  QrFinderStyle,
  QrGradientDirection,
  QrLogoShape,
  QrLogoTone,
  QrModuleStyle,
} from '../types/qr';
import { normalizeHex } from './qrPayload';
import { createPreparedExport, PreparedExport } from './downloadManager';

export interface QrMatrix {
  size: number;
  data: Uint8Array;
}

export function getQrMatrix(
  payload: string,
  errorCorrectionLevel: QrCustomization['errorCorrectionLevel']
): QrMatrix {
  const qr = QRCode.create(payload, { errorCorrectionLevel });
  return {
    size: qr.modules.size,
    data: qr.modules.data,
  };
}

export function resolveModuleStyle(style?: string): QrModuleStyle {
  if (style === 'rounded' || style === 'dots' || style === 'modern') return style;
  if (style === 'classy') return 'modern'; // Backwards compatibility with older saved history
  return 'square';
}

export function resolveFinderStyle(
  finderStyle: QrFinderStyle | undefined,
  moduleStyle: QrModuleStyle
): Exclude<QrFinderStyle, 'auto'> {
  if (finderStyle && finderStyle !== 'auto') return finderStyle;
  switch (moduleStyle) {
    case 'rounded':
      return 'rounded';
    case 'dots':
      return 'circle';
    case 'modern':
      return 'leaf';
    case 'square':
    default:
      return 'square';
  }
}

export function isInFinderPattern(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

/**
 * Protects the primary bottom-right alignment pattern (present on QR version >= 2)
 * so stylized dot/modern codes remain reliably scannable across strict camera decoders.
 */
export function isInAlignmentPattern(row: number, col: number, count: number): boolean {
  if (count < 25) return false;
  return row >= count - 9 && row <= count - 5 && col >= count - 9 && col <= count - 5;
}

export function clampLogoSizeRatio(ratio?: number): number {
  return Math.min(Math.max(ratio ?? 0.2, 0.12), 0.28);
}

export function clampLogoOffset(offset?: number): number {
  return Math.min(Math.max(offset ?? 0, -0.08), 0.08);
}

export function isModuleInLogoCutout(
  row: number,
  col: number,
  matrix: QrMatrix,
  margin: number,
  totalModules: number,
  hasLogo: boolean,
  logoSizeRatio: number,
  logoOffsetX = 0,
  logoOffsetY = 0,
  logoShape: QrLogoShape = 'rounded'
): boolean {
  if (!hasLogo) return false;
  if (isInFinderPattern(row, col, matrix.size)) return false;
  if (isInAlignmentPattern(row, col, matrix.size)) return false;

  const ratio = clampLogoSizeRatio(logoSizeRatio);
  const cutoutFraction = ratio + 0.055;
  const halfCutout = (totalModules * cutoutFraction) / 2;
  const centerX = totalModules * (0.5 + clampLogoOffset(logoOffsetX));
  const centerY = totalModules * (0.5 + clampLogoOffset(logoOffsetY));
  const mx = margin + col + 0.5;
  const my = margin + row + 0.5;
  const dx = mx - centerX;
  const dy = my - centerY;

  if (logoShape === 'circle') {
    return dx * dx + dy * dy <= halfCutout * halfCutout;
  }
  return Math.abs(dx) <= halfCutout && Math.abs(dy) <= halfCutout;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex, '#172033').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function interpolateHexColor(hex1: string, hex2: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(hex1);
  const [r2, g2, b2] = hexToRgb(hex2);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export function getGradientT(
  xNorm: number,
  yNorm: number,
  direction: QrGradientDirection
): number {
  if (direction === 'horizontal') return xNorm;
  if (direction === 'vertical') return yNorm;
  return (xNorm + yNorm) / 2;
}

/** Traces a rectangle path with independent corner radii (TL, TR, BR, BL). */
function traceCustomRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number
): void {
  const maxR = Math.min(w, h) / 2;
  const rTL = Math.min(tl, maxR);
  const rTR = Math.min(tr, maxR);
  const rBR = Math.min(br, maxR);
  const rBL = Math.min(bl, maxR);

  ctx.beginPath();
  ctx.moveTo(x + rTL, y);
  ctx.lineTo(x + w - rTR, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rTR);
  ctx.lineTo(x + w, y + h - rBR);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rBR, y + h);
  ctx.lineTo(x + rBL, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rBL);
  ctx.lineTo(x, y + rTL);
  ctx.quadraticCurveTo(x, y, x + rTL, y);
  ctx.closePath();
}

function traceDiamondPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number
): void {
  const cx = x + s / 2;
  const cy = y + s / 2;
  const half = s * 0.51;
  const bevel = s * 0.14;
  // Geometric chamfered diamond/octagon — unmistakably distinct AND preserves high module area for reliable scanning.
  ctx.beginPath();
  ctx.moveTo(cx - bevel, cy - half);
  ctx.lineTo(cx + bevel, cy - half);
  ctx.lineTo(cx + half, cy - bevel);
  ctx.lineTo(cx + half, cy + bevel);
  ctx.lineTo(cx + bevel, cy + half);
  ctx.lineTo(cx - bevel, cy + half);
  ctx.lineTo(cx - half, cy + bevel);
  ctx.lineTo(cx - half, cy - bevel);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Never set crossOrigin on data: or blob: URLs — some mobile browsers fail SVG decoding if set.
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load logo image.'));
    img.src = src;
  });
}

function drawFinderCanvas(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  m: number,
  eyeStyle: Exclude<QrFinderStyle, 'auto'>,
  fillStyle: string | CanvasGradient,
  cutoutColor: string | null
): void {
  const outer = m * 7;
  const middle = m * 5;
  const inner = m * 3;

  const drawShape = (
    x: number,
    y: number,
    size: number,
    kind: 'outer' | 'mid' | 'inner'
  ) => {
    if (eyeStyle === 'square') {
      ctx.beginPath();
      ctx.rect(x, y, size, size);
    } else if (eyeStyle === 'rounded') {
      const r = kind === 'outer' ? m * 1.55 : kind === 'mid' ? m * 1.05 : m * 0.7;
      traceCustomRectPath(ctx, x, y, size, size, r, r, r, r);
    } else if (eyeStyle === 'circle') {
      const r = kind === 'outer' ? size * 0.5 : kind === 'mid' ? size * 0.5 : size * 0.5;
      traceCustomRectPath(ctx, x, y, size, size, r, r, r, r);
    } else {
      // Leaf: rounded top-left & bottom-right, crisp top-right & bottom-left
      const r = kind === 'outer' ? m * 2.2 : kind === 'mid' ? m * 1.45 : m * 0.95;
      traceCustomRectPath(ctx, x, y, size, size, r, 0, r, 0);
    }
  };

  if (cutoutColor) {
    ctx.fillStyle = fillStyle;
    drawShape(ox, oy, outer, 'outer');
    ctx.fill();

    ctx.fillStyle = cutoutColor;
    drawShape(ox + m, oy + m, middle, 'mid');
    ctx.fill();
  } else {
    // True alpha transparent hole using evenodd fill rule
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    if (eyeStyle === 'square') {
      ctx.rect(ox, oy, outer, outer);
      ctx.rect(ox + m, oy + m, middle, middle);
      ctx.fill('evenodd');
    } else {
      // Destination-out punch keeps exact rounded/circle/leaf geometry with transparent center
      drawShape(ox, oy, outer, 'outer');
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      drawShape(ox + m, oy + m, middle, 'mid');
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.fillStyle = fillStyle;
  drawShape(ox + m * 2, oy + m * 2, inner, 'inner');
  ctx.fill();
}

export async function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  payload: string,
  customization: QrCustomization,
  overrideWidth?: number
): Promise<void> {
  const dark1 = normalizeHex(customization.fgColor, '#172033');
  const dark2 = normalizeHex(customization.gradientColor2 || '#2563EB', '#2563EB');
  const useGradient = Boolean(customization.useGradient);
  const direction: QrGradientDirection = customization.gradientDirection || 'diagonal';
  const transparentBg = Boolean(customization.transparentBg);
  const light = normalizeHex(customization.bgColor, '#FFFFFF');
  const width = overrideWidth ?? customization.size;
  const margin = Math.max(1, Math.min(customization.margin, 8));
  const style = resolveModuleStyle(customization.moduleStyle);
  const eyeStyle = resolveFinderStyle(customization.finderStyle, style);
  const hasLogo = Boolean(customization.logoDataUrl);
  const logoSizeRatio = clampLogoSizeRatio(customization.logoSizeRatio);
  const logoShape: QrLogoShape = customization.logoShape || 'rounded';
  const logoOffsetX = clampLogoOffset(customization.logoOffsetX);
  const logoOffsetY = clampLogoOffset(customization.logoOffsetY);
  const logoTone: QrLogoTone = customization.logoTone || 'original';
  const logoBgHex = customization.logoBgColor ? normalizeHex(customization.logoBgColor, light) : null;

  const matrix = getQrMatrix(payload, customization.errorCorrectionLevel);
  const totalModules = matrix.size + margin * 2;
  const moduleSize = width / totalModules;

  canvas.width = width;
  canvas.height = width;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  ctx.clearRect(0, 0, width, width);
  if (!transparentBg) {
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, width);
  }

  let fillStyle: string | CanvasGradient = dark1;
  if (useGradient) {
    const grad =
      direction === 'horizontal'
        ? ctx.createLinearGradient(0, 0, width, 0)
        : direction === 'vertical'
        ? ctx.createLinearGradient(0, 0, 0, width)
        : ctx.createLinearGradient(0, 0, width, width);
    grad.addColorStop(0, dark1);
    grad.addColorStop(1, dark2);
    fillStyle = grad;
  }

  const cutoutColor = transparentBg ? null : light;

  // Draw the three finder patterns
  drawFinderCanvas(ctx, margin * moduleSize, margin * moduleSize, moduleSize, eyeStyle, fillStyle, cutoutColor);
  drawFinderCanvas(ctx, (margin + matrix.size - 7) * moduleSize, margin * moduleSize, moduleSize, eyeStyle, fillStyle, cutoutColor);
  drawFinderCanvas(ctx, margin * moduleSize, (margin + matrix.size - 7) * moduleSize, moduleSize, eyeStyle, fillStyle, cutoutColor);

  // Draw data modules with genuinely distinct geometry per style
  ctx.fillStyle = fillStyle;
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

      const x = (margin + col) * moduleSize;
      const y = (margin + row) * moduleSize;

      if (style === 'square' || isInAlignmentPattern(row, col, matrix.size)) {
        ctx.fillRect(x, y, moduleSize + 0.35, moduleSize + 0.35);
      } else if (style === 'rounded') {
        const pad = moduleSize * 0.05;
        const size = moduleSize * 0.9;
        traceCustomRectPath(ctx, x + pad, y + pad, size, size, size * 0.36, size * 0.36, size * 0.36, size * 0.36);
        ctx.fill();
      } else if (style === 'dots') {
        ctx.beginPath();
        ctx.arc(x + moduleSize / 2, y + moduleSize / 2, moduleSize * 0.48, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'modern') {
        traceDiamondPath(ctx, x, y, moduleSize);
        ctx.fill();
      }
    }
  }

  // Optional padded center logo with shape, custom badge color, position offset & monochrome tone
  if (customization.logoDataUrl) {
    try {
      const img = await loadImage(customization.logoDataUrl);
      const logoDim = width * logoSizeRatio;
      const pad = Math.max(moduleSize * 0.85, logoDim * 0.18);
      const boxDim = logoDim + pad * 2;
      const centerX = width * (0.5 + logoOffsetX);
      const centerY = width * (0.5 + logoOffsetY);
      const boxX = centerX - boxDim / 2;
      const boxY = centerY - boxDim / 2;
      const badgeRadius =
        logoShape === 'circle' ? boxDim / 2 : logoShape === 'square' ? boxDim * 0.04 : boxDim * 0.2;

      if (logoBgHex || !transparentBg) {
        ctx.fillStyle = logoBgHex || light;
        traceCustomRectPath(
          ctx,
          boxX,
          boxY,
          boxDim,
          boxDim,
          badgeRadius,
          badgeRadius,
          badgeRadius,
          badgeRadius
        );
        ctx.fill();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        traceCustomRectPath(
          ctx,
          boxX,
          boxY,
          boxDim,
          boxDim,
          badgeRadius,
          badgeRadius,
          badgeRadius,
          badgeRadius
        );
        ctx.fill();
        ctx.restore();
      }

      const scale = Math.min(logoDim / img.width, logoDim / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = centerX - drawW / 2;
      const drawY = centerY - drawH / 2;

      ctx.save();
      // Library SVGs are already tinted cleanly; raster uploads use Canvas filters for B&W modes
      if (customization.logoSource !== 'library') {
        if (logoTone === 'black') {
          ctx.filter = 'grayscale(1) contrast(1.6) brightness(0.7)';
        } else if (logoTone === 'white') {
          ctx.filter = 'grayscale(1) invert(1) contrast(1.3)';
        }
      }
      if (logoShape === 'circle') {
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(2, boxDim / 2 - pad * 0.35), 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      // Preserve valid QR code if logo image fails to decode.
    }
  }
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function svgRoundedRectPathD(
  x: number,
  y: number,
  s: number,
  tl: number,
  tr: number,
  br: number,
  bl: number
): string {
  const maxR = s / 2;
  const rTL = Math.min(tl, maxR);
  const rTR = Math.min(tr, maxR);
  const rBR = Math.min(br, maxR);
  const rBL = Math.min(bl, maxR);
  const f = (n: number) => Number(n.toFixed(3));
  return [
    `M${f(x + rTL)} ${f(y)}`,
    `H${f(x + s - rTR)}`,
    rTR > 0 ? `Q${f(x + s)} ${f(y)} ${f(x + s)} ${f(y + rTR)}` : `L${f(x + s)} ${f(y)}`,
    `V${f(y + s - rBR)}`,
    rBR > 0 ? `Q${f(x + s)} ${f(y + s)} ${f(x + s - rBR)} ${f(y + s)}` : `L${f(x + s)} ${f(y + s)}`,
    `H${f(x + rBL)}`,
    rBL > 0 ? `Q${f(x)} ${f(y + s)} ${f(x)} ${f(y + s - rBL)}` : `L${f(x)} ${f(y + s)}`,
    `V${f(y + rTL)}`,
    rTL > 0 ? `Q${f(x)} ${f(y)} ${f(x + rTL)} ${f(y)}` : `L${f(x)} ${f(y)}`,
    'Z',
  ].join('');
}

function renderFinderSvg(
  ox: number,
  oy: number,
  eyeStyle: Exclude<QrFinderStyle, 'auto'>,
  fillRef: string,
  cutoutColor: string | null
): string {
  const outerD =
    eyeStyle === 'square'
      ? `M${ox} ${oy}h7v7h-7z`
      : eyeStyle === 'rounded'
      ? svgRoundedRectPathD(ox, oy, 7, 1.55, 1.55, 1.55, 1.55)
      : eyeStyle === 'circle'
      ? svgRoundedRectPathD(ox, oy, 7, 3.5, 3.5, 3.5, 3.5)
      : svgRoundedRectPathD(ox, oy, 7, 2.2, 0, 2.2, 0);

  const midD =
    eyeStyle === 'square'
      ? `M${ox + 1} ${oy + 1}h5v5h-5z`
      : eyeStyle === 'rounded'
      ? svgRoundedRectPathD(ox + 1, oy + 1, 5, 1.05, 1.05, 1.05, 1.05)
      : eyeStyle === 'circle'
      ? svgRoundedRectPathD(ox + 1, oy + 1, 5, 2.5, 2.5, 2.5, 2.5)
      : svgRoundedRectPathD(ox + 1, oy + 1, 5, 1.45, 0, 1.45, 0);

  const innerD =
    eyeStyle === 'square'
      ? `M${ox + 2} ${oy + 2}h3v3h-3z`
      : eyeStyle === 'rounded'
      ? svgRoundedRectPathD(ox + 2, oy + 2, 3, 0.7, 0.7, 0.7, 0.7)
      : eyeStyle === 'circle'
      ? svgRoundedRectPathD(ox + 2, oy + 2, 3, 1.5, 1.5, 1.5, 1.5)
      : svgRoundedRectPathD(ox + 2, oy + 2, 3, 0.95, 0, 0.95, 0);

  if (!cutoutColor) {
    return `<path d="${outerD}${midD}${innerD}" fill="${fillRef}" fill-rule="evenodd"/>`;
  }
  return [
    `<path d="${outerD}" fill="${fillRef}"/>`,
    `<path d="${midD}" fill="${cutoutColor}"/>`,
    `<path d="${innerD}" fill="${fillRef}"/>`,
  ].join('');
}

function diamondSvgPathD(x: number, y: number): string {
  const cx = x + 0.5;
  const cy = y + 0.5;
  const half = 0.51;
  const bevel = 0.14;
  const f = (n: number) => Number(n.toFixed(3));
  return `M${f(cx - bevel)} ${f(cy - half)}L${f(cx + bevel)} ${f(cy - half)}L${f(cx + half)} ${f(cy - bevel)}L${f(cx + half)} ${f(cy + bevel)}L${f(cx + bevel)} ${f(cy + half)}L${f(cx - bevel)} ${f(cy + half)}L${f(cx - half)} ${f(cy + bevel)}L${f(cx - half)} ${f(cy - bevel)}Z`;
}

export async function generateQrSvgString(
  payload: string,
  customization: QrCustomization,
  options?: { inlineFragment?: boolean; gradientId?: string }
): Promise<string> {
  const dark1 = normalizeHex(customization.fgColor, '#172033');
  const dark2 = normalizeHex(customization.gradientColor2 || '#2563EB', '#2563EB');
  const useGradient = Boolean(customization.useGradient);
  const direction: QrGradientDirection = customization.gradientDirection || 'diagonal';
  const transparentBg = Boolean(customization.transparentBg);
  const light = normalizeHex(customization.bgColor, '#FFFFFF');
  const size = customization.size;
  const margin = Math.max(1, Math.min(customization.margin, 8));
  const style = resolveModuleStyle(customization.moduleStyle);
  const eyeStyle = resolveFinderStyle(customization.finderStyle, style);
  const hasLogo = Boolean(customization.logoDataUrl);
  const logoSizeRatio = clampLogoSizeRatio(customization.logoSizeRatio);
  const logoShape: QrLogoShape = customization.logoShape || 'rounded';
  const logoOffsetX = clampLogoOffset(customization.logoOffsetX);
  const logoOffsetY = clampLogoOffset(customization.logoOffsetY);
  const logoTone: QrLogoTone = customization.logoTone || 'original';
  const logoBgHex = customization.logoBgColor ? normalizeHex(customization.logoBgColor, light) : null;
  const gradId = options?.gradientId || 'qr-fg-grad';

  const matrix = getQrMatrix(payload, customization.errorCorrectionLevel);
  const totalModules = matrix.size + margin * 2;
  const defs: string[] = [];

  let fillRef = dark1;
  if (useGradient) {
    const x2 = direction === 'vertical' ? '0%' : '100%';
    const y2 = direction === 'horizontal' ? '0%' : '100%';
    defs.push(
      `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="${x2}" y2="${y2}"><stop offset="0%" stop-color="${dark1}"/><stop offset="100%" stop-color="${dark2}"/></linearGradient>`
    );
    fillRef = `url(#${gradId})`;
  }

  const cutoutColor = transparentBg ? null : light;
  const elements: string[] = [];

  if (!transparentBg) {
    elements.push(`<rect width="${totalModules}" height="${totalModules}" fill="${light}"/>`);
  }

  elements.push(renderFinderSvg(margin, margin, eyeStyle, fillRef, cutoutColor));
  elements.push(renderFinderSvg(margin + matrix.size - 7, margin, eyeStyle, fillRef, cutoutColor));
  elements.push(renderFinderSvg(margin, margin + matrix.size - 7, eyeStyle, fillRef, cutoutColor));

  const pathParts: string[] = [];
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
      const x = margin + col;
      const y = margin + row;
      if (style === 'square' || isInAlignmentPattern(row, col, matrix.size)) {
        pathParts.push(`M${x} ${y}h1v1h-1z`);
      } else if (style === 'rounded') {
        pathParts.push(svgRoundedRectPathD(x + 0.05, y + 0.05, 0.9, 0.32, 0.32, 0.32, 0.32));
      } else if (style === 'modern') {
        pathParts.push(diamondSvgPathD(x, y));
      } else if (style === 'dots') {
        const cy = (y + 0.5).toFixed(3);
        pathParts.push(`M${(x + 0.02).toFixed(3)} ${cy}a0.48 0.48 0 1 0 0.96 0a0.48 0.48 0 1 0 -0.96 0z`);
      }
    }
  }

  if (pathParts.length > 0) {
    elements.push(`<path d="${pathParts.join('')}" fill="${fillRef}"/>`);
  }

  if (customization.logoDataUrl) {
    const logoDim = totalModules * logoSizeRatio;
    const pad = Math.max(0.85, logoDim * 0.18);
    const boxDim = logoDim + pad * 2;
    const centerX = totalModules * (0.5 + logoOffsetX);
    const centerY = totalModules * (0.5 + logoOffsetY);
    const boxX = centerX - boxDim / 2;
    const boxY = centerY - boxDim / 2;
    const logoX = centerX - logoDim / 2;
    const logoY = centerY - logoDim / 2;
    const rx = logoShape === 'circle' ? boxDim / 2 : logoShape === 'square' ? boxDim * 0.04 : boxDim * 0.2;

    if (logoBgHex || !transparentBg) {
      elements.push(
        `<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxDim.toFixed(2)}" height="${boxDim.toFixed(2)}" rx="${rx.toFixed(2)}" fill="${logoBgHex || light}"/>`
      );
    }

    let filterAttr = '';
    if (customization.logoSource !== 'library' && (logoTone === 'black' || logoTone === 'white')) {
      const filterId = `${gradId}-logo-tone`;
      if (logoTone === 'black') {
        defs.push(
          `<filter id="${filterId}"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.4" intercept="-0.2"/><feFuncG type="linear" slope="1.4" intercept="-0.2"/><feFuncB type="linear" slope="1.4" intercept="-0.2"/></feComponentTransfer></filter>`
        );
      } else {
        defs.push(
          `<filter id="${filterId}"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/><feFuncB type="table" tableValues="1 0"/></feComponentTransfer></filter>`
        );
      }
      filterAttr = ` filter="url(#${filterId})"`;
    }

    const inlineLogoSvg = tryBuildInlineSvgLogo(
      customization.logoDataUrl,
      logoX,
      logoY,
      logoDim,
      filterAttr
    );
    if (inlineLogoSvg) {
      elements.push(inlineLogoSvg);
    } else {
      elements.push(
        `<image href="${escapeXmlAttr(customization.logoDataUrl)}" x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoDim.toFixed(2)}" height="${logoDim.toFixed(2)}" preserveAspectRatio="xMidYMid meet"${filterAttr}/>`
      );
    }
  }

  const defsBlock = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" width="${options?.inlineFragment ? '100%' : size}" height="${options?.inlineFragment ? '100%' : size}" shape-rendering="${style === 'square' ? 'crispEdges' : 'geometricPrecision'}">${defsBlock}${elements.join('')}</svg>`;

  if (options?.inlineFragment) return svg;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
}

/**
 * Decodes a data:image/svg+xml URI and returns a nested pure-vector <svg> element
 * so exported QR SVGs keep logos crisp and editable in Illustrator, Inkscape, Figma, and browsers.
 */
function tryBuildInlineSvgLogo(
  dataUrl: string,
  x: number,
  y: number,
  dim: number,
  filterAttr: string
): string | null {
  if (!dataUrl.startsWith('data:image/svg+xml')) return null;
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx).toLowerCase();
    const body = dataUrl.slice(commaIdx + 1);
    const decoded = header.includes(';base64')
      ? atob(body)
      : decodeURIComponent(body);
    const match = decoded.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
    if (!match) return null;
    const attrs = match[1];
    const inner = match[2]
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
      .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '');
    const viewBoxMatch = attrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
    const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 24 24';
    return `<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${dim.toFixed(2)}" height="${dim.toFixed(2)}" viewBox="${escapeXmlAttr(viewBox)}" preserveAspectRatio="xMidYMid meet"${filterAttr}>${inner}</svg>`;
  } catch {
    return null;
  }
}

export async function generateQrDataUrl(
  payload: string,
  customization: QrCustomization,
  width = 160
): Promise<string> {
  const dark = normalizeHex(customization.fgColor, '#172033');
  const light = normalizeHex(customization.bgColor, '#FFFFFF');

  return QRCode.toDataURL(payload, {
    width,
    margin: Math.max(1, Math.min(customization.margin, 3)),
    errorCorrectionLevel: customization.errorCorrectionLevel,
    color: { dark, light },
  });
}

export async function prepareQrPngExport(
  payload: string,
  customization: QrCustomization,
  fileBase: string,
  overrideSize?: number
): Promise<PreparedExport> {
  const exportSize = overrideSize ?? customization.size;
  const canvas = document.createElement('canvas');
  await renderQrToCanvas(canvas, payload, { ...customization, size: exportSize }, exportSize);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
  );
  if (!blob || blob.size === 0) {
    throw new Error(`Could not render PNG at ${exportSize} × ${exportSize} px.`);
  }
  const filename = `${fileBase || 'QR-Code'}-${customization.moduleStyle}-${exportSize}px.png`;
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'image/png',
    kind: 'png',
    dimensionsLabel: `${exportSize} × ${exportSize} px`,
  });
}

export async function prepareQrSvgExport(
  payload: string,
  customization: QrCustomization,
  fileBase: string
): Promise<PreparedExport> {
  const svgString = await generateQrSvgString(payload, customization);
  if (!svgString || !svgString.includes('<svg')) {
    throw new Error('Could not generate valid SVG markup.');
  }
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const filename = `${fileBase || 'QR-Code'}-${customization.moduleStyle}.svg`;
  return createPreparedExport({
    blob,
    filename,
    mimeType: 'image/svg+xml;charset=utf-8',
    kind: 'svg',
    dimensionsLabel: 'Vector SVG',
  });
}

export async function copyQrPngToClipboard(
  payload: string,
  customization: QrCustomization
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  const canvas = document.createElement('canvas');
  await renderQrToCanvas(canvas, payload, customization, Math.min(customization.size, 1024));

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
  );
  if (!blob) return false;

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}
