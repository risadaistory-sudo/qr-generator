import { QrCustomization } from './qr';

export type EditorTool =
  | 'select'
  | 'text'
  | 'rect'
  | 'roundedRect'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'line';

export type DimensionUnit = 'px' | 'mm' | 'in';

export type PageResizeMode = 'keep' | 'scale' | 'fit';

export type CanvasPresetCategory = 'paper' | 'digital';

export type CanvasPresetId =
  | 'a4-portrait'
  | 'a4-landscape'
  | 'a5-portrait'
  | 'a5-landscape'
  | 'a3-portrait'
  | 'a3-landscape'
  | 'letter-portrait'
  | 'letter-landscape'
  | 'square'
  | 'portrait-4-5'
  | 'landscape-16-9'
  | 'story'
  | 'custom';

export interface CanvasPreset {
  id: CanvasPresetId;
  category: CanvasPresetCategory;
  label: string;
  shortLabel: string;
  sublabel: string;
  ratioLabel: string;
  width: number; // Logical editing px (96 DPI equivalent for paper)
  height: number;
  widthMm: number; // Exact physical mm for print/PDF
  heightMm: number;
  defaultUnit: DimensionUnit;
}

export const CSS_PX_PER_INCH = 96;
export const MM_PER_INCH = 25.4;

export function convertUnitToPx(value: number, unit: DimensionUnit): number {
  const v = Number.isFinite(value) ? value : 0;
  if (unit === 'px') return v;
  if (unit === 'in') return v * CSS_PX_PER_INCH;
  return (v / MM_PER_INCH) * CSS_PX_PER_INCH;
}

export function convertPxToUnit(px: number, unit: DimensionUnit): number {
  const v = Number.isFinite(px) ? px : 0;
  if (unit === 'px') return Math.round(v);
  if (unit === 'in') return Number((v / CSS_PX_PER_INCH).toFixed(2));
  return Number(((v / CSS_PX_PER_INCH) * MM_PER_INCH).toFixed(1));
}

export function convertUnitToMm(value: number, unit: DimensionUnit): number {
  const v = Number.isFinite(value) ? value : 0;
  if (unit === 'mm') return v;
  if (unit === 'in') return v * MM_PER_INCH;
  return (v / CSS_PX_PER_INCH) * MM_PER_INCH;
}

export function convertMmToUnit(mm: number, unit: DimensionUnit): number {
  const v = Number.isFinite(mm) ? mm : 0;
  if (unit === 'mm') return Number(v.toFixed(1));
  if (unit === 'in') return Number((v / MM_PER_INCH).toFixed(2));
  return Math.round((v / MM_PER_INCH) * CSS_PX_PER_INCH);
}

export function formatPageDimensions(
  widthPx: number,
  heightPx: number,
  widthMm: number,
  heightMm: number,
  unit: DimensionUnit
): string {
  if (unit === 'mm') {
    const w = Math.abs(widthMm - Math.round(widthMm)) < 0.05 ? Math.round(widthMm) : Number(widthMm.toFixed(1));
    const h = Math.abs(heightMm - Math.round(heightMm)) < 0.05 ? Math.round(heightMm) : Number(heightMm.toFixed(1));
    return `${w} × ${h} mm`;
  }
  if (unit === 'in') {
    return `${Number((widthMm / MM_PER_INCH).toFixed(2))} × ${Number((heightMm / MM_PER_INCH).toFixed(2))} in`;
  }
  return `${Math.round(widthPx)} × ${Math.round(heightPx)} px`;
}

export const CANVAS_PRESETS: CanvasPreset[] = [
  // Standard Paper Sizes (ISO + US Letter)
  {
    id: 'a4-portrait',
    category: 'paper',
    label: 'A4 Portrait',
    shortLabel: 'A4 Portrait',
    sublabel: '210 × 297 mm',
    ratioLabel: '210:297',
    width: 794,
    height: 1123,
    widthMm: 210,
    heightMm: 297,
    defaultUnit: 'mm',
  },
  {
    id: 'a4-landscape',
    category: 'paper',
    label: 'A4 Landscape',
    shortLabel: 'A4 Landscape',
    sublabel: '297 × 210 mm',
    ratioLabel: '297:210',
    width: 1123,
    height: 794,
    widthMm: 297,
    heightMm: 210,
    defaultUnit: 'mm',
  },
  {
    id: 'a5-portrait',
    category: 'paper',
    label: 'A5 Portrait',
    shortLabel: 'A5 Portrait',
    sublabel: '148 × 210 mm',
    ratioLabel: '148:210',
    width: 559,
    height: 794,
    widthMm: 148,
    heightMm: 210,
    defaultUnit: 'mm',
  },
  {
    id: 'a5-landscape',
    category: 'paper',
    label: 'A5 Landscape',
    shortLabel: 'A5 Landscape',
    sublabel: '210 × 148 mm',
    ratioLabel: '210:148',
    width: 794,
    height: 559,
    widthMm: 210,
    heightMm: 148,
    defaultUnit: 'mm',
  },
  {
    id: 'a3-portrait',
    category: 'paper',
    label: 'A3 Portrait',
    shortLabel: 'A3 Portrait',
    sublabel: '297 × 420 mm',
    ratioLabel: '297:420',
    width: 1123,
    height: 1587,
    widthMm: 297,
    heightMm: 420,
    defaultUnit: 'mm',
  },
  {
    id: 'a3-landscape',
    category: 'paper',
    label: 'A3 Landscape',
    shortLabel: 'A3 Landscape',
    sublabel: '420 × 297 mm',
    ratioLabel: '420:297',
    width: 1587,
    height: 1123,
    widthMm: 420,
    heightMm: 297,
    defaultUnit: 'mm',
  },
  {
    id: 'letter-portrait',
    category: 'paper',
    label: 'US Letter Portrait',
    shortLabel: 'Letter Portrait',
    sublabel: '8.5 × 11 in',
    ratioLabel: '8.5:11',
    width: 816,
    height: 1056,
    widthMm: 215.9,
    heightMm: 279.4,
    defaultUnit: 'in',
  },
  {
    id: 'letter-landscape',
    category: 'paper',
    label: 'US Letter Landscape',
    shortLabel: 'Letter Landscape',
    sublabel: '11 × 8.5 in',
    ratioLabel: '11:8.5',
    width: 1056,
    height: 816,
    widthMm: 279.4,
    heightMm: 215.9,
    defaultUnit: 'in',
  },
  // Digital Canvas Sizes
  {
    id: 'square',
    category: 'digital',
    label: 'Square (1:1)',
    shortLabel: 'Square 1:1',
    sublabel: '1080 × 1080 px',
    ratioLabel: '1:1',
    width: 1080,
    height: 1080,
    widthMm: 200,
    heightMm: 200,
    defaultUnit: 'px',
  },
  {
    id: 'portrait-4-5',
    category: 'digital',
    label: 'Portrait (4:5)',
    shortLabel: 'Portrait 4:5',
    sublabel: '1080 × 1350 px',
    ratioLabel: '4:5',
    width: 1080,
    height: 1350,
    widthMm: 200,
    heightMm: 250,
    defaultUnit: 'px',
  },
  {
    id: 'landscape-16-9',
    category: 'digital',
    label: 'Landscape (16:9)',
    shortLabel: 'Wide 16:9',
    sublabel: '1920 × 1080 px',
    ratioLabel: '16:9',
    width: 1920,
    height: 1080,
    widthMm: 297,
    heightMm: 167,
    defaultUnit: 'px',
  },
  {
    id: 'story',
    category: 'digital',
    label: 'Story (9:16)',
    shortLabel: 'Story 9:16',
    sublabel: '1080 × 1920 px',
    ratioLabel: '9:16',
    width: 1080,
    height: 1920,
    widthMm: 180,
    heightMm: 320,
    defaultUnit: 'px',
  },
];

export const PAPER_PRESETS = CANVAS_PRESETS.filter((p) => p.category === 'paper');
export const DIGITAL_PRESETS = CANVAS_PRESETS.filter((p) => p.category === 'digital');

export interface QrFrameOptions {
  showBackground: boolean;
  bgColor: string;
  showBorder: boolean;
  borderColor: string;
  borderWidth: number; // relative to 1024px render space (0–40)
  borderRadius: number; // relative to 1024px render space (0–120)
  padding: number; // relative to 1024px render space (0–120)
}

export const DEFAULT_QR_FRAME: QrFrameOptions = {
  showBackground: true,
  bgColor: '#FFFFFF',
  showBorder: false,
  borderColor: '#172033',
  borderWidth: 10,
  borderRadius: 36,
  padding: 28,
};

export type EditorObjectKind = 'qr' | 'text' | 'image' | 'shape';

export const EDITOR_CUSTOM_PROPS = ['id', 'customKind', 'layerName', 'qrFrame'];

export const EDITOR_FONTS = [
  { label: 'Inter (Clean Sans)', value: 'Inter, Helvetica, Arial, sans-serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia (Serif)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", "Courier New", monospace' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", Helvetica, sans-serif' },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Impact (Bold Display)', value: 'Impact, "Arial Black", sans-serif' },
];

export const CANVAS_BG_PRESETS = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Soft Neutral', hex: '#F8FAFC' },
  { name: 'Cool Blue', hex: '#EFF6FF' },
  { name: 'Indigo Tint', hex: '#EEF2FF' },
  { name: 'Warm Cream', hex: '#FEFCE8' },
  { name: 'Soft Gray', hex: '#E2E8F0' },
  { name: 'Dark Navy', hex: '#172033' },
  { name: 'Black', hex: '#000000' },
];

export const SHAPE_COLOR_PRESETS = [
  '#172033',
  '#2563EB',
  '#4F46E5',
  '#0F766E',
  '#DC2626',
  '#D97706',
  '#E2E8F0',
  '#FFFFFF',
];

export interface SavedEditorDesign {
  id: string;
  name: string;
  presetId: CanvasPresetId;
  width: number;
  height: number;
  widthMm: number;
  heightMm: number;
  unit?: DimensionUnit;
  backgroundColor: string;
  transparentBg: boolean;
  canvasJson: string;
  qrPayload: string;
  qrCustomization: QrCustomization;
  qrFrame: QrFrameOptions;
  updatedAt: number;
  thumbnailDataUrl?: string;
}

export type SharedPdfPageSize = 'a4' | 'a5' | 'a3' | 'letter' | 'canvas';
export type SharedPdfOrientation = 'auto' | 'portrait' | 'landscape';

export interface StudioPrintSettings {
  pdfPageSize: SharedPdfPageSize;
  pdfOrientation: SharedPdfOrientation;
  marginMm: number;
  bleedMm: number;
  showCropMarks: boolean;
  printBackground: boolean;
  fitToPage: boolean;
  preserveVectors: boolean;
}

export const DEFAULT_STUDIO_PRINT_SETTINGS: StudioPrintSettings = {
  pdfPageSize: 'canvas',
  pdfOrientation: 'auto',
  marginMm: 8,
  bleedMm: 0,
  showCropMarks: true,
  printBackground: true,
  fitToPage: true,
  preserveVectors: true,
};

/**
 * Single source of truth shared across the QR Generator, Design Studio, and
 * unified PNG / SVG / PDF Download System.
 */
export interface SharedDesignDocument {
  designId: string;
  designName: string;
  presetId: CanvasPresetId;
  width: number;
  height: number;
  widthMm: number;
  heightMm: number;
  unit: DimensionUnit;
  backgroundColor: string;
  transparentBg: boolean;
  qrFrame: QrFrameOptions;
  printSettings: StudioPrintSettings;
  canvasJson: string | null;
  hasCustomEdits: boolean;
  previewDataUrl: string | null;
  objectCount: number;
  updatedAt: number;
}

export function getPresetById(id: CanvasPresetId): CanvasPreset | undefined {
  return CANVAS_PRESETS.find((p) => p.id === id);
}

export function createEditorId(prefix = 'obj'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialSharedDesignDocument(): SharedDesignDocument {
  return {
    designId: createEditorId('design'),
    designName: 'Untitled QR Design',
    presetId: 'a4-portrait',
    width: 794,
    height: 1123,
    widthMm: 210,
    heightMm: 297,
    unit: 'mm',
    backgroundColor: '#FFFFFF',
    transparentBg: false,
    qrFrame: { ...DEFAULT_QR_FRAME },
    printSettings: { ...DEFAULT_STUDIO_PRINT_SETTINGS },
    canvasJson: null,
    hasCustomEdits: false,
    previewDataUrl: null,
    objectCount: 0,
    updatedAt: Date.now(),
  };
}

