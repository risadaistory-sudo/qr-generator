import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cache,
  Canvas,
  Circle,
  Ellipse,
  FabricImage,
  FabricObject,
  Line,
  Polygon,
  Rect,
  Textbox,
  Triangle,
} from 'fabric';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Bold,
  Circle as CircleIcon,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileDown,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  ImagePlus,
  Italic,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Minus,
  MousePointer2,
  Plus,
  Printer,
  QrCode,
  Redo2,
  RotateCw,
  Save,
  Settings2,
  Shapes,
  Square,
  Star,
  Trash2,
  Triangle as TriangleIcon,
  Type,
  Underline,
  Undo2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ErrorCorrectionLevel,
  QrCustomization,
  QrGradientDirection,
} from '../types/qr';
import {
  CANVAS_BG_PRESETS,
  CANVAS_PRESETS,
  CanvasPresetId,
  createEditorId,
  DEFAULT_QR_FRAME,
  DimensionUnit,
  EDITOR_CUSTOM_PROPS,
  EditorObjectKind,
  EditorTool,
  formatPageDimensions,
  QrFrameOptions,
  SavedEditorDesign,
  SHAPE_COLOR_PRESETS,
  SharedDesignDocument,
} from '../types/editor';
import {
  FG_COLOR_PRESETS,
  FINDER_STYLE_OPTIONS,
  MODULE_STYLE_OPTIONS,
} from '../data/siteContent';
import { buildStarPoints, renderQrObjectDataUrl } from '../lib/qrObjectRenderer';
import {
  deleteEditorDesign,
  listSavedEditorDesigns,
  saveEditorDesign,
} from '../lib/editorStorage';
import { normalizeHex } from '../lib/qrPayload';
import {
  attemptDirectAnchorDownload,
  PreparedExport,
  revokePreparedExport,
} from '../lib/downloadManager';
import {
  computeElementReflowPlan,
  prepareCompleteStudioPdfExport,
  prepareCompleteStudioPngExport,
  prepareCompleteStudioSvgExport,
  ReflowBox,
  refreshQrObjectsOnCanvas,
  renderCompleteStudioCanvas,
  renderCompleteStudioPrintDataUrl,
  renderCompleteStudioPrintPreviewDataUrl,
  resolveStudioPdfLayout,
  shouldUseAnonymousCors,
  StudioPdfOrientation,
  StudioPdfPageSize,
} from '../lib/studioExport';
import { ExportFallbackModal } from './ExportFallbackModal';
import { PageSizeDialog, PageSizeSelection } from './PageSizeDialog';
import {
  DEFAULT_FONT_ENTRY,
  findFontEntry,
  FONT_WEIGHT_OPTIONS,
  FontEntry,
} from '../data/fonts';
import {
  ensureFontLoaded,
} from '../lib/fontLoader';
import { FontPicker } from './FontPicker';
import { FinderStyleIcon, ModuleStyleIcon } from './QrStyleIcons';
import { SmartLogoPicker } from './SmartLogoPicker';

interface FreeformEditorModalProps {
  open: boolean;
  onClose: () => void;
  payload: string;
  fileBase: string;
  customization: QrCustomization;
  onChangeCustomization: (next: QrCustomization) => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
  designDoc: SharedDesignDocument;
  onChangeDesignDoc: (next: SharedDesignDocument) => void;
}

type SidebarTab = 'shapes' | 'qr' | 'layers' | 'canvas';
type MobilePane = 'canvas' | 'tools' | 'edit';

interface ExtendedFabricObject extends FabricObject {
  id?: string;
  customKind?: EditorObjectKind;
  layerName?: string;
  qrFrame?: QrFrameOptions;
}

interface SelectedSnapshot {
  id: string;
  kind: EditorObjectKind;
  layerName: string;
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  // Text
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  fontStyle?: string;
  underline?: boolean;
  textAlign?: string;
  fill?: string;
  textBackgroundColor?: string;
  lineHeight?: number;
  charSpacing?: number;
  // Shape
  stroke?: string;
  strokeWidth?: number;
  rx?: number;
  isLine?: boolean;
  // Image
  flipX?: boolean;
  flipY?: boolean;
}

interface LayerItem {
  id: string;
  kind: EditorObjectKind;
  name: string;
  visible: boolean;
  locked: boolean;
}

const MAX_HISTORY = 40;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

function applyInteractiveStyle(obj: FabricObject): void {
  obj.set({
    cornerColor: '#2563EB',
    cornerStrokeColor: '#FFFFFF',
    borderColor: '#2563EB',
    cornerStyle: 'circle',
    cornerSize: 12,
    touchCornerSize: 28,
    transparentCorners: false,
    padding: 5,
    borderScaleFactor: 1.5,
  });
}

function isTextObj(obj: FabricObject): obj is Textbox {
  return obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text';
}

function readObjectSnapshot(obj: ExtendedFabricObject): SelectedSnapshot {
  const kind: EditorObjectKind = obj.customKind || (isTextObj(obj) ? 'text' : 'shape');
  const base: SelectedSnapshot = {
    id: obj.id || '',
    kind,
    layerName: obj.layerName || kind,
    left: Math.round(obj.left ?? 0),
    top: Math.round(obj.top ?? 0),
    width: Math.round(obj.getScaledWidth()),
    height: Math.round(obj.getScaledHeight()),
    angle: Math.round((obj.angle ?? 0) % 360),
    opacity: Math.round((obj.opacity ?? 1) * 100),
    locked: Boolean(obj.lockMovementX && obj.lockMovementY),
    visible: obj.visible !== false,
  };

  if (isTextObj(obj)) {
    return {
      ...base,
      text: obj.text || '',
      fontFamily: obj.fontFamily || DEFAULT_FONT_ENTRY.value,
      fontSize: Math.round(obj.fontSize ?? 36),
      fontWeight: obj.fontWeight ?? 'normal',
      fontStyle: obj.fontStyle ?? 'normal',
      underline: Boolean(obj.underline),
      textAlign: obj.textAlign || 'left',
      fill: typeof obj.fill === 'string' ? obj.fill : '#172033',
      textBackgroundColor: obj.textBackgroundColor || '',
      lineHeight: Number((obj.lineHeight ?? 1.2).toFixed(2)),
      charSpacing: Math.round(obj.charSpacing ?? 0),
    };
  }

  if (kind === 'image') {
    return {
      ...base,
      flipX: Boolean(obj.flipX),
      flipY: Boolean(obj.flipY),
    };
  }

  if (kind === 'shape') {
    const isLine = obj.type === 'line';
    return {
      ...base,
      fill: typeof obj.fill === 'string' ? obj.fill : 'transparent',
      stroke: typeof obj.stroke === 'string' ? obj.stroke : '#172033',
      strokeWidth: obj.strokeWidth ?? 0,
      rx: 'rx' in obj && typeof obj.rx === 'number' ? Math.round(obj.rx) : 0,
      isLine,
    };
  }

  return base;
}

export function FreeformEditorModal({
  open,
  onClose,
  payload,
  fileBase,
  customization,
  onChangeCustomization,
  onNotify,
  designDoc,
  onChangeDesignDoc,
}: FreeformEditorModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImageInputRef = useRef<HTMLInputElement | null>(null);

  const isRestoringRef = useRef(false);
  const activeToolRef = useRef<EditorTool>('select');
  const clipboardRef = useRef<ExtendedFabricObject | null>(null);
  const snapLinesRef = useRef<{ v: boolean; h: boolean }>({ v: false, h: false });
  const textSaveTimerRef = useRef<number | null>(null);
  const previewSyncTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);
  const hasCustomEditsRef = useRef(false);
  const designDocRef = useRef<SharedDesignDocument>(designDoc);
  const onChangeDesignDocRef = useRef(onChangeDesignDoc);
  const logicalSizeRef = useRef<{ w: number; h: number }>({ w: 794, h: 1123 });
  const customizationRef = useRef<QrCustomization>(customization);
  const qrFrameRef = useRef<QrFrameOptions>(DEFAULT_QR_FRAME);
  const payloadRef = useRef<string>(payload);

  // Canvas & Design State (defaults to printable A4 Portrait)
  const [designId, setDesignId] = useState<string>(() => createEditorId('design'));
  const [designName, setDesignName] = useState<string>('Untitled QR Design');
  const [presetId, setPresetId] = useState<CanvasPresetId>('a4-portrait');
  const [canvasW, setCanvasW] = useState<number>(794);
  const [canvasH, setCanvasH] = useState<number>(1123);
  const [printWidthMm, setPrintWidthMm] = useState<number>(210);
  const [printHeightMm, setPrintHeightMm] = useState<number>(297);
  const [pageUnit, setPageUnit] = useState<DimensionUnit>('mm');
  const [canvasBg, setCanvasBg] = useState<string>('#FFFFFF');
  const [canvasTransparent, setCanvasTransparent] = useState<boolean>(false);

  // Page Size Setup & Print Layout Guides
  const [pageSizeDialogOpen, setPageSizeDialogOpen] = useState<boolean>(false);
  const [isInitialPageSetup, setIsInitialPageSetup] = useState<boolean>(false);
  const [showPrintGuides, setShowPrintGuides] = useState<boolean>(true);
  const showGuidesRef = useRef<boolean>(true);
  const printMarginsRef = useRef<{ marginMm: number; bleedMm: number; wMm: number; hMm: number }>({
    marginMm: 8,
    bleedMm: 0,
    wMm: 210,
    hMm: 297,
  });
  const isExportingRef = useRef<boolean>(false);

  // QR Frame Options (border, background, radius, padding)
  const [qrFrame, setQrFrame] = useState<QrFrameOptions>({ ...DEFAULT_QR_FRAME });

  // Editor UI State
  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('shapes');
  const [mobilePane, setMobilePane] = useState<MobilePane>('canvas');
  const [zoomMult, setZoomMult] = useState<number>(1);
  const [fitScale, setFitScale] = useState<number>(0.55);
  const [selected, setSelected] = useState<SelectedSnapshot | null>(null);
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [hasClipboard, setHasClipboard] = useState<boolean>(false);
  const [busyExport, setBusyExport] = useState<'png' | 'svg' | 'pdf' | 'print' | null>(null);
  const [fallbackModalItem, setFallbackModalItem] = useState<PreparedExport | null>(null);
  const [lastExport, setLastExport] = useState<PreparedExport | null>(null);
  const lastExportRef = useRef<PreparedExport | null>(null);

  // Print & PDF Export Options (A4 / A5 / A3 / Letter / Canvas Exact)
  const [pdfDialogOpen, setPdfDialogOpen] = useState<boolean>(false);
  const [pdfPageSize, setPdfPageSize] = useState<StudioPdfPageSize>('canvas');
  const [pdfOrientation, setPdfOrientation] = useState<StudioPdfOrientation>('auto');
  const [pdfMarginMm, setPdfMarginMm] = useState<number>(8);
  const [pdfBleedMm, setPdfBleedMm] = useState<number>(0);
  const [pdfCropMarks, setPdfCropMarks] = useState<boolean>(true);
  const [pdfPrintBg, setPdfPrintBg] = useState<boolean>(true);
  const [pdfFitToPage, setPdfFitToPage] = useState<boolean>(true);
  const [pdfPreserveVectors, setPdfPreserveVectors] = useState<boolean>(true);
  const [printPreviewUrl, setPrintPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    showGuidesRef.current = showPrintGuides;
    fabricRef.current?.requestRenderAll();
  }, [showPrintGuides]);

  useEffect(() => {
    printMarginsRef.current = {
      marginMm: pdfMarginMm,
      bleedMm: pdfBleedMm,
      wMm: printWidthMm,
      hMm: printHeightMm,
    };
    fabricRef.current?.requestRenderAll();
  }, [pdfMarginMm, pdfBleedMm, printWidthMm, printHeightMm]);

  useEffect(() => {
    return () => {
      if (lastExportRef.current) revokePreparedExport(lastExportRef.current, 0);
    };
  }, []);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState<boolean>(false);
  const [savedDesigns, setSavedDesigns] = useState<SavedEditorDesign[]>([]);
  const [canvasReady, setCanvasReady] = useState<boolean>(false);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  useEffect(() => {
    logicalSizeRef.current = { w: canvasW, h: canvasH };
  }, [canvasW, canvasH]);

  useEffect(() => {
    customizationRef.current = customization;
  }, [customization]);

  useEffect(() => {
    qrFrameRef.current = qrFrame;
  }, [qrFrame]);

  useEffect(() => {
    payloadRef.current = payload;
  }, [payload]);

  useEffect(() => {
    designDocRef.current = designDoc;
  }, [designDoc]);

  useEffect(() => {
    onChangeDesignDocRef.current = onChangeDesignDoc;
  }, [onChangeDesignDoc]);

  // Keep latest metadata values readable from async canvas callbacks without stale closures
  const metaRef = useRef({
    designId,
    designName,
    presetId,
    canvasW,
    canvasH,
    printWidthMm,
    printHeightMm,
    pageUnit,
    canvasBg,
    canvasTransparent,
    qrFrame,
    pdfPageSize,
    pdfOrientation,
    pdfMarginMm,
    pdfBleedMm,
    pdfCropMarks,
    pdfPrintBg,
    pdfFitToPage,
    pdfPreserveVectors,
  });

  useEffect(() => {
    metaRef.current = {
      designId,
      designName,
      presetId,
      canvasW,
      canvasH,
      printWidthMm,
      printHeightMm,
      pageUnit,
      canvasBg,
      canvasTransparent,
      qrFrame,
      pdfPageSize,
      pdfOrientation,
      pdfMarginMm,
      pdfBleedMm,
      pdfCropMarks,
      pdfPrintBg,
      pdfFitToPage,
      pdfPreserveVectors,
    };
  }, [
    designId,
    designName,
    presetId,
    canvasW,
    canvasH,
    printWidthMm,
    printHeightMm,
    pageUnit,
    canvasBg,
    canvasTransparent,
    qrFrame,
    pdfPageSize,
    pdfOrientation,
    pdfMarginMm,
    pdfBleedMm,
    pdfCropMarks,
    pdfPrintBg,
    pdfFitToPage,
    pdfPreserveVectors,
  ]);

  const effectiveScale = useMemo(
    () => Math.max(0.15, Math.min(2.5, fitScale * zoomMult)),
    [fitScale, zoomMult]
  );

  // Sync layers & active object inspector from Fabric canvas
  const syncFromCanvas = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const objs = fc.getObjects() as ExtendedFabricObject[];
    const list: LayerItem[] = objs
      .map((obj, idx) => {
        const id = obj.id || createEditorId('obj');
        obj.id = id;
        const kind: EditorObjectKind =
          obj.customKind || (isTextObj(obj) ? 'text' : 'shape');
        obj.customKind = kind;
        const name =
          obj.layerName ||
          (kind === 'qr'
            ? 'QR Code'
            : kind === 'text' && isTextObj(obj)
            ? (obj.text || 'Text').slice(0, 22)
            : kind === 'image'
            ? 'Image'
            : 'Shape');
        return {
          id,
          kind,
          name: kind === 'text' && isTextObj(obj) ? (obj.text || 'Text').slice(0, 22) : name || `Layer ${idx + 1}`,
          visible: obj.visible !== false,
          locked: Boolean(obj.lockMovementX && obj.lockMovementY),
        };
      })
      .reverse(); // Topmost layer first
    setLayers(list);

    const active = fc.getActiveObject() as ExtendedFabricObject | undefined;
    if (active && active.type !== 'activeselection') {
      setSelected(readObjectSnapshot(active));
    } else {
      setSelected(null);
    }
  }, []);

  const serializeCanvas = useCallback((): string => {
    const fc = fabricRef.current;
    if (!fc) return '';
    return JSON.stringify(fc.toObject(EDITOR_CUSTOM_PROPS));
  }, []);

  const buildSharedSnapshot = useCallback(
    (params?: {
      markEdited?: boolean;
      canvasJson?: string;
      previewDataUrl?: string | null;
      overrides?: Partial<SharedDesignDocument>;
    }): SharedDesignDocument | null => {
      const fc = fabricRef.current;
      const m = metaRef.current;
      const json = params?.canvasJson ?? (fc ? JSON.stringify(fc.toObject(EDITOR_CUSTOM_PROPS)) : designDocRef.current.canvasJson);
      if (!json) return null;

      if (params?.markEdited) {
        hasCustomEditsRef.current = true;
      }

      const nextDoc: SharedDesignDocument = {
        designId: m.designId,
        designName: m.designName,
        presetId: m.presetId,
        width: m.canvasW,
        height: m.canvasH,
        widthMm: m.printWidthMm,
        heightMm: m.printHeightMm,
        unit: m.pageUnit,
        backgroundColor: m.canvasBg,
        transparentBg: m.canvasTransparent,
        qrFrame: { ...m.qrFrame },
        printSettings: {
          pdfPageSize: m.pdfPageSize,
          pdfOrientation: m.pdfOrientation,
          marginMm: m.pdfMarginMm,
          bleedMm: m.pdfBleedMm,
          showCropMarks: m.pdfCropMarks,
          printBackground: m.pdfPrintBg,
          fitToPage: m.pdfFitToPage,
          preserveVectors: m.pdfPreserveVectors,
        },
        canvasJson: json,
        hasCustomEdits: hasCustomEditsRef.current,
        previewDataUrl:
          params?.previewDataUrl !== undefined
            ? params.previewDataUrl
            : designDocRef.current.previewDataUrl,
        objectCount: fc ? fc.getObjects().length : designDocRef.current.objectCount,
        updatedAt: Date.now(),
        ...params?.overrides,
      };
      return nextDoc;
    },
    []
  );

  const schedulePreviewThumbnailSync = useCallback(
    (delayMs = 260) => {
      if (previewSyncTimerRef.current) window.clearTimeout(previewSyncTimerRef.current);
      previewSyncTimerRef.current = window.setTimeout(async () => {
        const fc = fabricRef.current;
        if (!fc || !hydratedRef.current || !hasCustomEditsRef.current || isExportingRef.current) {
          return;
        }
        const m = metaRef.current;
        try {
          isExportingRef.current = true;
          const prevSnap = snapLinesRef.current;
          snapLinesRef.current = { v: false, h: false };
          const thumb = await renderCompleteStudioPrintPreviewDataUrl({
            fc,
            logicalW: m.canvasW,
            logicalH: m.canvasH,
            canvasBg: m.canvasBg,
            transparent: m.canvasTransparent,
            printBackground: true,
            maxDimOverride: 720,
          });
          snapLinesRef.current = prevSnap;
          const nextDoc = buildSharedSnapshot({ previewDataUrl: thumb });
          if (nextDoc) {
            designDocRef.current = nextDoc;
            onChangeDesignDocRef.current(nextDoc);
          }
        } catch {
          // Preview thumbnail failure never blocks editing or export
        } finally {
          isExportingRef.current = false;
        }
      }, delayMs);
    },
    [buildSharedSnapshot]
  );

  const flushSharedDocument = useCallback(
    async (options?: {
      markEdited?: boolean;
      generatePreview?: boolean;
      overrides?: Partial<SharedDesignDocument>;
    }) => {
      if (previewSyncTimerRef.current) {
        window.clearTimeout(previewSyncTimerRef.current);
        previewSyncTimerRef.current = null;
      }
      const fc = fabricRef.current;
      if (!fc || !hydratedRef.current) return;

      const immediate = buildSharedSnapshot({
        markEdited: options?.markEdited,
        overrides: options?.overrides,
      });
      if (immediate) {
        designDocRef.current = immediate;
        onChangeDesignDocRef.current(immediate);
      }

      if (options?.generatePreview && hasCustomEditsRef.current) {
        const m = metaRef.current;
        try {
          const prevSnap = snapLinesRef.current;
          snapLinesRef.current = { v: false, h: false };
          isExportingRef.current = true;
          const thumb = await renderCompleteStudioPrintPreviewDataUrl({
            fc,
            logicalW: m.canvasW,
            logicalH: m.canvasH,
            canvasBg: m.canvasBg,
            transparent: m.canvasTransparent,
            printBackground: true,
            maxDimOverride: 720,
          });
          snapLinesRef.current = prevSnap;
          const withThumb = buildSharedSnapshot({
            previewDataUrl: thumb,
            overrides: options?.overrides,
          });
          if (withThumb) {
            designDocRef.current = withThumb;
            onChangeDesignDocRef.current(withThumb);
          }
        } catch {
          // Keep serialized doc even if preview snapshot fails
        } finally {
          isExportingRef.current = false;
        }
      }
    },
    [buildSharedSnapshot]
  );

  const pushHistory = useCallback(() => {
    if (isRestoringRef.current) return;
    const json = serializeCanvas();
    if (!json) return;
    setUndoStack((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === json) return prev;
      return [...prev.slice(-(MAX_HISTORY - 1)), json];
    });
    setRedoStack([]);
    if (hydratedRef.current) {
      const nextDoc = buildSharedSnapshot({ markEdited: true, canvasJson: json });
      if (nextDoc) {
        designDocRef.current = nextDoc;
        onChangeDesignDocRef.current(nextDoc);
        schedulePreviewThumbnailSync();
      }
    }
  }, [serializeCanvas, buildSharedSnapshot, schedulePreviewThumbnailSync]);

  const applyScaleToCanvas = useCallback(
    (scale: number, w = logicalSizeRef.current.w, h = logicalSizeRef.current.h) => {
      const fc = fabricRef.current;
      if (!fc) return;
      fc.setDimensions({
        width: Math.max(100, Math.round(w * scale)),
        height: Math.max(100, Math.round(h * scale)),
      });
      fc.setZoom(scale);
      fc.requestRenderAll();
    },
    []
  );

  // Compute responsive fit scale inside stage
  const recomputeFitScale = useCallback(
    (w = logicalSizeRef.current.w, h = logicalSizeRef.current.h) => {
      const el = stageRef.current;
      if (!el) return 0.5;
      const rect = el.getBoundingClientRect();
      const padX = rect.width < 520 ? 28 : 64;
      const padY = rect.height < 520 ? 28 : 64;
      const availW = Math.max(180, rect.width - padX);
      const availH = Math.max(180, rect.height - padY);
      const next = Math.min(availW / w, availH / h, 1.2);
      setFitScale(next);
      return next;
    },
    []
  );

  // Add the live QR code as an independent, blank-canvas Fabric object
  const addQrObjectToCanvas = useCallback(
    async (
      fc: Canvas,
      targetPayload: string,
      custom: QrCustomization,
      frame: QrFrameOptions,
      logicalW: number,
      logicalH: number
    ) => {
      const dataUrl = await renderQrObjectDataUrl(targetPayload, custom, frame, 1024);
      const img = await FabricImage.fromURL(
        dataUrl,
        shouldUseAnonymousCors(dataUrl) ? { crossOrigin: 'anonymous' } : undefined
      );
      const targetSize = Math.round(Math.min(logicalW, logicalH) * 0.42);
      const scale = targetSize / (img.width || 1024);

      const ext = img as ExtendedFabricObject;
      ext.id = 'qr-object';
      ext.customKind = 'qr';
      ext.layerName = 'QR Code';
      ext.qrFrame = { ...frame };
      img.set({
        left: logicalW / 2,
        top: logicalH / 2,
        scaleX: scale,
        scaleY: scale,
        originX: 'center',
        originY: 'center',
      });
      applyInteractiveStyle(img);
      fc.add(img);
      fc.setActiveObject(img);
      fc.requestRenderAll();
    },
    []
  );

  // Update existing QR code object(s) in-place preserving exact position, scale, angle & opacity
  const refreshQrObjectInPlace = useCallback(
    async (custom: QrCustomization, frame: QrFrameOptions) => {
      const fc = fabricRef.current;
      if (!fc || !payloadRef.current) return;
      const qrObjs = (fc.getObjects() as ExtendedFabricObject[]).filter(
        (o) => o.customKind === 'qr'
      );
      if (qrObjs.length === 0) return;

      const dataUrl = await renderQrObjectDataUrl(
        payloadRef.current,
        custom,
        frame,
        1024
      );
      for (const obj of qrObjs) {
        if (obj instanceof FabricImage) {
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
          (obj as ExtendedFabricObject).qrFrame = { ...frame };
          obj.setCoords();
        }
      }
      fc.requestRenderAll();
      syncFromCanvas();
    },
    [syncFromCanvas]
  );

  // Lock body scroll while editor is open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Mount & initialize Fabric.js canvas cleanly on open (hydrating from shared designDoc when present)
  useEffect(() => {
    if (!open || !canvasElRef.current) return;

    const incoming = designDocRef.current;
    const isResuming = Boolean(incoming.hasCustomEdits && incoming.canvasJson);
    hydratedRef.current = false;
    hasCustomEditsRef.current = isResuming;

    setSavedDesigns(listSavedEditorDesigns());
    setDesignId(incoming.designId || createEditorId('design'));
    setDesignName(incoming.designName || 'Untitled QR Design');
    setPresetId(incoming.presetId || 'a4-portrait');
    setCanvasW(incoming.width || 794);
    setCanvasH(incoming.height || 1123);
    setPrintWidthMm(incoming.widthMm || 210);
    setPrintHeightMm(incoming.heightMm || 297);
    setPageUnit(incoming.unit || 'mm');
    setCanvasBg(incoming.backgroundColor || '#FFFFFF');
    setCanvasTransparent(Boolean(incoming.transparentBg));
    setQrFrame(incoming.qrFrame ? { ...incoming.qrFrame } : { ...DEFAULT_QR_FRAME });
    setPdfPageSize(incoming.printSettings?.pdfPageSize || 'canvas');
    setPdfOrientation(incoming.printSettings?.pdfOrientation || 'auto');
    setPdfMarginMm(incoming.printSettings?.marginMm ?? 8);
    setPdfBleedMm(incoming.printSettings?.bleedMm ?? 0);
    setPdfCropMarks(incoming.printSettings?.showCropMarks ?? true);
    setPdfPrintBg(incoming.printSettings?.printBackground ?? true);
    setPdfFitToPage(incoming.printSettings?.fitToPage ?? true);
    setPdfPreserveVectors(incoming.printSettings?.preserveVectors ?? true);
    logicalSizeRef.current = { w: incoming.width || 794, h: incoming.height || 1123 };

    setActiveTool('select');
    setZoomMult(1);
    setUndoStack([]);
    setRedoStack([]);
    setMobilePane('canvas');
    setIsInitialPageSetup(!isResuming);
    setPageSizeDialogOpen(!isResuming);

    const fc = new Canvas(canvasElRef.current, {
      width: 540,
      height: 540,
      backgroundColor: incoming.transparentBg ? '' : incoming.backgroundColor || '#FFFFFF',
      preserveObjectStacking: true,
      selection: true,
      stopContextMenu: true,
    });
    fabricRef.current = fc;
    setCanvasReady(true);

    // Center snap guides during drag
    fc.on('object:moving', (opt) => {
      const obj = opt.target;
      if (!obj) return;
      const cx = logicalSizeRef.current.w / 2;
      const cy = logicalSizeRef.current.h / 2;
      const tol = 10 / Math.max(0.25, fc.getZoom());
      let snapV = false;
      let snapH = false;

      if (Math.abs((obj.left ?? 0) - cx) < tol) {
        obj.set({ left: cx });
        snapV = true;
      }
      if (Math.abs((obj.top ?? 0) - cy) < tol) {
        obj.set({ top: cy });
        snapH = true;
      }
      snapLinesRef.current = { v: snapV, h: snapH };
      syncFromCanvas();
    });

    fc.on('object:scaling', () => syncFromCanvas());
    fc.on('object:rotating', () => syncFromCanvas());
    fc.on('mouse:up', () => {
      if (snapLinesRef.current.v || snapLinesRef.current.h) {
        snapLinesRef.current = { v: false, h: false };
        fc.requestRenderAll();
      }
    });

    // Draw non-exportable safe print margin guides & center snap lines in viewport space
    fc.on('after:render', () => {
      if (isExportingRef.current) return;
      const ctx = fc.getContext();
      if (!ctx) return;
      const z = fc.getZoom();
      const viewW = logicalSizeRef.current.w * z;
      const viewH = logicalSizeRef.current.h * z;

      if (showGuidesRef.current && printMarginsRef.current.marginMm > 0) {
        const { marginMm, wMm, hMm } = printMarginsRef.current;
        const gx = (marginMm / Math.max(1, wMm)) * viewW;
        const gy = (marginMm / Math.max(1, hMm)) * viewH;
        if (gx > 2 && gy > 2 && gx * 2 < viewW && gy * 2 < viewH) {
          ctx.save();
          ctx.strokeStyle = 'rgba(37, 99, 235, 0.28)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(gx, gy, viewW - gx * 2, viewH - gy * 2);
          ctx.restore();
        }
      }

      const { v, h } = snapLinesRef.current;
      if (!v && !h) return;
      const midX = viewW / 2;
      const midY = viewH / 2;
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      if (v) {
        ctx.beginPath();
        ctx.moveTo(midX, 0);
        ctx.lineTo(midX, viewH);
        ctx.stroke();
      }
      if (h) {
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(viewW, midY);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Selection & state listeners
    const onSelection = () => syncFromCanvas();
    fc.on('selection:created', onSelection);
    fc.on('selection:updated', onSelection);
    fc.on('selection:cleared', onSelection);

    fc.on('object:modified', () => {
      syncFromCanvas();
      pushHistory();
    });
    fc.on('object:added', () => {
      if (!isRestoringRef.current) syncFromCanvas();
    });
    fc.on('object:removed', () => {
      if (!isRestoringRef.current) syncFromCanvas();
    });
    fc.on('text:changed', () => {
      syncFromCanvas();
      if (textSaveTimerRef.current) window.clearTimeout(textSaveTimerRef.current);
      textSaveTimerRef.current = window.setTimeout(() => pushHistory(), 450);
    });

    // Click anywhere on canvas when Text tool is active -> drop editable Textbox & start typing
    fc.on('mouse:down', (opt) => {
      if (activeToolRef.current !== 'text') return;
      if (opt.target) return; // Don't overwrite existing object click
      const ptr = fc.getScenePoint(opt.e);
      const w = logicalSizeRef.current.w;
      const textbox = new Textbox('Type here', {
        left: ptr.x,
        top: ptr.y,
        width: Math.min(420, Math.round(w * 0.44)),
        fontSize: Math.max(28, Math.round(w * 0.048)),
        fontFamily: DEFAULT_FONT_ENTRY.value,
        fontWeight: '600',
        fill: '#172033',
        textAlign: 'left',
        originX: 'center',
        originY: 'center',
        lineHeight: 1.2,
      });
      const ext = textbox as ExtendedFabricObject;
      ext.id = createEditorId('txt');
      ext.customKind = 'text';
      ext.layerName = 'Text';
      applyInteractiveStyle(textbox);
      fc.add(textbox);
      fc.setActiveObject(textbox);
      textbox.enterEditing();
      textbox.selectAll();
      setActiveTool('select');
      fc.requestRenderAll();
      syncFromCanvas();
      pushHistory();
    });

    // Hydrate from shared designDoc if previously edited, otherwise place the live QR on a fresh page
    const initTimer = window.setTimeout(async () => {
      const targetW = incoming.width || 794;
      const targetH = incoming.height || 1123;
      const s = recomputeFitScale(targetW, targetH);
      applyScaleToCanvas(s, targetW, targetH);

      isRestoringRef.current = true;
      try {
        if (isResuming && incoming.canvasJson) {
          await fc.loadFromJSON(JSON.parse(incoming.canvasJson));
          fc.backgroundColor = incoming.transparentBg
            ? ''
            : incoming.backgroundColor || '#FFFFFF';
          (fc.getObjects() as ExtendedFabricObject[]).forEach((o) => applyInteractiveStyle(o));
          await refreshQrObjectsOnCanvas(
            fc,
            payloadRef.current,
            customizationRef.current,
            incoming.qrFrame || DEFAULT_QR_FRAME
          );
          fc.requestRenderAll();
        } else {
          await addQrObjectToCanvas(
            fc,
            payloadRef.current,
            customizationRef.current,
            incoming.qrFrame || DEFAULT_QR_FRAME,
            targetW,
            targetH
          );
        }
      } catch {
        fc.clear();
        await addQrObjectToCanvas(
          fc,
          payloadRef.current,
          customizationRef.current,
          DEFAULT_QR_FRAME,
          targetW,
          targetH
        );
      } finally {
        isRestoringRef.current = false;
      }

      hydratedRef.current = true;
      syncFromCanvas();
      const baseJson = JSON.stringify(fc.toObject(EDITOR_CUSTOM_PROPS));
      setUndoStack([baseJson]);
      setRedoStack([]);
      if (isResuming) {
        const nextDoc = buildSharedSnapshot({ canvasJson: baseJson });
        if (nextDoc) {
          designDocRef.current = nextDoc;
          onChangeDesignDocRef.current(nextDoc);
        }
      }
    }, 30);

    return () => {
      window.clearTimeout(initTimer);
      if (textSaveTimerRef.current) window.clearTimeout(textSaveTimerRef.current);
      if (previewSyncTimerRef.current) window.clearTimeout(previewSyncTimerRef.current);
      hydratedRef.current = false;
      fc.dispose();
      fabricRef.current = null;
      setCanvasReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Re-fit zoom smoothly on viewport resize / mobile tab switch
  useEffect(() => {
    if (!open || !canvasReady) return;
    const handleResize = () => {
      const nextFit = recomputeFitScale(canvasW, canvasH);
      applyScaleToCanvas(Math.max(0.15, Math.min(2.5, nextFit * zoomMult)), canvasW, canvasH);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', handleResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [open, canvasReady, canvasW, canvasH, zoomMult, mobilePane, recomputeFitScale, applyScaleToCanvas]);

  // Apply canvas background color or transparency and sync shared document
  useEffect(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    fc.backgroundColor = canvasTransparent ? '' : canvasBg;
    fc.requestRenderAll();
    if (hydratedRef.current && !isRestoringRef.current) {
      const changed =
        canvasBg !== designDocRef.current.backgroundColor ||
        canvasTransparent !== designDocRef.current.transparentBg;
      if (changed) {
        const nextDoc = buildSharedSnapshot({ markEdited: true });
        if (nextDoc) {
          designDocRef.current = nextDoc;
          onChangeDesignDocRef.current(nextDoc);
          schedulePreviewThumbnailSync(220);
        }
      }
    }
  }, [canvasBg, canvasTransparent, canvasReady, buildSharedSnapshot, schedulePreviewThumbnailSync]);

  // Keep shared document print settings & design name synchronized automatically
  useEffect(() => {
    if (!open || !hydratedRef.current || isRestoringRef.current) return;
    const prev = designDocRef.current;
    const printChanged =
      prev.printSettings.pdfPageSize !== pdfPageSize ||
      prev.printSettings.pdfOrientation !== pdfOrientation ||
      prev.printSettings.marginMm !== pdfMarginMm ||
      prev.printSettings.bleedMm !== pdfBleedMm ||
      prev.printSettings.showCropMarks !== pdfCropMarks ||
      prev.printSettings.printBackground !== pdfPrintBg ||
      prev.printSettings.fitToPage !== pdfFitToPage ||
      prev.printSettings.preserveVectors !== pdfPreserveVectors;
    const nameChanged = prev.designName !== designName;
    if (!printChanged && !nameChanged) return;
    const nextDoc = buildSharedSnapshot();
    if (nextDoc) {
      designDocRef.current = nextDoc;
      onChangeDesignDocRef.current(nextDoc);
    }
  }, [
    open,
    designName,
    pdfPageSize,
    pdfOrientation,
    pdfMarginMm,
    pdfBleedMm,
    pdfCropMarks,
    pdfPrintBg,
    pdfFitToPage,
    pdfPreserveVectors,
    buildSharedSnapshot,
  ]);

  const handleCloseEditor = useCallback(() => {
    void flushSharedDocument({ generatePreview: true }).finally(() => {
      onClose();
    });
  }, [flushSharedDocument, onClose]);

  // Restore snapshot helper (Undo / Redo)
  const restoreFromJson = useCallback(
    async (json: string) => {
      const fc = fabricRef.current;
      if (!fc) return;
      isRestoringRef.current = true;
      await fc.loadFromJSON(JSON.parse(json));
      fc.backgroundColor = canvasTransparent ? '' : canvasBg;
      (fc.getObjects() as ExtendedFabricObject[]).forEach((o) => applyInteractiveStyle(o));
      applyScaleToCanvas(effectiveScale, canvasW, canvasH);
      isRestoringRef.current = false;
      fc.requestRenderAll();
      syncFromCanvas();
    },
    [canvasBg, canvasTransparent, effectiveScale, canvasW, canvasH, applyScaleToCanvas, syncFromCanvas]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length <= 1) return prev;
      const current = prev[prev.length - 1];
      const target = prev[prev.length - 2];
      setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), current]);
      void restoreFromJson(target);
      return prev.slice(0, -1);
    });
  }, [restoreFromJson]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), target]);
      void restoreFromJson(target);
      return prev.slice(0, -1);
    });
  }, [restoreFromJson]);

  // Object operations: Add Text, Add Shape, Upload Image, Re-add QR
  const handleInsertTextCenter = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const offset = (fc.getObjects().length % 5) * 18;
    const textbox = new Textbox('Your text here', {
      left: canvasW / 2 + offset,
      top: Math.max(90, canvasH * 0.2) + offset,
      width: Math.min(480, Math.round(canvasW * 0.5)),
      fontSize: Math.max(28, Math.round(canvasW * 0.05)),
      fontFamily: DEFAULT_FONT_ENTRY.value,
      fontWeight: '600',
      fill: '#172033',
      textAlign: 'center',
      originX: 'center',
      originY: 'center',
      lineHeight: 1.2,
    });
    const ext = textbox as ExtendedFabricObject;
    ext.id = createEditorId('txt');
    ext.customKind = 'text';
    ext.layerName = 'Text';
    applyInteractiveStyle(textbox);
    fc.add(textbox);
    fc.setActiveObject(textbox);
    setActiveTool('select');
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
    if (window.innerWidth < 1024) setMobilePane('canvas');
  }, [canvasW, canvasH, syncFromCanvas, pushHistory]);

  const handleAddShape = useCallback(
    (shape: 'rect' | 'roundedRect' | 'circle' | 'ellipse' | 'triangle' | 'star' | 'line') => {
      const fc = fabricRef.current;
      if (!fc) return;
      const base = Math.round(Math.min(canvasW, canvasH) * 0.22);
      const offset = (fc.getObjects().length % 5) * 18;
      const left = canvasW / 2 + offset;
      const top = canvasH / 2 + offset;

      let obj: FabricObject;
      let label = 'Shape';

      if (shape === 'rect') {
        obj = new Rect({
          left,
          top,
          width: base,
          height: Math.round(base * 0.72),
          fill: '#2563EB',
          stroke: '#1D4ED8',
          strokeWidth: 0,
        });
        label = 'Rectangle';
      } else if (shape === 'roundedRect') {
        obj = new Rect({
          left,
          top,
          width: base,
          height: Math.round(base * 0.72),
          rx: 24,
          ry: 24,
          fill: '#EFF6FF',
          stroke: '#2563EB',
          strokeWidth: 6,
        });
        label = 'Rounded Box';
      } else if (shape === 'circle') {
        obj = new Circle({
          left,
          top,
          radius: Math.round(base * 0.45),
          fill: '#4F46E5',
          stroke: '#3730A3',
          strokeWidth: 0,
        });
        label = 'Circle';
      } else if (shape === 'ellipse') {
        obj = new Ellipse({
          left,
          top,
          rx: Math.round(base * 0.56),
          ry: Math.round(base * 0.34),
          fill: '#0F766E',
          stroke: '#115E59',
          strokeWidth: 0,
        });
        label = 'Ellipse';
      } else if (shape === 'triangle') {
        obj = new Triangle({
          left,
          top,
          width: base,
          height: Math.round(base * 0.9),
          fill: '#D97706',
          stroke: '#B45309',
          strokeWidth: 0,
        });
        label = 'Triangle';
      } else if (shape === 'star') {
        const pts = buildStarPoints(Math.round(base * 0.5), Math.round(base * 0.22), 5);
        obj = new Polygon(pts, {
          left,
          top,
          fill: '#2563EB',
          stroke: '#1D4ED8',
          strokeWidth: 0,
        });
        label = 'Star';
      } else {
        obj = new Line([-base * 0.7, 0, base * 0.7, 0], {
          left,
          top,
          stroke: '#172033',
          strokeWidth: 8,
          fill: 'transparent',
        });
        label = 'Line';
      }

      obj.set({ originX: 'center', originY: 'center' });
      const ext = obj as ExtendedFabricObject;
      ext.id = createEditorId('shp');
      ext.customKind = 'shape';
      ext.layerName = label;
      applyInteractiveStyle(obj);
      fc.add(obj);
      fc.setActiveObject(obj);
      setActiveTool('select');
      fc.requestRenderAll();
      syncFromCanvas();
      pushHistory();
      if (window.innerWidth < 1024) setMobilePane('canvas');
    },
    [canvasW, canvasH, syncFromCanvas, pushHistory]
  );

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>, replace = false) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      onNotify('Upload a PNG, JPG, WebP, or SVG image.', 'error');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      onNotify('Image must be 5 MB or smaller.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const fc = fabricRef.current;
      if (!fc) return;
      try {
        if (replace) {
          const active = fc.getActiveObject() as ExtendedFabricObject | undefined;
          if (active instanceof FabricImage && (active as ExtendedFabricObject).customKind === 'image') {
            const prevW = active.getScaledWidth();
            await active.setSrc(
              reader.result,
              shouldUseAnonymousCors(reader.result) ? { crossOrigin: 'anonymous' } : undefined
            );
            const newScale = prevW / (active.width || 1);
            active.set({ scaleX: newScale, scaleY: newScale });
            (active as ExtendedFabricObject).layerName = file.name.slice(0, 22);
            active.setCoords();
            fc.requestRenderAll();
            syncFromCanvas();
            pushHistory();
            onNotify('Image replaced.', 'success');
            return;
          }
        }

        const img = await FabricImage.fromURL(
          reader.result,
          shouldUseAnonymousCors(reader.result) ? { crossOrigin: 'anonymous' } : undefined
        );
        if (!img.width || !img.height) {
          throw new Error('Image has invalid dimensions.');
        }
        const maxDim = Math.min(canvasW, canvasH) * 0.45;
        const scale = Math.min(maxDim / (img.width || 1), maxDim / (img.height || 1), 1.5);
        const ext = img as ExtendedFabricObject;
        ext.id = createEditorId('img');
        ext.customKind = 'image';
        ext.layerName = file.name.slice(0, 22);
        img.set({
          left: canvasW / 2,
          top: canvasH / 2,
          scaleX: scale,
          scaleY: scale,
          originX: 'center',
          originY: 'center',
        });
        applyInteractiveStyle(img);
        fc.add(img);
        fc.setActiveObject(img);
        setActiveTool('select');
        fc.requestRenderAll();
        syncFromCanvas();
        pushHistory();
        onNotify(`Added "${file.name}" to canvas.`, 'success');
        if (window.innerWidth < 1024) setMobilePane('canvas');
      } catch {
        onNotify('Could not load that image file.', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopy = useCallback(async () => {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject() as ExtendedFabricObject | undefined;
    if (!active || active.type === 'activeselection') return;
    const cloned = (await active.clone(EDITOR_CUSTOM_PROPS)) as ExtendedFabricObject;
    clipboardRef.current = cloned;
    setHasClipboard(true);
    onNotify('Copied element.', 'info');
  }, [onNotify]);

  const handlePaste = useCallback(async () => {
    const fc = fabricRef.current;
    const source = clipboardRef.current;
    if (!fc || !source) return;
    const cloned = (await source.clone(EDITOR_CUSTOM_PROPS)) as ExtendedFabricObject;
    cloned.id = createEditorId(cloned.customKind === 'qr' ? 'qr' : 'obj');
    cloned.set({
      left: (source.left ?? canvasW / 2) + 28,
      top: (source.top ?? canvasH / 2) + 28,
    });
    applyInteractiveStyle(cloned);
    fc.add(cloned);
    fc.setActiveObject(cloned);
    clipboardRef.current = (await cloned.clone(EDITOR_CUSTOM_PROPS)) as ExtendedFabricObject;
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  }, [canvasW, canvasH, syncFromCanvas, pushHistory]);

  const handleDuplicate = useCallback(async () => {
    const fc = fabricRef.current;
    const active = fc?.getActiveObject() as ExtendedFabricObject | undefined;
    if (!fc || !active || active.type === 'activeselection') return;
    const cloned = (await active.clone(EDITOR_CUSTOM_PROPS)) as ExtendedFabricObject;
    cloned.id = createEditorId(cloned.customKind === 'qr' ? 'qr' : 'obj');
    cloned.set({
      left: (active.left ?? canvasW / 2) + 28,
      top: (active.top ?? canvasH / 2) + 28,
    });
    applyInteractiveStyle(cloned);
    fc.add(cloned);
    fc.setActiveObject(cloned);
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  }, [canvasW, canvasH, syncFromCanvas, pushHistory]);

  const handleDelete = useCallback(() => {
    const fc = fabricRef.current;
    if (!fc) return;
    const actives = fc.getActiveObjects();
    if (actives.length === 0) return;
    actives.forEach((o) => fc.remove(o));
    fc.discardActiveObject();
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  }, [syncFromCanvas, pushHistory]);

  // Alignment relative to canvas bounds (accurate for rotated & scaled objects)
  const alignActive = (
    alignment: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom'
  ) => {
    const fc = fabricRef.current;
    const obj = fc?.getActiveObject();
    if (!fc || !obj) return;
    const rect = obj.getBoundingRect();
    let dx = 0;
    let dy = 0;
    if (alignment === 'left') dx = -rect.left;
    if (alignment === 'centerH') dx = canvasW / 2 - (rect.left + rect.width / 2);
    if (alignment === 'right') dx = canvasW - (rect.left + rect.width);
    if (alignment === 'top') dy = -rect.top;
    if (alignment === 'centerV') dy = canvasH / 2 - (rect.top + rect.height / 2);
    if (alignment === 'bottom') dy = canvasH - (rect.top + rect.height);
    obj.set({
      left: (obj.left ?? 0) + dx,
      top: (obj.top ?? 0) + dy,
    });
    obj.setCoords();
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  // Layer ordering helpers
  const moveLayer = (action: 'forward' | 'backward' | 'front' | 'back') => {
    const fc = fabricRef.current;
    const obj = fc?.getActiveObject();
    if (!fc || !obj) return;
    if (action === 'forward') fc.bringObjectForward(obj);
    if (action === 'backward') fc.sendObjectBackwards(obj);
    if (action === 'front') fc.bringObjectToFront(obj);
    if (action === 'back') fc.sendObjectToBack(obj);
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  const selectLayerById = (id: string) => {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = (fc.getObjects() as ExtendedFabricObject[]).find((o) => o.id === id);
    if (!obj) return;
    fc.setActiveObject(obj);
    fc.requestRenderAll();
    syncFromCanvas();
  };

  const toggleLayerVisibility = (id: string) => {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = (fc.getObjects() as ExtendedFabricObject[]).find((o) => o.id === id);
    if (!obj) return;
    obj.set({ visible: obj.visible === false });
    if (obj.visible === false && fc.getActiveObject() === obj) {
      fc.discardActiveObject();
    }
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  const toggleLayerLock = (id: string) => {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = (fc.getObjects() as ExtendedFabricObject[]).find((o) => o.id === id);
    if (!obj) return;
    const nextLocked = !(obj.lockMovementX && obj.lockMovementY);
    obj.set({
      lockMovementX: nextLocked,
      lockMovementY: nextLocked,
      lockScalingX: nextLocked,
      lockScalingY: nextLocked,
      lockRotation: nextLocked,
      hasControls: !nextLocked,
    });
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  const deleteLayerById = (id: string) => {
    const fc = fabricRef.current;
    if (!fc) return;
    const obj = (fc.getObjects() as ExtendedFabricObject[]).find((o) => o.id === id);
    if (!obj) return;
    fc.remove(obj);
    if (fc.getActiveObject() === obj) fc.discardActiveObject();
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  // Mutate active Fabric object properties cleanly
  const updateActiveProps = (props: Record<string, unknown>, commit = false) => {
    const fc = fabricRef.current;
    const obj = fc?.getActiveObject();
    if (!fc || !obj) return;
    obj.set(props);
    obj.setCoords();
    fc.requestRenderAll();
    syncFromCanvas();
    if (commit) pushHistory();
  };

  // Resize active object by exact pixel width/height
  const setActivePixelSize = (newW?: number, newH?: number) => {
    const fc = fabricRef.current;
    const obj = fc?.getActiveObject();
    if (!fc || !obj) return;
    if (typeof newW === 'number' && newW >= 12) {
      if (isTextObj(obj)) {
        obj.set({ width: newW, scaleX: 1, scaleY: 1 });
      } else {
        const baseW = obj.width || 1;
        const ratio = newW / baseW;
        if (obj.type === 'image') {
          obj.set({ scaleX: ratio, scaleY: ratio });
        } else {
          obj.set({ scaleX: ratio });
        }
      }
    }
    if (typeof newH === 'number' && newH >= 12 && !isTextObj(obj)) {
      const baseH = obj.height || 1;
      obj.set({ scaleY: newH / baseH });
    }
    obj.setCoords();
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const fc = fabricRef.current;
      const target = e.target as HTMLElement | null;
      const activeObj = fc?.getActiveObject();
      const editingCanvasText = Boolean(activeObj && isTextObj(activeObj) && activeObj.isEditing);
      const inInput =
        editingCanvasText ||
        (target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable));

      if (e.key === 'Escape') {
        if (pageSizeDialogOpen) {
          setPageSizeDialogOpen(false);
          setIsInitialPageSetup(false);
        } else if (pdfDialogOpen) {
          setPdfDialogOpen(false);
        } else if (savedDrawerOpen) {
          setSavedDrawerOpen(false);
        } else if (activeObj && !editingCanvasText) {
          fc?.discardActiveObject();
          fc?.requestRenderAll();
          syncFromCanvas();
        } else if (!editingCanvasText) {
          handleCloseEditor();
        }
        return;
      }

      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void handleCopy();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        void handlePaste();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        void handleDuplicate();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (activeObj) {
          e.preventDefault();
          handleDelete();
        }
        return;
      }
      if (activeObj && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowLeft') activeObj.set({ left: (activeObj.left ?? 0) - step });
        if (e.key === 'ArrowRight') activeObj.set({ left: (activeObj.left ?? 0) + step });
        if (e.key === 'ArrowUp') activeObj.set({ top: (activeObj.top ?? 0) - step });
        if (e.key === 'ArrowDown') activeObj.set({ top: (activeObj.top ?? 0) + step });
        activeObj.setCoords();
        fc?.requestRenderAll();
        syncFromCanvas();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pageSizeDialogOpen, pdfDialogOpen, savedDrawerOpen, handleCloseEditor, handleUndo, handleRedo, handleCopy, handlePaste, handleDuplicate, handleDelete, syncFromCanvas]);

  // Safe page resize with explicit element reflow ('keep' | 'scale' | 'fit') — never deletes elements!
  const applyPageSizeSelection = useCallback(
    (sel: PageSizeSelection) => {
      const fc = fabricRef.current;
      const oldW = logicalSizeRef.current.w;
      const oldH = logicalSizeRef.current.h;
      const newW = sel.widthPx;
      const newH = sel.heightPx;

      setPresetId(sel.presetId);
      setCanvasW(newW);
      setCanvasH(newH);
      setPrintWidthMm(sel.widthMm);
      setPrintHeightMm(sel.heightMm);
      setPageUnit(sel.unit);
      logicalSizeRef.current = { w: newW, h: newH };
      setPageSizeDialogOpen(false);
      setIsInitialPageSetup(false);
      setPdfPageSize('canvas');

      if (fc && (Math.abs(newW - oldW) > 0.5 || Math.abs(newH - oldH) > 0.5)) {
        const objs = fc.getObjects() as ExtendedFabricObject[];
        if (objs.length > 0) {
          let contentBounds: ReflowBox | null = null;
          if (sel.resizeMode === 'fit') {
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            objs.forEach((o) => {
              const ow = Math.abs(o.getScaledWidth());
              const oh = Math.abs(o.getScaledHeight());
              const ox = o.left ?? 0;
              const oy = o.top ?? 0;
              const lx = o.originX === 'center' ? ox - ow / 2 : o.originX === 'right' ? ox - ow : ox;
              const ty = o.originY === 'center' ? oy - oh / 2 : o.originY === 'bottom' ? oy - oh : oy;
              minX = Math.min(minX, lx);
              minY = Math.min(minY, ty);
              maxX = Math.max(maxX, lx + ow);
              maxY = Math.max(maxY, ty + oh);
            });
            if (Number.isFinite(minX)) {
              contentBounds = { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
            }
          }

          const plan = computeElementReflowPlan({
            oldW,
            oldH,
            newW,
            newH,
            mode: sel.resizeMode,
            contentBounds,
          });

          objs.forEach((o) => {
            const nextLeft = (o.left ?? 0) * plan.scaleFactor + plan.offsetX;
            const nextTop = (o.top ?? 0) * plan.scaleFactor + plan.offsetY;
            if (plan.scaleFactor !== 1) {
              o.set({
                left: nextLeft,
                top: nextTop,
                scaleX: (o.scaleX ?? 1) * plan.scaleFactor,
                scaleY: (o.scaleY ?? 1) * plan.scaleFactor,
              });
            } else {
              o.set({ left: nextLeft, top: nextTop });
            }
            o.setCoords();
          });
        }

        const nextFit = recomputeFitScale(newW, newH);
        setZoomMult(1);
        applyScaleToCanvas(nextFit, newW, newH);
        syncFromCanvas();
        metaRef.current = {
          ...metaRef.current,
          presetId: sel.presetId,
          canvasW: newW,
          canvasH: newH,
          printWidthMm: sel.widthMm,
          printHeightMm: sel.heightMm,
          pageUnit: sel.unit,
          pdfPageSize: 'canvas',
        };
        pushHistory();
      } else if (fc) {
        const nextFit = recomputeFitScale(newW, newH);
        applyScaleToCanvas(nextFit * zoomMult, newW, newH);
        metaRef.current = {
          ...metaRef.current,
          presetId: sel.presetId,
          canvasW: newW,
          canvasH: newH,
          printWidthMm: sel.widthMm,
          printHeightMm: sel.heightMm,
          pageUnit: sel.unit,
          pdfPageSize: 'canvas',
        };
        if (hydratedRef.current && hasCustomEditsRef.current) {
          const nextDoc = buildSharedSnapshot();
          if (nextDoc) {
            designDocRef.current = nextDoc;
            onChangeDesignDocRef.current(nextDoc);
            schedulePreviewThumbnailSync(180);
          }
        }
      }

      onNotify(
        `Page set to ${formatPageDimensions(newW, newH, sel.widthMm, sel.heightMm, sel.unit)}.`,
        'info'
      );
    },
    [applyScaleToCanvas, buildSharedSnapshot, onNotify, pushHistory, recomputeFitScale, schedulePreviewThumbnailSync, syncFromCanvas, zoomMult]
  );

  const handleSwapOrientation = () => {
    applyPageSizeSelection({
      presetId: 'custom',
      widthPx: canvasH,
      heightPx: canvasW,
      widthMm: printHeightMm,
      heightMm: printWidthMm,
      unit: pageUnit,
      resizeMode: 'fit',
    });
  };

  // Refresh live Print Preview snapshot when Print/PDF dialog opens or background toggle changes
  useEffect(() => {
    if (!pdfDialogOpen || !fabricRef.current) return;
    let cancelled = false;
    isExportingRef.current = true;
    renderCompleteStudioPrintPreviewDataUrl({
      fc: fabricRef.current,
      logicalW: canvasW,
      logicalH: canvasH,
      canvasBg,
      transparent: canvasTransparent,
      printBackground: pdfPrintBg,
    })
      .then((url) => {
        if (!cancelled) setPrintPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPrintPreviewUrl(null);
      })
      .finally(() => {
        isExportingRef.current = false;
      });
    return () => {
      cancelled = true;
    };
  }, [pdfDialogOpen, pdfPrintBg, canvasW, canvasH, canvasBg, canvasTransparent]);

  // Update QR Style & Frame live
  const updateQrCustomization = (next: QrCustomization) => {
    onChangeCustomization(next);
    void refreshQrObjectInPlace(next, qrFrame).then(() => {
      if (hydratedRef.current && hasCustomEditsRef.current) {
        const nextDoc = buildSharedSnapshot({ markEdited: true });
        if (nextDoc) {
          designDocRef.current = nextDoc;
          onChangeDesignDocRef.current(nextDoc);
          schedulePreviewThumbnailSync(220);
        }
      }
    });
  };

  const updateQrFrame = (patch: Partial<QrFrameOptions>) => {
    const next = { ...qrFrame, ...patch };
    setQrFrame(next);
    metaRef.current = { ...metaRef.current, qrFrame: next };
    void refreshQrObjectInPlace(customization, next).then(() => {
      if (hydratedRef.current) {
        const nextDoc = buildSharedSnapshot({ markEdited: true });
        if (nextDoc) {
          designDocRef.current = nextDoc;
          onChangeDesignDocRef.current(nextDoc);
          schedulePreviewThumbnailSync(220);
        }
      }
    });
  };

  const finalizeStudioExport = (item: PreparedExport) => {
    const prev = lastExportRef.current;
    if (prev && prev.id !== item.id) {
      revokePreparedExport(prev, 60000);
    }
    lastExportRef.current = item;
    setLastExport(item);
    const attempt = attemptDirectAnchorDownload(item);
    if (attempt.shouldShowFallback) {
      setFallbackModalItem(item);
      onNotify(
        attempt.inIframe
          ? `Preview mode may block automatic downloads. Use Share / Save File for ${item.filename}.`
          : `Could not auto-download ${item.filename}. Use Share / Save File below.`,
        'info'
      );
    } else {
      onNotify(
        `Download started: ${item.filename} (${item.sizeLabel}). Check your browser Downloads.`,
        'info'
      );
    }
  };

  const applyFontToActiveText = async (entry: FontEntry) => {
    const fc = fabricRef.current;
    const obj = fc?.getActiveObject();
    if (!fc || !obj || !isTextObj(obj)) return;

    const currentW =
      obj.fontWeight === 'bold'
        ? 700
        : obj.fontWeight === 'normal'
        ? 400
        : Number(obj.fontWeight) || 400;
    const targetWeight = entry.weights.reduce((prev, curr) =>
      Math.abs(curr - currentW) < Math.abs(prev - currentW) ? curr : prev
    );

    await ensureFontLoaded(entry, targetWeight, obj.text);
    cache.clearFontCache(entry.value);
    cache.clearFontCache();
    obj.set({
      fontFamily: entry.value,
      fontWeight: targetWeight,
      dirty: true,
    });
    obj.initDimensions();
    obj.setCoords();
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  const applyWeightToActiveText = async (weight: number) => {
    const fc = fabricRef.current;
    const obj = fc?.getActiveObject();
    if (!fc || !obj || !isTextObj(obj)) return;

    await ensureFontLoaded(obj.fontFamily || DEFAULT_FONT_ENTRY.value, weight, obj.text);
    cache.clearFontCache(obj.fontFamily);
    obj.set({ fontWeight: weight, dirty: true });
    obj.initDimensions();
    obj.setCoords();
    fc.requestRenderAll();
    syncFromCanvas();
    pushHistory();
  };

  const handleExportPng = async () => {
    const fc = fabricRef.current;
    if (!fc) {
      onNotify('Design canvas is not ready yet.', 'error');
      return;
    }
    try {
      setBusyExport('png');
      isExportingRef.current = true;
      snapLinesRef.current = { v: false, h: false };
      void flushSharedDocument({ markEdited: true, generatePreview: false });
      const item = await prepareCompleteStudioPngExport({
        fc,
        logicalW: canvasW,
        logicalH: canvasH,
        canvasBg,
        transparent: canvasTransparent,
        designName,
        fileBase,
      });
      finalizeStudioExport(item);
    } catch (err) {
      onNotify(
        err instanceof Error && err.message ? `Could not export PNG: ${err.message}` : 'Could not export PNG.',
        'error'
      );
    } finally {
      isExportingRef.current = false;
      setBusyExport(null);
    }
  };

  const handleExportSvg = async () => {
    const fc = fabricRef.current;
    if (!fc) {
      onNotify('Design canvas is not ready yet.', 'error');
      return;
    }
    try {
      setBusyExport('svg');
      isExportingRef.current = true;
      snapLinesRef.current = { v: false, h: false };
      void flushSharedDocument({ markEdited: true, generatePreview: false });
      const item = await prepareCompleteStudioSvgExport({
        fc,
        logicalW: canvasW,
        logicalH: canvasH,
        canvasBg,
        transparent: canvasTransparent,
        designName,
        fileBase,
      });
      finalizeStudioExport(item);
    } catch (err) {
      onNotify(
        err instanceof Error && err.message ? `Could not export SVG: ${err.message}` : 'Could not export SVG.',
        'error'
      );
    } finally {
      isExportingRef.current = false;
      setBusyExport(null);
    }
  };

  const handleExportPdf = async () => {
    const fc = fabricRef.current;
    if (!fc) {
      onNotify('Design canvas is not ready yet.', 'error');
      return;
    }
    try {
      setBusyExport('pdf');
      isExportingRef.current = true;
      snapLinesRef.current = { v: false, h: false };
      void flushSharedDocument({ markEdited: true, generatePreview: false });
      const item = await prepareCompleteStudioPdfExport({
        fc,
        logicalW: canvasW,
        logicalH: canvasH,
        printWidthMm,
        printHeightMm,
        canvasBg,
        transparent: canvasTransparent,
        designName,
        fileBase,
        pdfOptions: {
          pageSize: pdfPageSize,
          orientation: pdfOrientation,
          marginMm: pdfMarginMm,
          bleedMm: pdfBleedMm,
          showCropMarks: pdfCropMarks,
          printBackground: pdfPrintBg,
          fitToPage: pdfFitToPage,
          preserveVectors: pdfPreserveVectors,
        },
        qrPayload: payload,
        qrCustomization: customization,
        qrFrame,
      });
      setPdfDialogOpen(false);
      finalizeStudioExport(item);
    } catch (err) {
      onNotify(
        err instanceof Error && err.message ? `Could not export PDF: ${err.message}` : 'Could not export PDF.',
        'error'
      );
    } finally {
      isExportingRef.current = false;
      setBusyExport(null);
    }
  };

  const handlePrint = async () => {
    const fc = fabricRef.current;
    if (!fc) return;
    try {
      setBusyExport('print');
      isExportingRef.current = true;
      snapLinesRef.current = { v: false, h: false };
      const layout = resolveStudioPdfLayout({
        canvasW,
        canvasH,
        printWidthMm,
        printHeightMm,
        options: {
          pageSize: pdfPageSize,
          orientation: pdfOrientation,
          marginMm: pdfMarginMm,
          bleedMm: 0,
          printBackground: pdfPrintBg,
          fitToPage: pdfFitToPage,
        },
      });
      const dataUrl = await renderCompleteStudioPrintDataUrl({
        fc,
        logicalW: canvasW,
        logicalH: canvasH,
        canvasBg,
        transparent: canvasTransparent,
        printBackground: pdfPrintBg,
      });
      const prev = document.getElementById('qr-print-root');
      if (prev) prev.remove();
      const prevStyle = document.getElementById('qr-dynamic-page-style');
      if (prevStyle) prevStyle.remove();

      const style = document.createElement('style');
      style.id = 'qr-dynamic-page-style';
      style.textContent = `@media print { @page { size: ${layout.trimWidthMm}mm ${layout.trimHeightMm}mm; margin: 0; } }`;
      document.head.appendChild(style);

      const root = document.createElement('div');
      root.id = 'qr-print-root';
      root.style.width = `${layout.trimWidthMm}mm`;
      root.style.height = `${layout.trimHeightMm}mm`;
      root.style.display = 'flex';
      root.style.alignItems = 'center';
      root.style.justifyContent = 'center';
      root.style.padding = `${layout.marginMm}mm`;
      root.style.boxSizing = 'border-box';
      const img = document.createElement('img');
      img.src = dataUrl;
      img.style.maxWidth = '100%';
      img.style.maxHeight = '100%';
      img.style.display = 'block';
      img.style.objectFit = 'contain';
      root.appendChild(img);
      document.body.appendChild(root);
      document.body.classList.add('printing-studio');

      await new Promise<void>((resolve) => {
        if (img.complete) resolve();
        else {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        }
      });

      const cleanup = () => {
        document.body.classList.remove('printing-studio');
        root.remove();
        style.remove();
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.print();
      window.setTimeout(() => {
        if (document.body.classList.contains('printing-studio')) cleanup();
      }, 4000);
    } catch {
      onNotify('Could not prepare print view.', 'error');
    } finally {
      isExportingRef.current = false;
      setBusyExport(null);
    }
  };

  // Save & Reopen Local Designs
  const handleSaveDesign = async () => {
    try {
      const json = serializeCanvas();
      let thumb: string | undefined;
      const fc = fabricRef.current;
      if (fc) {
        try {
          const { canvas: thumbCanvas } = await renderCompleteStudioCanvas({
            fc,
            logicalW: canvasW,
            logicalH: canvasH,
            canvasBg,
            transparent: canvasTransparent,
            forceOpaqueBackground: true,
            maxDimOverride: 280,
          });
          thumb = thumbCanvas.toDataURL('image/jpeg', 0.72);
        } catch {
          thumb = undefined;
        }
      }
      const entry: SavedEditorDesign = {
        id: designId,
        name: designName.trim() || 'Untitled QR Design',
        presetId,
        width: canvasW,
        height: canvasH,
        widthMm: printWidthMm,
        heightMm: printHeightMm,
        unit: pageUnit,
        backgroundColor: canvasBg,
        transparentBg: canvasTransparent,
        canvasJson: json,
        qrPayload: payload,
        qrCustomization: { ...customization, logoDataUrl: null },
        qrFrame: { ...qrFrame },
        updatedAt: Date.now(),
        thumbnailDataUrl: thumb,
      };
      const result = saveEditorDesign(entry);
      setSavedDesigns(result.designs);
      if (result.ok) {
        onNotify(
          result.trimmedThumbnail
            ? `Saved "${entry.name}" locally.`
            : `Saved "${entry.name}" to your device.`,
          'success'
        );
      } else {
        onNotify('Browser storage is full. Delete an older saved design first.', 'error');
      }
    } catch {
      onNotify('Unable to save design.', 'error');
    }
  };

  const handleLoadSavedDesign = async (saved: SavedEditorDesign) => {
    const fc = fabricRef.current;
    if (!fc) return;
    try {
      setDesignId(saved.id);
      setDesignName(saved.name);
      setPresetId(saved.presetId);
      setCanvasW(saved.width);
      setCanvasH(saved.height);
      setPrintWidthMm(saved.widthMm);
      setPrintHeightMm(saved.heightMm);
      setPageUnit(saved.unit || 'mm');
      setCanvasBg(saved.backgroundColor);
      setCanvasTransparent(saved.transparentBg);
      setQrFrame(saved.qrFrame || { ...DEFAULT_QR_FRAME });

      isRestoringRef.current = true;
      await fc.loadFromJSON(JSON.parse(saved.canvasJson));
      fc.backgroundColor = saved.transparentBg ? '' : saved.backgroundColor;
      (fc.getObjects() as ExtendedFabricObject[]).forEach((o) => applyInteractiveStyle(o));
      const nextFit = recomputeFitScale(saved.width, saved.height);
      applyScaleToCanvas(nextFit * zoomMult, saved.width, saved.height);
      isRestoringRef.current = false;
      syncFromCanvas();
      metaRef.current = {
        ...metaRef.current,
        designId: saved.id,
        designName: saved.name,
        presetId: saved.presetId,
        canvasW: saved.width,
        canvasH: saved.height,
        printWidthMm: saved.widthMm,
        printHeightMm: saved.heightMm,
        pageUnit: saved.unit || 'mm',
        canvasBg: saved.backgroundColor,
        canvasTransparent: saved.transparentBg,
        qrFrame: saved.qrFrame || { ...DEFAULT_QR_FRAME },
      };
      pushHistory();
      setSavedDrawerOpen(false);
      onNotify(`Opened "${saved.name}".`, 'success');
    } catch {
      isRestoringRef.current = false;
      onNotify('Could not reopen that saved design.', 'error');
    }
  };

  const handleDeleteSavedDesign = (id: string) => {
    setSavedDesigns(deleteEditorDesign(id));
    onNotify('Deleted saved design.', 'info');
  };

  const handleNewBlankCanvas = async () => {
    const fc = fabricRef.current;
    if (!fc) return;
    isRestoringRef.current = true;
    fc.clear();
    fc.backgroundColor = '#FFFFFF';
    setCanvasBg('#FFFFFF');
    setCanvasTransparent(false);
    const freshId = createEditorId('design');
    setDesignId(freshId);
    setDesignName('Untitled QR Design');
    await addQrObjectToCanvas(fc, payload, customization, qrFrame, canvasW, canvasH);
    isRestoringRef.current = false;
    hasCustomEditsRef.current = false;
    syncFromCanvas();
    const freshJson = serializeCanvas();
    setUndoStack(freshJson ? [freshJson] : []);
    setRedoStack([]);
    metaRef.current = {
      ...metaRef.current,
      designId: freshId,
      designName: 'Untitled QR Design',
      canvasBg: '#FFFFFF',
      canvasTransparent: false,
    };
    const nextDoc = buildSharedSnapshot({
      canvasJson: freshJson,
      previewDataUrl: null,
      overrides: { hasCustomEdits: false },
    });
    if (nextDoc) {
      designDocRef.current = nextDoc;
      onChangeDesignDocRef.current(nextDoc);
    }
    onNotify('Started a blank canvas with your QR code.', 'info');
  };

  if (!open) return null;

  const hasQrLayer = layers.some((l) => l.kind === 'qr');
  const inputCls =
    'w-full h-8 px-2 text-xs text-[#172033] bg-white border border-[#E2E8F0] rounded-md focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none';

  const alignButtons = (
    <div>
      <span className="block text-[11px] font-medium text-[#64748B] mb-1.5">
        Align on canvas
      </span>
      <div className="grid grid-cols-6 gap-1">
        {(
          [
            { id: 'left', label: 'Align left', icon: AlignStartVertical },
            { id: 'centerH', label: 'Center horizontally', icon: AlignCenterHorizontal },
            { id: 'right', label: 'Align right', icon: AlignEndVertical },
            { id: 'top', label: 'Align top', icon: AlignStartHorizontal },
            { id: 'centerV', label: 'Center vertically', icon: AlignCenterVertical },
            { id: 'bottom', label: 'Align bottom', icon: AlignEndHorizontal },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => alignActive(item.id)}
              className="h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#EFF6FF] hover:border-[#BFDBFE] hover:text-[#2563EB] text-[#475569] cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          );
        })}
      </div>
    </div>
  );

  const transformControls = selected && (
    <div className="space-y-3 pt-3 border-t border-[#E2E8F0]">
      {alignButtons}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] text-[#64748B] mb-1">X (px)</label>
          <input
            type="number"
            value={selected.left}
            onChange={(e) => updateActiveProps({ left: Number(e.target.value) || 0 }, true)}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#64748B] mb-1">Y (px)</label>
          <input
            type="number"
            value={selected.top}
            onChange={(e) => updateActiveProps({ top: Number(e.target.value) || 0 }, true)}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#64748B] mb-1">Width (px)</label>
          <input
            type="number"
            min={12}
            value={selected.width}
            onChange={(e) => setActivePixelSize(Number(e.target.value))}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#64748B] mb-1">Height (px)</label>
          <input
            type="number"
            min={12}
            disabled={selected.kind === 'text'}
            value={selected.height}
            onChange={(e) => setActivePixelSize(undefined, Number(e.target.value))}
            className={`${inputCls} font-mono disabled:opacity-50`}
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
            <RotateCw className="w-3 h-3" strokeWidth={1.75} />
            Rotation
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#172033]">
            {selected.angle}°
          </span>
        </div>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={selected.angle > 180 ? selected.angle - 360 : selected.angle}
          onChange={(e) => updateActiveProps({ angle: Number(e.target.value) })}
          onMouseUp={() => pushHistory()}
          onTouchEnd={() => pushHistory()}
          className="qr-range w-full"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-medium text-[#64748B]">Opacity</span>
          <span className="text-[11px] font-mono tabular-nums text-[#172033]">
            {selected.opacity}%
          </span>
        </div>
        <input
          type="range"
          min={5}
          max={100}
          step={1}
          value={selected.opacity}
          onChange={(e) => updateActiveProps({ opacity: Number(e.target.value) / 100 })}
          onMouseUp={() => pushHistory()}
          onTouchEnd={() => pushHistory()}
          className="qr-range w-full"
        />
      </div>

      <div>
        <span className="block text-[11px] font-medium text-[#64748B] mb-1.5">Layer order</span>
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            title="Bring forward"
            onClick={() => moveLayer('forward')}
            className="h-8 text-[11px] font-medium rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] flex items-center justify-center gap-0.5 cursor-pointer"
          >
            <ArrowUp className="w-3 h-3" strokeWidth={1.75} />
            <span>Fwd</span>
          </button>
          <button
            type="button"
            title="Send backward"
            onClick={() => moveLayer('backward')}
            className="h-8 text-[11px] font-medium rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] flex items-center justify-center gap-0.5 cursor-pointer"
          >
            <ArrowDown className="w-3 h-3" strokeWidth={1.75} />
            <span>Back</span>
          </button>
          <button
            type="button"
            title="Bring to front"
            onClick={() => moveLayer('front')}
            className="h-8 text-[11px] font-medium rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] cursor-pointer"
          >
            Front
          </button>
          <button
            type="button"
            title="Send to back"
            onClick={() => moveLayer('back')}
            className="h-8 text-[11px] font-medium rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] cursor-pointer"
          >
            Bottom
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void handleDuplicate()}
          className="h-8 inline-flex items-center justify-center gap-1 text-xs font-medium text-[#172033] bg-[#F8FAFC] hover:bg-[#E2E8F0]/70 border border-[#E2E8F0] rounded-md cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Duplicate</span>
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="h-8 inline-flex items-center justify-center gap-1 text-xs font-medium text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 rounded-md cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );

  const qrStylePanel = (
    <div className="space-y-4">
      {!hasQrLayer && (
        <button
          type="button"
          onClick={async () => {
            const fc = fabricRef.current;
            if (!fc) return;
            await addQrObjectToCanvas(fc, payload, customization, qrFrame, canvasW, canvasH);
            syncFromCanvas();
            pushHistory();
          }}
          className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Add QR Code to Canvas</span>
        </button>
      )}

      <div>
        <span className="block text-[11px] font-medium text-[#64748B] mb-1.5">Module style</span>
        <div className="grid grid-cols-2 gap-1.5">
          {MODULE_STYLE_OPTIONS.map((opt) => {
            const active = customization.moduleStyle === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateQrCustomization({ ...customization, moduleStyle: opt.value })}
                className={`flex items-center gap-2 px-2 py-2 rounded-md border text-left cursor-pointer ${
                  active
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60 text-[#2563EB]'
                    : 'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#CBD5E1]'
                }`}
              >
                <ModuleStyleIcon style={opt.value} className="w-4 h-4 shrink-0" />
                <span className="text-[11px] font-semibold leading-tight truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="block text-[11px] font-medium text-[#64748B] mb-1.5">Finder eye shape</span>
        <div className="grid grid-cols-5 gap-1">
          {FINDER_STYLE_OPTIONS.map((opt) => {
            const active = (customization.finderStyle || 'auto') === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                title={opt.label}
                onClick={() => updateQrCustomization({ ...customization, finderStyle: opt.value })}
                className={`h-8 flex items-center justify-center rounded border cursor-pointer ${
                  active
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60 text-[#2563EB]'
                    : 'border-[#E2E8F0] bg-white text-[#475569]'
                }`}
              >
                <FinderStyleIcon style={opt.value} className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-[11px] font-medium text-[#64748B]">QR color &amp; gradient</span>
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="QR foreground color"
            value={normalizeHex(customization.fgColor, '#172033')}
            onChange={(e) =>
              updateQrCustomization({ ...customization, fgColor: e.target.value.toUpperCase() })
            }
            className="w-8 h-8 rounded border border-[#E2E8F0] bg-white p-0.5 cursor-pointer shrink-0"
          />
          <div className="flex items-center gap-1 flex-wrap">
            {FG_COLOR_PRESETS.slice(0, 5).map((p) => (
              <button
                key={p.hex}
                type="button"
                title={p.name}
                onClick={() => updateQrCustomization({ ...customization, fgColor: p.hex })}
                className="w-5 h-5 rounded border border-[#CBD5E1] cursor-pointer"
                style={{ backgroundColor: p.hex }}
              />
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(customization.useGradient)}
            onChange={(e) =>
              updateQrCustomization({ ...customization, useGradient: e.target.checked })
            }
            className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
          />
          <span>Foreground gradient</span>
        </label>

        {customization.useGradient && (
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Gradient second color"
              value={normalizeHex(customization.gradientColor2 || '#2563EB', '#2563EB')}
              onChange={(e) =>
                updateQrCustomization({
                  ...customization,
                  gradientColor2: e.target.value.toUpperCase(),
                })
              }
              className="w-8 h-8 rounded border border-[#E2E8F0] bg-white p-0.5 cursor-pointer shrink-0"
            />
            <select
              value={customization.gradientDirection || 'diagonal'}
              onChange={(e) =>
                updateQrCustomization({
                  ...customization,
                  gradientDirection: e.target.value as QrGradientDirection,
                })
              }
              className={inputCls}
            >
              <option value="diagonal">Diagonal</option>
              <option value="horizontal">Horizontal</option>
              <option value="vertical">Vertical</option>
            </select>
          </div>
        )}
      </div>

      {/* Independent QR Object Background & Border */}
      <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
          QR Background &amp; Border
        </span>

        <label className="flex items-center justify-between text-xs text-[#172033] cursor-pointer">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={qrFrame.showBackground}
              onChange={(e) => updateQrFrame({ showBackground: e.target.checked })}
              className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
            />
            <span>Background box</span>
          </span>
          {qrFrame.showBackground && (
            <input
              type="color"
              aria-label="QR box background color"
              value={normalizeHex(qrFrame.bgColor, '#FFFFFF')}
              onChange={(e) => updateQrFrame({ bgColor: e.target.value.toUpperCase() })}
              className="w-7 h-6 rounded border border-[#E2E8F0] p-0.5 cursor-pointer"
            />
          )}
        </label>

        <label className="flex items-center justify-between text-xs text-[#172033] cursor-pointer">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={qrFrame.showBorder}
              onChange={(e) => updateQrFrame({ showBorder: e.target.checked })}
              className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
            />
            <span>Border stroke</span>
          </span>
          {qrFrame.showBorder && (
            <input
              type="color"
              aria-label="QR border color"
              value={normalizeHex(qrFrame.borderColor, '#172033')}
              onChange={(e) => updateQrFrame({ borderColor: e.target.value.toUpperCase() })}
              className="w-7 h-6 rounded border border-[#E2E8F0] p-0.5 cursor-pointer"
            />
          )}
        </label>

        {qrFrame.showBorder && (
          <div>
            <div className="flex justify-between text-[11px] text-[#64748B] mb-1">
              <span>Border width</span>
              <span className="font-mono">{qrFrame.borderWidth}</span>
            </div>
            <input
              type="range"
              min={2}
              max={36}
              value={qrFrame.borderWidth}
              onChange={(e) => updateQrFrame({ borderWidth: Number(e.target.value) })}
              className="qr-range w-full"
            />
          </div>
        )}

        <div>
          <div className="flex justify-between text-[11px] text-[#64748B] mb-1">
            <span>Corner radius</span>
            <span className="font-mono">{qrFrame.borderRadius}</span>
          </div>
          <input
            type="range"
            min={0}
            max={110}
            value={qrFrame.borderRadius}
            onChange={(e) => updateQrFrame({ borderRadius: Number(e.target.value) })}
            className="qr-range w-full"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-[#64748B] mb-1">
            <span>Inner padding</span>
            <span className="font-mono">{qrFrame.padding}</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={qrFrame.padding}
            onChange={(e) => updateQrFrame({ padding: Number(e.target.value) })}
            className="qr-range w-full"
          />
        </div>
      </div>

      {/* Smart Center Logo System */}
      <div className="pt-3 border-t border-[#E2E8F0]">
        <SmartLogoPicker
          compact
          payload={payload}
          qrType={
            /^WIFI:/i.test(payload)
              ? 'wifi'
              : /^mailto:/i.test(payload)
              ? 'email'
              : /^tel:/i.test(payload)
              ? 'phone'
              : /^SMSTO:/i.test(payload)
              ? 'sms'
              : /BEGIN:VCARD/i.test(payload)
              ? 'vcard'
              : /^https?:\/\//i.test(payload)
              ? 'url'
              : 'text'
          }
          customization={customization}
          onChangeCustomization={updateQrCustomization}
          onNotify={onNotify}
        />
      </div>
    </div>
  );

  const currentPresetLabel =
    CANVAS_PRESETS.find((p) => p.id === presetId)?.shortLabel || 'Custom Size';

  const canvasSettingsPanel = (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#172033]">{currentPresetLabel}</div>
            <div className="text-[11px] font-mono text-[#64748B]">
              {formatPageDimensions(canvasW, canvasH, printWidthMm, printHeightMm, pageUnit)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsInitialPageSetup(false);
              setPageSizeDialogOpen(true);
            }}
            className="h-8 px-2.5 text-xs font-medium text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] rounded-md cursor-pointer shrink-0"
          >
            Change Size
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleSwapOrientation}
            className="h-8 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#172033] bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-md cursor-pointer"
          >
            <RotateCw className="w-3 h-3" strokeWidth={1.75} />
            <span>Rotate Page</span>
          </button>
          <button
            type="button"
            onClick={() => setPdfDialogOpen(true)}
            className="h-8 inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#172033] bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-md cursor-pointer"
          >
            <Printer className="w-3 h-3" strokeWidth={1.75} />
            <span>Print Settings</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-[11px] font-medium text-[#64748B]">Print Guides</span>
        <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showPrintGuides}
            onChange={(e) => setShowPrintGuides(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
          />
          <span>Show margin guide ({pdfMarginMm} mm)</span>
        </label>
        <div className="flex items-center gap-1">
          {[0, 5, 8, 12, 15].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPdfMarginMm(m)}
              className={`flex-1 h-7 text-[10.5px] font-mono rounded border cursor-pointer ${
                pdfMarginMm === m
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] bg-white text-[#64748B]'
              }`}
            >
              {m}mm
            </button>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-[#E2E8F0] space-y-2.5">
        <span className="block text-[11px] font-medium text-[#64748B]">Canvas background</span>
        <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={canvasTransparent}
            onChange={(e) => setCanvasTransparent(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
          />
          <span>Transparent canvas</span>
        </label>

        {!canvasTransparent && (
          <>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Canvas background color"
                value={normalizeHex(canvasBg, '#FFFFFF')}
                onChange={(e) => setCanvasBg(e.target.value.toUpperCase())}
                className="w-8 h-8 rounded border border-[#E2E8F0] bg-white p-0.5 cursor-pointer shrink-0"
              />
              <input
                type="text"
                maxLength={7}
                value={canvasBg}
                onChange={(e) => setCanvasBg(e.target.value)}
                className={`${inputCls} font-mono uppercase`}
              />
            </div>
            <div className="grid grid-cols-8 gap-1">
              {CANVAS_BG_PRESETS.map((p) => (
                <button
                  key={p.hex}
                  type="button"
                  title={p.name}
                  onClick={() => setCanvasBg(p.hex)}
                  className={`h-6 rounded border cursor-pointer ${
                    canvasBg.toUpperCase() === p.hex
                      ? 'ring-2 ring-[#2563EB] ring-offset-1 border-transparent'
                      : 'border-[#CBD5E1]'
                  }`}
                  style={{ backgroundColor: p.hex }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => void handleNewBlankCanvas()}
        className="w-full h-8 text-xs font-medium text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 rounded-md cursor-pointer"
      >
        Clear &amp; Start Blank Canvas
      </button>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Freeform QR Photo & Design Editor"
      className="fixed inset-0 z-50 flex flex-col bg-[#F1F5F9] text-[#172033]"
    >
      {/* Hidden File Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={(e) => handleUploadImage(e, false)}
        className="sr-only"
      />
      <input
        ref={replaceImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={(e) => handleUploadImage(e, true)}
        className="sr-only"
      />

      {/* Top Toolbar */}
      <header className="h-14 shrink-0 bg-white border-b border-[#E2E8F0] px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 lg:flex-initial">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-[#2563EB] text-white flex items-center justify-center shrink-0">
            <QrCode className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex-1 lg:flex-initial">
            <input
              type="text"
              value={designName}
              onChange={(e) => setDesignName(e.target.value)}
              aria-label="Design name"
              className="w-full max-w-[130px] sm:max-w-none sm:w-44 text-xs sm:text-sm font-semibold text-[#172033] bg-transparent border border-transparent hover:border-[#E2E8F0] focus:border-[#2563EB] focus:bg-white rounded px-1 py-0.5 focus:outline-none truncate"
            />
            <button
              type="button"
              onClick={() => {
                setIsInitialPageSetup(false);
                setPageSizeDialogOpen(true);
              }}
              title="Change page size"
              className="text-[10px] sm:text-[10.5px] font-mono text-[#2563EB] hover:underline px-1 truncate text-left cursor-pointer max-w-full"
            >
              {currentPresetLabel} · {formatPageDimensions(canvasW, canvasH, printWidthMm, printHeightMm, pageUnit)}
            </button>
          </div>
        </div>

        {/* Center Undo/Redo, Copy/Paste, Zoom */}
        <div className="hidden lg:flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length <= 1}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <div className="h-5 w-px bg-[#E2E8F0] mx-1" />

          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!selected}
            title="Copy (Ctrl+C)"
            aria-label="Copy"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
          >
            <ClipboardCopy className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => void handlePaste()}
            disabled={!hasClipboard}
            title="Paste (Ctrl+V)"
            aria-label="Paste"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => void handleDuplicate()}
            disabled={!selected}
            title="Duplicate (Ctrl+D)"
            aria-label="Duplicate"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={!selected}
            title="Delete"
            aria-label="Delete selected"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <div className="h-5 w-px bg-[#E2E8F0] mx-1" />

          <button
            type="button"
            onClick={() => setZoomMult((z) => Math.max(0.4, Math.round((z - 0.15) * 100) / 100))}
            aria-label="Zoom out"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <span className="w-11 text-center text-[11px] font-mono tabular-nums text-[#64748B]">
            {Math.round(effectiveScale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomMult((z) => Math.min(2.2, Math.round((z + 0.15) * 100) / 100))}
            aria-label="Zoom in"
            className="w-8 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setZoomMult(1)}
            title="Fit to screen"
            className="h-8 px-2 inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white text-[11px] font-medium text-[#64748B] hover:text-[#172033] cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" strokeWidth={1.75} />
            <span>Fit</span>
          </button>
        </div>

        {/* Right Save & Export Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSavedDrawerOpen(true)}
            title="Open saved designs"
            className="hidden sm:inline-flex h-8 items-center gap-1 px-2.5 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.75} />
            <span className="hidden xl:inline">Open</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveDesign()}
            title="Save design locally"
            className="hidden sm:inline-flex h-8 items-center gap-1 px-2.5 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#4F46E5]" strokeWidth={1.75} />
            <span className="hidden xl:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => void handlePrint()}
            disabled={busyExport !== null}
            title="Print design"
            className="hidden md:inline-flex h-8 items-center justify-center w-8 text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => void handleExportPng()}
            disabled={busyExport !== null}
            title="Export complete design as PNG"
            className="h-8 inline-flex items-center gap-1 px-2 sm:px-2.5 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {busyExport === 'png' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={1.75} />
            )}
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportSvg()}
            disabled={busyExport !== null}
            title="Export complete design as SVG"
            className="hidden sm:inline-flex h-8 items-center gap-1 px-2.5 text-xs font-medium text-[#4F46E5] bg-white hover:bg-[#EEF2FF] border border-[#C7D2FE] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {busyExport === 'svg' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <FileCode2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={() => setPdfDialogOpen(true)}
            disabled={busyExport !== null}
            title="Export complete design as PDF"
            className="h-8 inline-flex items-center gap-1 px-2.5 sm:px-3 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {busyExport === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
            ) : (
              <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={handleCloseEditor}
            aria-label="Close Editor"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Mobile Pane Switcher */}
      <div className="lg:hidden flex items-center bg-white border-b border-[#E2E8F0]">
        {(
          [
            { id: 'canvas', label: 'Canvas' },
            { id: 'tools', label: 'Tools & Layers' },
            { id: 'edit', label: selected ? `Edit ${selected.kind}` : 'Edit' },
          ] as Array<{ id: MobilePane; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`flex-1 h-9 text-xs font-medium border-b-2 capitalize cursor-pointer ${
              mobilePane === tab.id
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-[#64748B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Left Vertical Tool Rail (Desktop) */}
        <nav
          aria-label="Editor tools"
          className="hidden lg:flex w-[64px] shrink-0 flex-col items-center py-2.5 gap-1 bg-white border-r border-[#E2E8F0]"
        >
          <button
            type="button"
            onClick={() => setActiveTool('select')}
            title="Select & Move"
            className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              activeTool === 'select'
                ? 'bg-[#EFF6FF] text-[#2563EB]'
                : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]'
            }`}
          >
            <MousePointer2 className="w-4 h-4" strokeWidth={1.75} />
            <span>Select</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTool('text');
              onNotify('Click anywhere on the canvas to place text.', 'info');
            }}
            title="Text tool (click anywhere on canvas)"
            className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
              activeTool === 'text'
                ? 'bg-[#EFF6FF] text-[#2563EB]'
                : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]'
            }`}
          >
            <Type className="w-4 h-4" strokeWidth={1.75} />
            <span>Text</span>
          </button>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            title="Upload photo or image"
            className="w-12 h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033] cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" strokeWidth={1.75} />
            <span>Image</span>
          </button>

          <div className="w-8 h-px bg-[#E2E8F0] my-1" />

          {(
            [
              { id: 'shapes', label: 'Shapes', icon: Shapes },
              { id: 'qr', label: 'QR', icon: QrCode },
              { id: 'layers', label: 'Layers', icon: Layers },
              { id: 'canvas', label: 'Canvas', icon: Settings2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = sidebarTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSidebarTab(t.id)}
                className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Left Secondary Drawer (Shapes / QR / Layers / Canvas) */}
        <aside
          className={`${
            mobilePane === 'tools' ? 'flex' : 'hidden'
          } lg:flex w-full lg:w-64 shrink-0 flex-col bg-white border-r border-[#E2E8F0] min-h-0`}
        >
          {/* Mobile Tab Bar inside Tools pane */}
          <div className="lg:hidden grid grid-cols-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            {(
              [
                { id: 'shapes', label: 'Shapes' },
                { id: 'qr', label: 'QR' },
                { id: 'layers', label: 'Layers' },
                { id: 'canvas', label: 'Canvas' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSidebarTab(t.id)}
                className={`h-9 text-xs font-medium border-b-2 cursor-pointer ${
                  sidebarTab === t.id
                    ? 'border-[#2563EB] text-[#2563EB] bg-white'
                    : 'border-transparent text-[#64748B]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="hidden lg:flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <span className="text-xs font-semibold text-[#172033] capitalize">
              {sidebarTab === 'qr' ? 'QR Code Style & Frame' : sidebarTab}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {sidebarTab === 'shapes' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-[#64748B]">
                    Quick Insert
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleInsertTextCenter}
                      className="h-9 inline-flex items-center justify-center gap-1.5 px-2 text-xs font-medium text-[#172033] bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-md cursor-pointer"
                    >
                      <Type className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={1.75} />
                      <span>Add Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="h-9 inline-flex items-center justify-center gap-1.5 px-2 text-xs font-medium text-[#172033] bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-md cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#4F46E5]" strokeWidth={1.75} />
                      <span>Add Photo</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[#64748B] mb-2">
                    Basic Shapes
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddShape('rect')}
                      className="h-14 flex flex-col items-center justify-center gap-1 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-[11px] text-[#172033] cursor-pointer"
                    >
                      <Square className="w-5 h-5 text-[#2563EB]" strokeWidth={1.75} />
                      <span>Rectangle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('roundedRect')}
                      className="h-14 flex flex-col items-center justify-center gap-1 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-[11px] text-[#172033] cursor-pointer"
                    >
                      <div className="w-5 h-4 rounded border-2 border-[#2563EB] bg-[#EFF6FF]" />
                      <span>Rounded Box</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('circle')}
                      className="h-14 flex flex-col items-center justify-center gap-1 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-[11px] text-[#172033] cursor-pointer"
                    >
                      <CircleIcon className="w-5 h-5 text-[#4F46E5]" strokeWidth={1.75} />
                      <span>Circle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('ellipse')}
                      className="h-14 flex flex-col items-center justify-center gap-1 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-[11px] text-[#172033] cursor-pointer"
                    >
                      <div className="w-6 h-3.5 rounded-full bg-[#0F766E]" />
                      <span>Ellipse</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('triangle')}
                      className="h-14 flex flex-col items-center justify-center gap-1 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-[11px] text-[#172033] cursor-pointer"
                    >
                      <TriangleIcon className="w-5 h-5 text-[#D97706]" strokeWidth={1.75} />
                      <span>Triangle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('star')}
                      className="h-14 flex flex-col items-center justify-center gap-1 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-[11px] text-[#172033] cursor-pointer"
                    >
                      <Star className="w-5 h-5 text-[#2563EB]" strokeWidth={1.75} />
                      <span>Star</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('line')}
                      className="col-span-2 h-11 flex items-center justify-center gap-2 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 text-xs text-[#172033] cursor-pointer"
                    >
                      <Minus className="w-5 h-5 text-[#172033]" strokeWidth={2.5} />
                      <span>Line Divider</span>
                    </button>
                  </div>
                </div>

                {/* Mobile export & saved access */}
                <div className="lg:hidden pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSaveDesign()}
                    className="h-9 inline-flex items-center justify-center gap-1 text-xs font-medium bg-white border border-[#E2E8F0] rounded-md"
                  >
                    <Save className="w-3.5 h-3.5 text-[#4F46E5]" strokeWidth={1.75} />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavedDrawerOpen(true)}
                    className="h-9 inline-flex items-center justify-center gap-1 text-xs font-medium bg-white border border-[#E2E8F0] rounded-md"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.75} />
                    <span>Saved</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportPng()}
                    disabled={busyExport !== null}
                    className="h-9 inline-flex items-center justify-center gap-1 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={1.75} />
                    <span>Export PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfDialogOpen(true)}
                    disabled={busyExport !== null}
                    className="h-9 inline-flex items-center justify-center gap-1 text-xs font-medium text-white bg-[#2563EB] rounded-md disabled:opacity-50 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Export PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportSvg()}
                    disabled={busyExport !== null}
                    className="col-span-2 h-9 inline-flex items-center justify-center gap-1 text-xs font-medium bg-white border border-[#C7D2FE] text-[#4F46E5] rounded-md disabled:opacity-50 cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Export Vector SVG</span>
                  </button>
                  {lastExport && (
                    <button
                      type="button"
                      onClick={() => setFallbackModalItem(lastExport)}
                      className="col-span-2 h-9 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Save / Share {lastExport.kind.toUpperCase()} ({lastExport.sizeLabel})</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {sidebarTab === 'qr' && qrStylePanel}

            {sidebarTab === 'layers' && (
              <div className="space-y-2">
                {layers.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Canvas is empty. Add text, a shape, a photo, or your QR code.</p>
                ) : (
                  layers.map((layer) => {
                    const isActive = selected?.id === layer.id;
                    return (
                      <div
                        key={layer.id}
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-xs transition-colors ${
                          isActive
                            ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                            : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectLayerById(layer.id)}
                          className="flex-1 min-w-0 text-left flex items-center gap-1.5 cursor-pointer"
                        >
                          {layer.kind === 'qr' && <QrCode className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />}
                          {layer.kind === 'text' && <Type className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />}
                          {layer.kind === 'image' && <ImagePlus className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />}
                          {layer.kind === 'shape' && <Shapes className="w-3.5 h-3.5 text-[#D97706] shrink-0" />}
                          <span className="truncate font-medium text-[#172033]">
                            {layer.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          title={layer.visible ? 'Hide layer' : 'Show layer'}
                          onClick={() => toggleLayerVisibility(layer.id)}
                          className="p-1 text-[#64748B] hover:text-[#172033] cursor-pointer"
                        >
                          {layer.visible ? (
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-rose-500" strokeWidth={1.75} />
                          )}
                        </button>
                        <button
                          type="button"
                          title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                          onClick={() => toggleLayerLock(layer.id)}
                          className="p-1 text-[#64748B] hover:text-[#172033] cursor-pointer"
                        >
                          {layer.locked ? (
                            <Lock className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.75} />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" strokeWidth={1.75} />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Delete layer"
                          onClick={() => deleteLayerById(layer.id)}
                          className="p-1 text-[#64748B] hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {sidebarTab === 'canvas' && canvasSettingsPanel}
          </div>
        </aside>

        {/* Central Freeform Fabric.js Stage */}
        <section
          ref={stageRef}
          className={`${
            mobilePane === 'canvas' ? 'flex' : 'hidden'
          } lg:flex flex-1 min-w-0 min-h-0 flex-col items-center justify-center bg-[#E2E8F0]/80 overflow-auto p-3 sm:p-6 relative`}
        >
          {activeTool === 'text' && (
            <div className="mb-2 px-3 py-1 rounded-full bg-[#172033] text-white text-[11px] font-medium shadow">
              Click anywhere on the canvas to place text
            </div>
          )}

          <div
            className={`shadow-xl ring-1 ring-[#CBD5E1] shrink-0 ${
              canvasTransparent ? 'qr-checkerboard' : ''
            } ${activeTool === 'text' ? 'cursor-text' : ''}`}
          >
            <canvas ref={canvasElRef} />
          </div>

          {/* Mobile Touch-Friendly Bottom Quick Toolbar */}
          <div className="lg:hidden mt-3 flex items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-lg px-2 py-1.5 shadow-sm max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={handleInsertTextCenter}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#172033] bg-[#F8FAFC] rounded cursor-pointer whitespace-nowrap"
            >
              <Type className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={1.75} />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddShape('rect')}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#172033] bg-[#F8FAFC] rounded cursor-pointer whitespace-nowrap"
            >
              <Shapes className="w-3.5 h-3.5 text-[#4F46E5]" strokeWidth={1.75} />
              <span>Shape</span>
            </button>
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#172033] bg-[#F8FAFC] rounded cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#0F766E]" strokeWidth={1.75} />
              <span>Image</span>
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length <= 1}
              aria-label="Undo"
              className="h-8 w-8 inline-flex items-center justify-center rounded disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              aria-label="Redo"
              className="h-8 w-8 inline-flex items-center justify-center rounded disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            {selected && (
              <>
                <button
                  type="button"
                  onClick={() => void handleDuplicate()}
                  aria-label="Duplicate"
                  className="h-8 w-8 inline-flex items-center justify-center rounded cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete"
                  className="h-8 w-8 inline-flex items-center justify-center rounded text-rose-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </>
            )}
            <div className="h-4 w-px bg-[#E2E8F0] mx-0.5 shrink-0" />
            <button
              type="button"
              onClick={() => setZoomMult((z) => Math.max(0.4, Math.round((z - 0.15) * 100) / 100))}
              aria-label="Zoom out"
              className="h-8 w-7 inline-flex items-center justify-center rounded cursor-pointer shrink-0"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => setZoomMult(1)}
              className="text-[10.5px] font-mono text-[#64748B] px-1 whitespace-nowrap cursor-pointer shrink-0"
            >
              {Math.round(effectiveScale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoomMult((z) => Math.min(2.2, Math.round((z + 0.15) * 100) / 100))}
              aria-label="Zoom in"
              className="h-8 w-7 inline-flex items-center justify-center rounded cursor-pointer shrink-0"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </section>

        {/* Right Contextual Inspector Panel */}
        <aside
          className={`${
            mobilePane === 'edit' ? 'flex' : 'hidden'
          } lg:flex w-full lg:w-72 shrink-0 flex-col bg-white border-l border-[#E2E8F0] min-h-0 overflow-y-auto`}
        >
          <div className="px-4 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#172033]">
              {!selected
                ? 'Canvas Properties'
                : selected.kind === 'qr'
                ? 'QR Code Object'
                : selected.kind === 'text'
                ? 'Text Properties'
                : selected.kind === 'image'
                ? 'Image Properties'
                : 'Shape Properties'}
            </span>
          </div>

          <div className="p-3.5 space-y-4">
            {!selected && canvasSettingsPanel}

            {/* Text Inspector */}
            {selected && selected.kind === 'text' && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-medium text-[#64748B]">
                      Text content
                    </label>
                    <button
                      type="button"
                      title="Insert Bengali sample text"
                      onClick={() => {
                        const sample = 'স্ক্যান করুন';
                        const noto = findFontEntry('Noto Sans Bengali');
                        updateActiveProps({ text: sample }, true);
                        if (noto) void applyFontToActiveText(noto);
                      }}
                      className="text-[10.5px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                    >
                      বাংলা Sample
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={selected.text || ''}
                    onChange={(e) => updateActiveProps({ text: e.target.value })}
                    onBlur={() => pushHistory()}
                    className="w-full px-2.5 py-2 text-xs text-[#172033] bg-white border border-[#E2E8F0] rounded-md focus:border-[#2563EB] focus:outline-none resize-y"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                    Font family
                  </label>
                  <FontPicker
                    value={selected.fontFamily || DEFAULT_FONT_ENTRY.value}
                    previewText={selected.text}
                    onSelect={applyFontToActiveText}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                      Font weight
                    </label>
                    <select
                      value={
                        selected.fontWeight === 'bold'
                          ? 700
                          : selected.fontWeight === 'normal'
                          ? 400
                          : Number(selected.fontWeight) || 400
                      }
                      onChange={(e) => void applyWeightToActiveText(Number(e.target.value))}
                      className={inputCls}
                    >
                      {(() => {
                        const entry = findFontEntry(selected.fontFamily);
                        const weights = entry?.weights || [400, 700];
                        return FONT_WEIGHT_OPTIONS.filter((opt) =>
                          weights.includes(opt.value)
                        ).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ));
                      })()}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                      Font size
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProps({ fontSize: Math.max(8, (selected.fontSize || 36) - 2) }, true)
                        }
                        className="w-7 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                      <input
                        type="number"
                        min={8}
                        max={240}
                        value={selected.fontSize || 36}
                        onChange={(e) =>
                          updateActiveProps({ fontSize: Math.max(8, Number(e.target.value) || 12) }, true)
                        }
                        className={`${inputCls} font-mono text-center px-1`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProps({ fontSize: Math.min(240, (selected.fontSize || 36) + 2) }, true)
                        }
                        className="w-7 h-8 inline-flex items-center justify-center rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                    Text color
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label="Text color"
                      value={normalizeHex(selected.fill || '#172033', '#172033')}
                      onChange={(e) =>
                        updateActiveProps({ fill: e.target.value.toUpperCase() })
                      }
                      className="w-8 h-8 rounded border border-[#E2E8F0] p-0.5 cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      maxLength={7}
                      value={selected.fill || '#172033'}
                      onChange={(e) => updateActiveProps({ fill: e.target.value })}
                      className={`${inputCls} font-mono uppercase px-2`}
                    />
                  </div>
                </div>

                {/* Line Spacing & Letter Spacing */}
                <div className="space-y-2.5 pt-1">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-medium text-[#64748B]">Line spacing</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#172033]">
                        {(selected.lineHeight ?? 1.2).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={3.0}
                      step={0.05}
                      value={selected.lineHeight ?? 1.2}
                      onChange={(e) =>
                        updateActiveProps({ lineHeight: Number(e.target.value) })
                      }
                      onMouseUp={() => pushHistory()}
                      onTouchEnd={() => pushHistory()}
                      className="qr-range w-full"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-medium text-[#64748B]">Letter spacing</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#172033]">
                        {selected.charSpacing ?? 0}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={600}
                      step={10}
                      value={selected.charSpacing ?? 0}
                      onChange={(e) =>
                        updateActiveProps({ charSpacing: Number(e.target.value) })
                      }
                      onMouseUp={() => pushHistory()}
                      onTouchEnd={() => pushHistory()}
                      className="qr-range w-full"
                    />
                  </div>
                </div>

                {/* Bold / Italic / Underline / Text Align */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Bold"
                      onClick={() =>
                        void applyWeightToActiveText(
                          selected.fontWeight === 'bold' || Number(selected.fontWeight) >= 700
                            ? 400
                            : 700
                        )
                      }
                      className={`w-8 h-8 inline-flex items-center justify-center rounded border cursor-pointer ${
                        selected.fontWeight === 'bold' || Number(selected.fontWeight) >= 700
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                          : 'bg-white border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <Bold className="w-3.5 h-3.5" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      title="Italic"
                      onClick={() =>
                        updateActiveProps(
                          { fontStyle: selected.fontStyle === 'italic' ? 'normal' : 'italic' },
                          true
                        )
                      }
                      className={`w-8 h-8 inline-flex items-center justify-center rounded border cursor-pointer ${
                        selected.fontStyle === 'italic'
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                          : 'bg-white border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <Italic className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      title="Underline"
                      onClick={() =>
                        updateActiveProps({ underline: !selected.underline }, true)
                      }
                      className={`w-8 h-8 inline-flex items-center justify-center rounded border cursor-pointer ${
                        selected.underline
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                          : 'bg-white border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      <Underline className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'left', icon: AlignLeft },
                        { id: 'center', icon: AlignCenter },
                        { id: 'right', icon: AlignRight },
                      ] as const
                    ).map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          title={`Align ${a.id}`}
                          onClick={() => updateActiveProps({ textAlign: a.id }, true)}
                          className={`w-8 h-8 inline-flex items-center justify-center rounded border cursor-pointer ${
                            selected.textAlign === a.id
                              ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                              : 'bg-white border-[#E2E8F0] text-[#475569]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] font-medium text-[#64748B]">Highlight background</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label="Text highlight background"
                      value={normalizeHex(selected.textBackgroundColor || '#FFFFFF', '#FFFFFF')}
                      onChange={(e) =>
                        updateActiveProps({ textBackgroundColor: e.target.value.toUpperCase() })
                      }
                      className="w-7 h-6 rounded border border-[#E2E8F0] p-0.5 cursor-pointer"
                    />
                    {selected.textBackgroundColor && (
                      <button
                        type="button"
                        onClick={() => updateActiveProps({ textBackgroundColor: '' }, true)}
                        className="text-[11px] text-[#64748B] hover:text-rose-600 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {transformControls}
              </div>
            )}

            {/* Shape Inspector */}
            {selected && selected.kind === 'shape' && (
              <div className="space-y-3">
                {!selected.isLine && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#64748B]">Fill color</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProps(
                            { fill: selected.fill === 'transparent' ? '#2563EB' : 'transparent' },
                            true
                          )
                        }
                        className="text-[11px] text-[#2563EB] hover:underline cursor-pointer"
                      >
                        {selected.fill === 'transparent' ? 'Add fill' : 'No fill'}
                      </button>
                    </div>
                    {selected.fill !== 'transparent' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label="Shape fill color"
                          value={normalizeHex(selected.fill || '#2563EB', '#2563EB')}
                          onChange={(e) =>
                            updateActiveProps({ fill: e.target.value.toUpperCase() })
                          }
                          className="w-8 h-8 rounded border border-[#E2E8F0] p-0.5 cursor-pointer shrink-0"
                        />
                        <div className="grid grid-cols-8 gap-1 flex-1">
                          {SHAPE_COLOR_PRESETS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateActiveProps({ fill: hex }, true)}
                              className="h-5 rounded border border-[#CBD5E1] cursor-pointer"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-[#64748B]">Border / stroke</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Shape border color"
                      value={normalizeHex(selected.stroke || '#172033', '#172033')}
                      onChange={(e) =>
                        updateActiveProps({ stroke: e.target.value.toUpperCase() })
                      }
                      className="w-8 h-8 rounded border border-[#E2E8F0] p-0.5 cursor-pointer shrink-0"
                    />
                    <input
                      type="range"
                      min={0}
                      max={32}
                      value={selected.strokeWidth ?? 0}
                      onChange={(e) =>
                        updateActiveProps({ strokeWidth: Number(e.target.value) })
                      }
                      onMouseUp={() => pushHistory()}
                      className="qr-range flex-1"
                    />
                    <span className="w-7 text-right text-[11px] font-mono">
                      {selected.strokeWidth ?? 0}
                    </span>
                  </div>
                </div>

                {transformControls}
              </div>
            )}

            {/* Image Inspector */}
            {selected && selected.kind === 'image' && (
              <div className="space-y-3">
                <div className="text-xs font-medium text-[#172033] truncate">
                  {selected.layerName}
                </div>
                <button
                  type="button"
                  onClick={() => replaceImageInputRef.current?.click()}
                  className="w-full h-8 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#4F46E5]" strokeWidth={1.75} />
                  <span>Replace image</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updateActiveProps({ flipX: !selected.flipX }, true)}
                    className="h-8 inline-flex items-center justify-center gap-1 text-xs font-medium text-[#172033] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Flip H</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActiveProps({ flipY: !selected.flipY }, true)}
                    className="h-8 inline-flex items-center justify-center gap-1 text-xs font-medium text-[#172033] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md cursor-pointer"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Flip V</span>
                  </button>
                </div>
                {transformControls}
              </div>
            )}

            {/* QR Object Inspector */}
            {selected && selected.kind === 'qr' && (
              <div className="space-y-4">
                {qrStylePanel}
                {transformControls}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Saved Designs Drawer */}
      {savedDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#172033]/40 flex items-center justify-center p-4"
          onClick={() => setSavedDrawerOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#172033]">Saved Designs (Local)</h3>
              <button
                type="button"
                onClick={() => setSavedDrawerOpen(false)}
                className="p-1 text-[#64748B] hover:text-[#172033] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {savedDesigns.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-8">
                  No saved designs yet. Click <strong>Save</strong> in the toolbar to save your work on this device.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedDesigns.map((item) => (
                    <div
                      key={item.id}
                      className="border border-[#E2E8F0] rounded-lg overflow-hidden bg-[#F8FAFC] flex flex-col"
                    >
                      {item.thumbnailDataUrl ? (
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.name}
                          className="w-full h-28 object-contain bg-white border-b border-[#E2E8F0]"
                        />
                      ) : (
                        <div className="w-full h-28 flex items-center justify-center bg-white border-b border-[#E2E8F0]">
                          <QrCode className="w-8 h-8 text-[#CBD5E1]" />
                        </div>
                      )}
                      <div className="p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#172033] truncate">
                            {item.name}
                          </div>
                          <div className="text-[10.5px] font-mono text-[#64748B]">
                            {item.width}×{item.height}px
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleLoadSavedDesign(item)}
                            className="h-7 px-2.5 text-[11px] font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            aria-label="Delete saved design"
                            onClick={() => handleDeleteSavedDesign(item.id)}
                            className="h-7 w-7 inline-flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Page Size Setup / Change Dialog (Paper, Digital, Custom + Safe Reflow) */}
      <PageSizeDialog
        open={pageSizeDialogOpen}
        isInitialSetup={isInitialPageSetup}
        currentPresetId={presetId}
        currentWidthPx={canvasW}
        currentHeightPx={canvasH}
        currentWidthMm={printWidthMm}
        currentHeightMm={printHeightMm}
        currentUnit={pageUnit}
        hasExistingObjects={layers.length > 0}
        onApply={applyPageSizeSelection}
        onClose={() => {
          setPageSizeDialogOpen(false);
          setIsInitialPageSetup(false);
        }}
      />

      {/* Print Settings & Complete Canvas PDF Export Dialog */}
      {pdfDialogOpen && (() => {
        const previewLayout = resolveStudioPdfLayout({
          canvasW,
          canvasH,
          printWidthMm,
          printHeightMm,
          options: {
            pageSize: pdfPageSize,
            orientation: pdfOrientation,
            marginMm: pdfMarginMm,
            bleedMm: pdfBleedMm,
            showCropMarks: pdfCropMarks,
            printBackground: pdfPrintBg,
            fitToPage: pdfFitToPage,
            preserveVectors: pdfPreserveVectors,
          },
        });
        const maxPrevPx = 156;
        const pageRatio = previewLayout.pageWidthMm / Math.max(1, previewLayout.pageHeightMm);
        const prevBoxW = pageRatio >= 1 ? maxPrevPx : Math.max(60, Math.round(maxPrevPx * pageRatio));
        const prevBoxH = pageRatio >= 1 ? Math.max(60, Math.round(maxPrevPx / pageRatio)) : maxPrevPx;
        const bleedPctX = (previewLayout.bleedMm / previewLayout.pageWidthMm) * 100;
        const bleedPctY = (previewLayout.bleedMm / previewLayout.pageHeightMm) * 100;
        const drawLeftPct = (previewLayout.drawX / previewLayout.pageWidthMm) * 100;
        const drawTopPct = (previewLayout.drawY / previewLayout.pageHeightMm) * 100;
        const drawWPct = (previewLayout.drawW / previewLayout.pageWidthMm) * 100;
        const drawHPct = (previewLayout.drawH / previewLayout.pageHeightMm) * 100;

        return (
          <div
            className="fixed inset-0 z-[60] bg-[#0F172A]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-pdf-export-title"
            onClick={() => setPdfDialogOpen(false)}
          >
            <div
              className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2">
                  <FileDown className="w-4 h-4 text-[#2563EB]" strokeWidth={1.75} />
                  <h3 id="studio-pdf-export-title" className="text-sm font-semibold text-[#172033]">
                    Print Settings &amp; PDF Export
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPdfDialogOpen(false)}
                  aria-label="Close print settings dialog"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#E2E8F0]/60 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 overflow-y-auto flex-1">
                {/* Live Print Preview */}
                <div className="flex flex-col items-center justify-center rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] p-4 gap-3">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Print Preview
                  </span>
                  <div
                    className="relative bg-white shadow-md border border-[#CBD5E1] overflow-hidden shrink-0"
                    style={{ width: prevBoxW, height: prevBoxH }}
                  >
                    {/* Artwork placement */}
                    {printPreviewUrl ? (
                      <img
                        src={printPreviewUrl}
                        alt="Print preview"
                        className="absolute object-contain pointer-events-none"
                        style={{
                          left: `${drawLeftPct}%`,
                          top: `${drawTopPct}%`,
                          width: `${drawWPct}%`,
                          height: `${drawHPct}%`,
                          backgroundColor: pdfPrintBg && !canvasTransparent ? canvasBg : '#FFFFFF',
                        }}
                      />
                    ) : (
                      <div
                        className="absolute border border-dashed border-[#CBD5E1]"
                        style={{
                          left: `${drawLeftPct}%`,
                          top: `${drawTopPct}%`,
                          width: `${drawWPct}%`,
                          height: `${drawHPct}%`,
                        }}
                      />
                    )}
                    {/* Trim box when bleed is active */}
                    {previewLayout.bleedMm > 0 && (
                      <div
                        className="absolute border border-dashed border-rose-500/80 pointer-events-none"
                        style={{
                          left: `${bleedPctX}%`,
                          top: `${bleedPctY}%`,
                          right: `${bleedPctX}%`,
                          bottom: `${bleedPctY}%`,
                        }}
                      />
                    )}
                  </div>
                  <div className="text-center space-y-0.5">
                    <div className="text-[11px] font-mono font-semibold text-[#172033]">
                      {Math.round(previewLayout.trimWidthMm)} × {Math.round(previewLayout.trimHeightMm)} mm
                    </div>
                    <div className="text-[10.5px] text-[#64748B]">
                      {previewLayout.effectiveDpi} DPI raster
                      {pdfPreserveVectors ? ' · Vector QR' : ''}
                    </div>
                    {previewLayout.bleedMm > 0 && (
                      <div className="text-[10px] text-rose-600">
                        Dashed line = trim edge (+{previewLayout.bleedMm} mm bleed)
                      </div>
                    )}
                  </div>
                </div>

                {/* Print & PDF Controls */}
                <div className="space-y-3.5">
                  <div>
                    <span className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                      PDF page size
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {(
                        [
                          { id: 'canvas', label: 'Canvas' },
                          { id: 'a4', label: 'A4' },
                          { id: 'a5', label: 'A5' },
                          { id: 'a3', label: 'A3' },
                          { id: 'letter', label: 'Letter' },
                        ] as Array<{ id: StudioPdfPageSize; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPdfPageSize(opt.id)}
                          className={`h-8 rounded-md border text-xs font-medium cursor-pointer ${
                            pdfPageSize === opt.id
                              ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#CBD5E1]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                      Orientation
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'auto', label: 'Auto' },
                          { id: 'portrait', label: 'Portrait' },
                          { id: 'landscape', label: 'Landscape' },
                        ] as Array<{ id: StudioPdfOrientation; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPdfOrientation(opt.id)}
                          className={`h-8 rounded-md border text-xs font-medium cursor-pointer ${
                            pdfOrientation === opt.id
                              ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#CBD5E1]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-medium text-[#64748B] mb-1">
                        Margins
                      </span>
                      <select
                        value={pdfMarginMm}
                        onChange={(e) => setPdfMarginMm(Number(e.target.value))}
                        className={inputCls}
                      >
                        <option value={0}>0 mm (None)</option>
                        <option value={5}>5 mm (Narrow)</option>
                        <option value={8}>8 mm (Standard)</option>
                        <option value={12}>12 mm (Print safe)</option>
                        <option value={15}>15 mm (Wide)</option>
                        <option value={20}>20 mm (Extra wide)</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[#64748B] mb-1">
                        Bleed
                      </span>
                      <select
                        value={pdfBleedMm}
                        onChange={(e) => setPdfBleedMm(Number(e.target.value))}
                        className={inputCls}
                      >
                        <option value={0}>0 mm (None)</option>
                        <option value={3}>3 mm (Standard print)</option>
                        <option value={5}>5 mm (Wide bleed)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pdfFitToPage}
                        onChange={(e) => setPdfFitToPage(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
                      />
                      <span>Fit design to page</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pdfPrintBg}
                        onChange={(e) => setPdfPrintBg(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
                      />
                      <span>Print background color</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pdfPreserveVectors}
                        onChange={(e) => setPdfPreserveVectors(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
                      />
                      <span>Vector QR &amp; Latin text</span>
                    </label>
                    {pdfBleedMm > 0 && (
                      <label className="flex items-center gap-2 text-xs text-[#172033] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={pdfCropMarks}
                          onChange={(e) => setPdfCropMarks(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB]"
                        />
                        <span>Add crop marks</span>
                      </label>
                    )}
                  </div>

                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    Turn off <strong>Print background color</strong> for clean black-and-white photocopying. Vector QR codes stay sharp at any print size.
                  </p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyExport !== null}
                  onClick={() => void handlePrint()}
                  className="h-10 px-4 inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#172033] disabled:opacity-50 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#64748B]" strokeWidth={1.75} />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  disabled={busyExport !== null}
                  onClick={() => void handleExportPdf()}
                  className="flex-1 sm:flex-initial h-10 px-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-60 cursor-pointer touch-manipulation"
                >
                  {busyExport === 'pdf' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                      <span>Generating PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-4 h-4" strokeWidth={1.75} />
                      <span>Export PDF</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <ExportFallbackModal
        item={fallbackModalItem}
        onClose={() => setFallbackModalItem(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
