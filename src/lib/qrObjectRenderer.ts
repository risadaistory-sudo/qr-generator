import { QrCustomization } from '../types/qr';
import { QrFrameOptions } from '../types/editor';
import { renderQrToCanvas } from './qrExport';
import { normalizeHex } from './qrPayload';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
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

/**
 * Renders a razor-sharp 1024px QR code PNG data URL with optional independent
 * background, border, corner radius, and padding so it behaves cleanly as a
 * movable, resizable, rotatable Fabric.js object.
 */
export async function renderQrObjectDataUrl(
  payload: string,
  customization: QrCustomization,
  frame: QrFrameOptions,
  outputSize = 1024
): Promise<string> {
  const scale = outputSize / 1024;
  const borderW = frame.showBorder ? Math.max(0, frame.borderWidth * scale) : 0;
  const pad = Math.max(0, frame.padding * scale);
  const radius = Math.max(0, frame.borderRadius * scale);

  const outerCanvas = document.createElement('canvas');
  outerCanvas.width = outputSize;
  outerCanvas.height = outputSize;
  const ctx = outerCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  ctx.clearRect(0, 0, outputSize, outputSize);

  const halfStroke = borderW / 2;
  if (frame.showBackground) {
    ctx.save();
    drawRoundedRect(
      ctx,
      halfStroke,
      halfStroke,
      outputSize - borderW,
      outputSize - borderW,
      radius
    );
    ctx.fillStyle = normalizeHex(frame.bgColor, '#FFFFFF');
    ctx.fill();
    ctx.restore();
  }

  // Render QR code with transparent background if frame manages its own background
  // or if user enabled transparent QR background.
  const innerSize = Math.max(128, Math.round(outputSize - (borderW + pad) * 2));
  const qrCanvas = document.createElement('canvas');
  await renderQrToCanvas(
    qrCanvas,
    payload,
    {
      ...customization,
      transparentBg: customization.transparentBg || frame.showBackground,
    },
    innerSize
  );

  // Clip QR inside frame rounded corners if background is shown
  ctx.save();
  if (frame.showBackground && radius > 0) {
    drawRoundedRect(
      ctx,
      borderW,
      borderW,
      outputSize - borderW * 2,
      outputSize - borderW * 2,
      Math.max(0, radius - borderW * 0.5)
    );
    ctx.clip();
  }
  const offset = (outputSize - innerSize) / 2;
  ctx.drawImage(qrCanvas, offset, offset, innerSize, innerSize);
  ctx.restore();

  if (frame.showBorder && borderW > 0) {
    ctx.save();
    drawRoundedRect(
      ctx,
      halfStroke,
      halfStroke,
      outputSize - borderW,
      outputSize - borderW,
      radius
    );
    ctx.strokeStyle = normalizeHex(frame.borderColor, '#172033');
    ctx.lineWidth = borderW;
    ctx.stroke();
    ctx.restore();
  }

  return outerCanvas.toDataURL('image/png', 1.0);
}

/** Generates polygon vertices for a symmetric star shape centered at (0,0). */
export function buildStarPoints(
  outerRadius: number,
  innerRadius: number,
  points = 5
): Array<{ x: number; y: number }> {
  const result: Array<{ x: number; y: number }> = [];
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = i * step - Math.PI / 2;
    result.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  return result;
}
