export type PaperSizePreset = 'a4' | 'a5' | 'letter' | 'custom';
export type PageOrientation = 'portrait' | 'landscape';
export type TextElementRole =
  | 'heading'
  | 'subtitle'
  | 'description'
  | 'instruction'
  | 'custom'
  | 'footer';
export type StudioFontFamily = 'helvetica' | 'times' | 'courier';
export type StudioTextAlign = 'left' | 'center' | 'right';
export type StudioFontWeight = 400 | 500 | 600 | 700;

export interface StudioPageSettings {
  preset: PaperSizePreset;
  orientation: PageOrientation;
  customWidthMm: number;
  customHeightMm: number;
  marginMm: number;
  backgroundColor: string;
}

export interface BaseStudioElement {
  id: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  zIndex: number;
}

export interface StudioTextElement extends BaseStudioElement {
  kind: 'text';
  role: TextElementRole;
  text: string;
  fontFamily: StudioFontFamily;
  fontSizePt: number;
  fontWeight: StudioFontWeight;
  color: string;
  align: StudioTextAlign;
  lineHeight: number;
}

export interface StudioQrElement extends BaseStudioElement {
  kind: 'qr';
  heightMm: number; // Always matches widthMm (square)
}

export interface StudioImageElement extends BaseStudioElement {
  kind: 'image';
  src: string;
  aspectRatio: number; // width / height
  name: string;
}

export type StudioElement = StudioTextElement | StudioQrElement | StudioImageElement;

export interface StudioDesignState {
  page: StudioPageSettings;
  elements: StudioElement[];
}

export const PAPER_DIMENSIONS_MM: Record<'a4' | 'a5' | 'letter', { width: number; height: number; label: string }> = {
  a4: { width: 210, height: 297, label: 'A4 (210 × 297 mm)' },
  a5: { width: 148, height: 210, label: 'A5 (148 × 210 mm)' },
  letter: { width: 215.9, height: 279.4, label: 'Letter (8.5 × 11 in)' },
};

export function getPageDimensionsMm(page: StudioPageSettings): { width: number; height: number } {
  const base =
    page.preset === 'custom'
      ? {
          width: Math.max(80, Math.min(500, Number(page.customWidthMm) || 210)),
          height: Math.max(80, Math.min(500, Number(page.customHeightMm) || 297)),
        }
      : {
          width: PAPER_DIMENSIONS_MM[page.preset].width,
          height: PAPER_DIMENSIONS_MM[page.preset].height,
        };

  if (page.orientation === 'landscape') {
    return {
      width: Math.max(base.width, base.height),
      height: Math.min(base.width, base.height),
    };
  }
  return {
    width: Math.min(base.width, base.height),
    height: Math.max(base.width, base.height),
  };
}

export function getCssFontFamily(family: StudioFontFamily): string {
  switch (family) {
    case 'times':
      return 'Georgia, "Times New Roman", serif';
    case 'courier':
      return '"JetBrains Mono", "Courier New", monospace';
    case 'helvetica':
    default:
      return '"Inter", Helvetica, Arial, sans-serif';
  }
}

export function createStudioId(prefix = 'el'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export type StudioTemplateId = 'minimal' | 'wifi' | 'business';

export function buildStudioTemplate(
  templateId: StudioTemplateId,
  page: StudioPageSettings,
  displayLabel: string,
  displayUrl: string
): StudioDesignState {
  const dims = getPageDimensionsMm(page);
  const margin = Math.max(8, Math.min(page.marginMm, 25));
  const contentW = Math.max(60, dims.width - margin * 2);
  const qrSize = Math.min(contentW * 0.56, dims.height * 0.44, 112);
  const qrX = (dims.width - qrSize) / 2;

  switch (templateId) {

    case 'wifi':
      return {
        page: { ...page, backgroundColor: '#F8FAFC' },
        elements: [
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'heading',
            text: 'Scan to Connect',
            xMm: margin,
            yMm: Math.max(margin, dims.height * 0.12),
            widthMm: contentW,
            zIndex: 2,
            fontFamily: 'helvetica',
            fontSizePt: dims.width < 170 ? 20 : 28,
            fontWeight: 700,
            color: '#172033',
            align: 'center',
            lineHeight: 1.2,
          },
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'instruction',
            text: 'Open your smartphone camera and point it at the code below.',
            xMm: margin,
            yMm: Math.max(margin + 18, dims.height * 0.22),
            widthMm: contentW,
            zIndex: 3,
            fontFamily: 'helvetica',
            fontSizePt: dims.width < 170 ? 10.5 : 13,
            fontWeight: 400,
            color: '#64748B',
            align: 'center',
            lineHeight: 1.45,
          },
          {
            id: 'qr-main',
            kind: 'qr',
            xMm: qrX,
            yMm: Math.max(margin + 36, (dims.height - qrSize) / 2 + 4),
            widthMm: qrSize,
            heightMm: qrSize,
            zIndex: 1,
          },
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'footer',
            text: displayLabel || 'Welcome Guest',
            xMm: margin,
            yMm: dims.height - margin - 18,
            widthMm: contentW,
            zIndex: 4,
            fontFamily: 'helvetica',
            fontSizePt: dims.width < 170 ? 10.5 : 12,
            fontWeight: 500,
            color: '#475569',
            align: 'center',
            lineHeight: 1.35,
          },
        ],
      };

    case 'business':
      return {
        page: { ...page, backgroundColor: '#FFFFFF' },
        elements: [
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'heading',
            text: displayLabel || 'Scan to Learn More',
            xMm: margin,
            yMm: margin + 8,
            widthMm: contentW,
            zIndex: 2,
            fontFamily: 'times',
            fontSizePt: dims.width < 170 ? 19 : 26,
            fontWeight: 700,
            color: '#172033',
            align: 'left',
            lineHeight: 1.2,
          },
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'description',
            text: 'Point your phone camera at this QR code to open the link directly in your browser or supported app.',
            xMm: margin,
            yMm: margin + 26,
            widthMm: contentW,
            zIndex: 3,
            fontFamily: 'helvetica',
            fontSizePt: dims.width < 170 ? 10 : 12,
            fontWeight: 400,
            color: '#64748B',
            align: 'left',
            lineHeight: 1.5,
          },
          {
            id: 'qr-main',
            kind: 'qr',
            xMm: qrX,
            yMm: Math.max(margin + 50, (dims.height - qrSize) / 2 + 8),
            widthMm: qrSize,
            heightMm: qrSize,
            zIndex: 1,
          },
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'footer',
            text: displayUrl || 'https://example.com',
            xMm: margin,
            yMm: dims.height - margin - 14,
            widthMm: contentW,
            zIndex: 4,
            fontFamily: 'courier',
            fontSizePt: dims.width < 170 ? 8.5 : 9.5,
            fontWeight: 400,
            color: '#2563EB',
            align: 'left',
            lineHeight: 1.35,
          },
        ],
      };

    case 'minimal':
    default:
      return {
        page: { ...page, backgroundColor: '#FFFFFF' },
        elements: [
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'heading',
            text: displayLabel || 'Scan Me',
            xMm: margin,
            yMm: Math.max(margin, dims.height * 0.14),
            widthMm: contentW,
            zIndex: 2,
            fontFamily: 'helvetica',
            fontSizePt: dims.width < 170 ? 20 : 28,
            fontWeight: 700,
            color: '#172033',
            align: 'center',
            lineHeight: 1.2,
          },
          {
            id: 'qr-main',
            kind: 'qr',
            xMm: qrX,
            yMm: (dims.height - qrSize) / 2,
            widthMm: qrSize,
            heightMm: qrSize,
            zIndex: 1,
          },
          {
            id: createStudioId('txt'),
            kind: 'text',
            role: 'instruction',
            text: displayUrl || 'Point your camera at the QR code',
            xMm: margin,
            yMm: Math.min(dims.height - margin - 16, (dims.height + qrSize) / 2 + 10),
            widthMm: contentW,
            zIndex: 3,
            fontFamily: 'helvetica',
            fontSizePt: dims.width < 170 ? 9.5 : 11,
            fontWeight: 400,
            color: '#64748B',
            align: 'center',
            lineHeight: 1.4,
          },
        ],
      };
  }
}
