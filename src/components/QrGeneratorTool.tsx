import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  FileDown,
  Globe,
  ImagePlus,
  LayoutTemplate,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Type,
  UserSquare2,
  Wifi,
  X,
} from 'lucide-react';
import {
  AllFormsData,
  DEFAULT_CUSTOMIZATION,
  ErrorCorrectionLevel,
  QrCustomization,
  QrGradientDirection,
  QrType,
} from '../types/qr';
import {
  buildAndValidatePayload,
  getContrastRatio,
  isValidHexColor,
  normalizeHex,
} from '../lib/qrPayload';
import {
  copyQrPngToClipboard,
  prepareQrPngExport,
  prepareQrSvgExport,
  renderQrToCanvas,
} from '../lib/qrExport';
import { prepareQuickQrPdfExport, QuickPdfPageSize } from '../lib/pdfExport';
import {
  formatPageDimensions,
  getPresetById,
  SharedDesignDocument,
  SharedPdfPageSize,
} from '../types/editor';
import {
  buildStudioPdfOptionsFromDoc,
  exportSharedDesignDocument,
  renderSharedDesignPreviewUrl,
  resolveStudioPdfLayout,
} from '../lib/studioExport';
import {
  attemptDirectAnchorDownload,
  PreparedExport,
  revokePreparedExport,
} from '../lib/downloadManager';
import { ExportFallbackModal } from './ExportFallbackModal';
import {
  BG_COLOR_PRESETS,
  ECC_OPTIONS,
  FG_COLOR_PRESETS,
  FINDER_STYLE_OPTIONS,
  MODULE_STYLE_OPTIONS,
  QR_TOOLS,
  SIZE_OPTIONS,
} from '../data/siteContent';
import { FinderStyleIcon, ModuleStyleIcon } from './QrStyleIcons';
import { SmartLogoPicker } from './SmartLogoPicker';
import {
  classifyClipboardError,
  ClipboardErrorCode,
  getClipboardFailureMessage,
  isSecureClipboardContext,
  looksLikeUrlInput,
  tryLegacyPasteFallback,
} from '../lib/clipboard';

interface QrGeneratorToolProps {
  activeType: QrType;
  onChangeType: (type: QrType) => void;
  forms: AllFormsData;
  onUpdateForm: <K extends QrType>(type: K, next: Partial<AllFormsData[K]>) => void;
  customization: QrCustomization;
  onChangeCustomization: (next: QrCustomization) => void;
  onSaveToHistory: (params: {
    type: QrType;
    label: string;
    displaySummary: string;
    payload: string;
    omitWifiSecret: boolean;
    customization: QrCustomization;
    formSnapshot: Record<string, unknown>;
  }) => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
  onOpenStudio: () => void;
  designDoc: SharedDesignDocument;
  onChangeDesignDoc: (next: SharedDesignDocument) => void;
  onResetDesignDoc: () => void;
  resultTriggerKey?: number;
}

export const TOOL_ICONS: Record<
  QrType,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  url: Link2,
  text: Type,
  wifi: Wifi,
  email: Mail,
  phone: Phone,
  sms: MessageSquare,
  vcard: UserSquare2,
};

export function QrGeneratorTool({
  activeType,
  onChangeType,
  forms,
  onUpdateForm,
  customization,
  onChangeCustomization,
  onSaveToHistory,
  onNotify,
  onOpenStudio,
  designDoc,
  onChangeDesignDoc,
  onResetDesignDoc,
  resultTriggerKey = 0,
}: QrGeneratorToolProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewSectionRef = useRef<HTMLDivElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement | null>(null);
  const pasteResetTimerRef = useRef<number | null>(null);

  const [showWifiPassword, setShowWifiPassword] = useState(false);
  const [omitWifiSecretOnSave, setOmitWifiSecretOnSave] = useState(true);
  const [fgHexDraft, setFgHexDraft] = useState(customization.fgColor);
  const [gradHexDraft, setGradHexDraft] = useState(customization.gradientColor2 || '#2563EB');
  const [bgHexDraft, setBgHexDraft] = useState(customization.bgColor);
  const [openSections, setOpenSections] = useState<{
    moduleStyle: boolean;
    finderEye: boolean;
    fgColor: boolean;
    bgColor: boolean;
    gradient: boolean;
    centerLogo: boolean;
    sizeMargin: boolean;
    ecc: boolean;
  }>({
    moduleStyle: true,
    finderEye: false,
    fgColor: false,
    bgColor: false,
    gradient: false,
    centerLogo: false,
    sizeMargin: false,
    ecc: false,
  });
  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const [busyAction, setBusyAction] = useState<'png' | 'png-hires' | 'svg' | 'pdf' | 'copy-img' | null>(null);
  const [pdfPageSize, setPdfPageSize] = useState<QuickPdfPageSize>('a4');
  const [lastExport, setLastExport] = useState<PreparedExport | null>(null);
  const [fallbackModalItem, setFallbackModalItem] = useState<PreparedExport | null>(null);
  const lastExportRef = useRef<PreparedExport | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [pasteStatus, setPasteStatus] = useState<'idle' | 'reading' | 'done'>('idle');
  const [pasteFeedback, setPasteFeedback] = useState<{
    message: string;
    tone: 'info' | 'warning';
  } | null>(null);
  const [syncedDesignPreviewUrl, setSyncedDesignPreviewUrl] = useState<string | null>(
    designDoc.previewDataUrl
  );
  const [refreshingDesignPreview, setRefreshingDesignPreview] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);

  const isStudioDesignActive = Boolean(designDoc.hasCustomEdits && designDoc.canvasJson);
  const showResultArea = hasGenerated || isStudioDesignActive;

  useEffect(() => {
    if (resultTriggerKey > 0) {
      setHasGenerated(true);
    }
  }, [resultTriggerKey]);

  const studioDimensionsLabel = useMemo(
    () =>
      formatPageDimensions(
        designDoc.width,
        designDoc.height,
        designDoc.widthMm,
        designDoc.heightMm,
        designDoc.unit
      ),
    [designDoc.width, designDoc.height, designDoc.widthMm, designDoc.heightMm, designDoc.unit]
  );

  const studioPageLabel = useMemo(() => {
    const preset = getPresetById(designDoc.presetId);
    return preset ? `${preset.shortLabel} · ${studioDimensionsLabel}` : `Custom · ${studioDimensionsLabel}`;
  }, [designDoc.presetId, studioDimensionsLabel]);

  const studioPdfLayout = useMemo(
    () =>
      isStudioDesignActive
        ? resolveStudioPdfLayout({
            canvasW: designDoc.width,
            canvasH: designDoc.height,
            printWidthMm: designDoc.widthMm,
            printHeightMm: designDoc.heightMm,
            options: buildStudioPdfOptionsFromDoc(designDoc),
          })
        : null,
    [isStudioDesignActive, designDoc]
  );

  useEffect(() => {
    lastExportRef.current = lastExport;
  }, [lastExport]);

  useEffect(() => {
    return () => {
      if (pasteResetTimerRef.current) window.clearTimeout(pasteResetTimerRef.current);
      if (lastExportRef.current) revokePreparedExport(lastExportRef.current, 0);
    };
  }, []);

  useEffect(() => {
    setFgHexDraft(customization.fgColor);
    setGradHexDraft(customization.gradientColor2 || '#2563EB');
    setBgHexDraft(customization.bgColor);
  }, [customization.fgColor, customization.gradientColor2, customization.bgColor]);

  const validation = useMemo(
    () => buildAndValidatePayload(activeType, forms),
    [activeType, forms]
  );

  const effectiveBg = customization.transparentBg ? '#FFFFFF' : customization.bgColor;

  const contrastRatio = useMemo(() => {
    const r1 = getContrastRatio(customization.fgColor, effectiveBg);
    if (customization.useGradient && customization.gradientColor2) {
      const r2 = getContrastRatio(customization.gradientColor2, effectiveBg);
      return Math.min(r1, r2);
    }
    return r1;
  }, [customization.fgColor, customization.useGradient, customization.gradientColor2, effectiveBg]);

  const isLowContrast = contrastRatio < 3.0;
  const isInvertedWarning = (() => {
    const lum = (hex: string) => {
      const h = normalizeHex(hex, '#000000').slice(1);
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return lum(customization.fgColor) > lum(effectiveBg);
  })();

  useEffect(() => {
    if (isStudioDesignActive || !showResultArea) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    if (!validation.valid || !validation.payload) {
      setRenderError(null);
      return;
    }

    let cancelled = false;
    renderQrToCanvas(canvas, validation.payload, customization, 340)
      .then(() => {
        if (!cancelled) setRenderError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setRenderError(
            err instanceof Error
              ? err.message
              : 'Data is too long for a scannable QR code. Shorten your input.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isStudioDesignActive, showResultArea, validation.valid, validation.payload, customization]);

  // Keep the main complete-canvas preview fresh whenever Design Studio edits, URL, or QR style change
  useEffect(() => {
    if (!isStudioDesignActive) {
      setSyncedDesignPreviewUrl(null);
      setRefreshingDesignPreview(false);
      return;
    }
    if (designDoc.previewDataUrl) {
      setSyncedDesignPreviewUrl(designDoc.previewDataUrl);
    }
    if (!validation.valid || !validation.payload) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setRefreshingDesignPreview(true);
      renderSharedDesignPreviewUrl({
        doc: designDoc,
        qrPayload: validation.payload,
        qrCustomization: customization,
        maxDimOverride: 720,
      })
        .then((url) => {
          if (!cancelled) {
            setSyncedDesignPreviewUrl(url);
            setRenderError(null);
          }
        })
        .catch(() => {
          // Keep last valid preview if transient decode error occurs
        })
        .finally(() => {
          if (!cancelled) setRefreshingDesignPreview(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isStudioDesignActive,
    designDoc,
    validation.valid,
    validation.payload,
    customization,
  ]);

  const persistCurrentEntry = () => {
    if (!validation.valid || !validation.payload) return;
    const rawSnapshot = { ...forms[activeType] } as Record<string, unknown>;
    const omitSecret = activeType === 'wifi' && omitWifiSecretOnSave;
    if (omitSecret) {
      rawSnapshot.password = '';
    }
    onSaveToHistory({
      type: activeType,
      label: validation.label,
      displaySummary: validation.displaySummary,
      payload: omitSecret ? '' : validation.payload,
      omitWifiSecret: omitSecret,
      customization: { ...customization },
      formSnapshot: rawSnapshot,
    });
  };

  const handleGenerateClick = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setHasInteracted(true);
    if (!validation.valid || !validation.payload) {
      onNotify(validation.errorSummary || 'Enter a valid URL or content first.', 'error');
      return;
    }
    setHasGenerated(true);
    persistCurrentEntry();
    onNotify('QR code generated and ready to scan or download.', 'success');
    window.setTimeout(() => {
      previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const markPasteSuccess = () => {
    setPasteStatus('done');
    setPasteFeedback(null);
    if (pasteResetTimerRef.current) window.clearTimeout(pasteResetTimerRef.current);
    pasteResetTimerRef.current = window.setTimeout(() => setPasteStatus('idle'), 1600);
  };

  const handleClipboardFailure = (
    code: ClipboardErrorCode,
    target: HTMLInputElement | HTMLTextAreaElement | null
  ) => {
    setPasteStatus('idle');
    const msg = getClipboardFailureMessage(code);
    setPasteFeedback({
      message: msg,
      tone: code === 'empty' ? 'info' : 'warning',
    });
    if (target) {
      target.focus();
    }
    onNotify(msg, 'info');
  };

  const applyPastedValue = (raw: string, mode: 'url' | 'text') => {
    const pasted = raw.trim();
    if (!pasted) {
      handleClipboardFailure('empty', mode === 'url' ? urlInputRef.current : textInputRef.current);
      return;
    }
    setHasInteracted(true);
    if (mode === 'url' && !looksLikeUrlInput(pasted)) {
      onChangeType('text');
      onUpdateForm('text', { text: pasted.slice(0, 1500) });
      markPasteSuccess();
      onNotify('Text pasted from clipboard — switched to Text QR.', 'success');
    } else if (mode === 'url') {
      onUpdateForm('url', { url: pasted });
      markPasteSuccess();
      onNotify('Link pasted from clipboard.', 'success');
    } else {
      onUpdateForm('text', { text: pasted.slice(0, 1500) });
      markPasteSuccess();
      onNotify('Text pasted from clipboard.', 'success');
    }
  };

  const runDirectClipboardPaste = (
    mode: 'url' | 'text',
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const target = mode === 'url' ? urlInputRef.current : textInputRef.current;

    if (!isSecureClipboardContext()) {
      handleClipboardFailure('insecure', target);
      return;
    }

    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.readText === 'function'
    ) {
      // Call readText() DIRECTLY as the first async call inside the user click event
      // before any React state update so Android Chrome preserves transient user activation.
      const readPromise = navigator.clipboard.readText();
      setPasteStatus('reading');
      setPasteFeedback(null);

      readPromise.then(
        (text) => applyPastedValue(text, mode),
        (err) => handleClipboardFailure(classifyClipboardError(err), target)
      );
      return;
    }

    // Legacy fallback ONLY when navigator.clipboard.readText is unavailable
    const fallback = tryLegacyPasteFallback();
    if (fallback.status === 'ok') {
      applyPastedValue(fallback.text, mode);
    } else {
      handleClipboardFailure(fallback.status, target);
    }
  };

  const handlePasteUrl = (e?: React.MouseEvent<HTMLButtonElement>) =>
    runDirectClipboardPaste('url', e);

  const handlePasteText = (e?: React.MouseEvent<HTMLButtonElement>) =>
    runDirectClipboardPaste('text', e);

  const finalizePreparedExport = (item: PreparedExport) => {
    const prev = lastExportRef.current;
    if (prev && prev.id !== item.id) {
      // Keep previous Object URL alive briefly so any in-flight browser read finishes safely
      revokePreparedExport(prev, 60000);
    }
    setLastExport(item);
    persistCurrentEntry();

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

  const handleDownloadPng = async (overrideSize?: number) => {
    setHasInteracted(true);
    if (!validation.valid || !validation.payload) {
      onNotify(validation.errorSummary || 'Complete the required fields first.', 'error');
      return;
    }
    const targetSize = overrideSize ?? customization.size;
    try {
      setBusyAction('png');
      const item = isStudioDesignActive
        ? await exportSharedDesignDocument({
            doc: designDoc,
            format: 'png',
            fileBase: validation.suggestedFileBase,
            qrPayload: validation.payload,
            qrCustomization: customization,
          })
        : await prepareQrPngExport(
            validation.payload,
            customization,
            validation.suggestedFileBase,
            targetSize
          );
      finalizePreparedExport(item);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Unable to export PNG: ${err.message}`
          : 'Unable to export PNG at this resolution. Try 2048px or SVG format.';
      onNotify(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadSvg = async () => {
    setHasInteracted(true);
    if (!validation.valid || !validation.payload) {
      onNotify(validation.errorSummary || 'Complete the required fields first.', 'error');
      return;
    }
    try {
      setBusyAction('svg');
      const item = isStudioDesignActive
        ? await exportSharedDesignDocument({
            doc: designDoc,
            format: 'svg',
            fileBase: validation.suggestedFileBase,
            qrPayload: validation.payload,
            qrCustomization: customization,
          })
        : await prepareQrSvgExport(
            validation.payload,
            customization,
            validation.suggestedFileBase
          );
      finalizePreparedExport(item);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Unable to export SVG: ${err.message}`
          : 'Unable to export SVG. Please try again.';
      onNotify(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    setHasInteracted(true);
    if (!validation.valid || !validation.payload) {
      onNotify(validation.errorSummary || 'Complete the required fields first.', 'error');
      return;
    }
    try {
      setBusyAction('pdf');
      const item = isStudioDesignActive
        ? await exportSharedDesignDocument({
            doc: designDoc,
            format: 'pdf',
            fileBase: validation.suggestedFileBase,
            qrPayload: validation.payload,
            qrCustomization: customization,
          })
        : await prepareQuickQrPdfExport(
            validation.payload,
            customization,
            validation.label,
            validation.displaySummary,
            validation.suggestedFileBase,
            pdfPageSize
          );
      finalizePreparedExport(item);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? `Unable to export PDF: ${err.message}`
          : 'Unable to generate PDF. Please try again or use PNG/SVG download.';
      onNotify(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualSave = () => {
    setHasInteracted(true);
    if (!validation.valid || !validation.payload) {
      onNotify(validation.errorSummary || 'Enter valid details before saving.', 'error');
      return;
    }
    persistCurrentEntry();
    onNotify(
      activeType === 'wifi' && omitWifiSecretOnSave
        ? 'Saved to device history (Wi-Fi password omitted).'
        : 'Saved to device history.',
      'success'
    );
  };

  const handleCopyPayload = async () => {
    if (!validation.valid || !validation.payload) return;
    try {
      await navigator.clipboard.writeText(validation.payload);
      setCopiedPayload(true);
      onNotify('Exact QR destination copied to clipboard.', 'success');
      setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      onNotify('Clipboard access was blocked by your browser.', 'error');
    }
  };

  const handleCopyImage = async () => {
    if (!validation.valid || !validation.payload) return;
    try {
      setBusyAction('copy-img');
      const ok = await copyQrPngToClipboard(validation.payload, customization);
      if (ok) {
        onNotify('QR image copied to clipboard.', 'success');
      } else {
        onNotify('Image clipboard copy is not supported in this browser. Use Download PNG.', 'info');
      }
    } catch {
      onNotify('Could not copy image to clipboard. Try Download PNG.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetCustomization = () => {
    onChangeCustomization({ ...DEFAULT_CUSTOMIZATION });
    onNotify('Customization reset to defaults.', 'info');
  };

  const handleFgHexInput = (val: string) => {
    setFgHexDraft(val);
    if (isValidHexColor(val)) {
      onChangeCustomization({
        ...customization,
        fgColor: normalizeHex(val, customization.fgColor),
      });
    }
  };

  const handleBgHexInput = (val: string) => {
    setBgHexDraft(val);
    if (isValidHexColor(val)) {
      onChangeCustomization({
        ...customization,
        bgColor: normalizeHex(val, customization.bgColor),
      });
    }
  };

  const handleGradHexInput = (val: string) => {
    setGradHexDraft(val);
    if (isValidHexColor(val)) {
      onChangeCustomization({
        ...customization,
        gradientColor2: normalizeHex(val, customization.gradientColor2 || '#2563EB'),
      });
    }
  };

  const inputBaseClass =
    'w-full h-10 px-3 text-sm text-[#172033] bg-white border border-[#E2E8F0] rounded-md placeholder:text-[#94A3B8] transition-colors hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none';
  const compactInputClass =
    'w-full h-8 px-2 text-xs text-[#172033] bg-white border border-[#E2E8F0] rounded-md placeholder:text-[#94A3B8] transition-colors hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none';
  const inputErrorClass = 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15';
  const labelBaseClass = 'block text-[13px] font-medium text-[#172033] mb-1.5';

  const shouldShowError = (fieldKey: string, hasValue: boolean) =>
    Boolean(validation.errors[fieldKey] && (hasInteracted || hasValue));

  const isUrlMissingScheme =
    activeType === 'url' &&
    forms.url.url.trim().length > 0 &&
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(forms.url.url.trim()) &&
    validation.valid;

  const renderFormFields = () => {
    switch (activeType) {
      case 'url':
        return (
          <form onSubmit={handleGenerateClick} noValidate className="space-y-2.5">
            <div>
              <label htmlFor="qr-url-input" className="block text-xs font-medium text-[#172033] mb-1">
                Destination URL <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Globe
                  className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  ref={urlInputRef}
                  id="qr-url-input"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Enter a URL or text..."
                  value={forms.url.url}
                  onChange={(e) => {
                    setHasInteracted(true);
                    if (pasteFeedback) setPasteFeedback(null);
                    onUpdateForm('url', { url: e.target.value });
                  }}
                  onPaste={() => {
                    setHasInteracted(true);
                    if (pasteFeedback) setPasteFeedback(null);
                  }}
                  className={`select-text w-full h-11 pl-9 ${
                    forms.url.url ? 'pr-[114px]' : 'pr-[86px]'
                  } text-sm text-[#172033] bg-white border rounded-lg placeholder:text-[#94A3B8] transition-colors focus:ring-2 focus:outline-none ${
                    shouldShowError('url', forms.url.url.length > 0)
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#2563EB] focus:ring-[#2563EB]/15'
                  }`}
                />
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1 z-10">
                  {forms.url.url && (
                    <button
                      type="button"
                      onClick={() => {
                        setPasteFeedback(null);
                        onUpdateForm('url', { url: '' });
                        urlInputRef.current?.focus();
                      }}
                      aria-label="Clear URL"
                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC] transition-colors cursor-pointer touch-manipulation"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePasteUrl}
                    disabled={pasteStatus === 'reading'}
                    aria-label="Paste from clipboard"
                    className={`h-8 inline-flex items-center gap-1 px-2.5 text-xs font-medium rounded-md border transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      pasteStatus === 'done'
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-[#172033] bg-[#F8FAFC] hover:bg-[#E2E8F0]/70 active:bg-[#E2E8F0] border-[#E2E8F0]'
                    } disabled:opacity-70`}
                  >
                    {pasteStatus === 'reading' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" strokeWidth={1.75} />
                    ) : pasteStatus === 'done' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2} />
                    ) : (
                      <ClipboardPaste className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={1.75} />
                    )}
                    <span>{pasteStatus === 'done' ? 'Pasted' : 'Paste'}</span>
                  </button>
                </div>
              </div>

              {pasteFeedback ? (
                <p
                  role="status"
                  aria-live="polite"
                  className={`mt-1.5 flex items-start gap-1.5 text-xs rounded-md px-2.5 py-1.5 border ${
                    pasteFeedback.tone === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]'
                  }`}
                >
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      pasteFeedback.tone === 'warning' ? 'text-amber-600' : 'text-[#2563EB]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{pasteFeedback.message}</span>
                </p>
              ) : shouldShowError('url', forms.url.url.length > 0) ? (
                <p className="mt-1 text-xs text-rose-600" role="alert">
                  {validation.errors.url}
                </p>
              ) : isUrlMissingScheme ? (
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Encodes as{' '}
                  <span className="font-mono text-[#172033] break-all">{validation.payload}</span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <div className="flex-1 min-w-0">
                <label htmlFor="qr-url-label" className="block text-xs font-medium text-[#64748B] mb-1">
                  Label <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="qr-url-label"
                  type="text"
                  maxLength={60}
                  placeholder="e.g., Storefront or Channel"
                  value={forms.url.label}
                  onChange={(e) => onUpdateForm('url', { label: e.target.value })}
                  className="w-full h-9 px-3 text-[13px] text-[#172033] bg-white border border-[#E2E8F0] rounded-md placeholder:text-[#94A3B8] transition-colors hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="h-10 sm:h-9 sm:w-auto w-full inline-flex items-center justify-center gap-1.5 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </form>
        );

      case 'text':
        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label htmlFor="qr-text-input" className="text-[13px] font-medium text-[#172033]">
                  Text content <span className="text-rose-600">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePasteText}
                    disabled={pasteStatus === 'reading'}
                    className={`h-7 inline-flex items-center gap-1 px-2 text-xs font-medium rounded border transition-colors cursor-pointer touch-manipulation ${
                      pasteStatus === 'done'
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-[#172033] bg-[#F8FAFC] hover:bg-[#E2E8F0]/70 border-[#E2E8F0]'
                    }`}
                  >
                    {pasteStatus === 'reading' ? (
                      <Loader2 className="w-3 h-3 animate-spin text-[#2563EB]" strokeWidth={1.75} />
                    ) : pasteStatus === 'done' ? (
                      <Check className="w-3 h-3 text-emerald-600" strokeWidth={2} />
                    ) : (
                      <ClipboardPaste className="w-3 h-3 text-[#2563EB]" strokeWidth={1.75} />
                    )}
                    <span>{pasteStatus === 'done' ? 'Pasted' : 'Paste'}</span>
                  </button>
                  <span className="text-xs font-mono tabular-nums text-[#64748B]">
                    {forms.text.text.length}/1500
                  </span>
                </div>
              </div>
              <textarea
                ref={textInputRef}
                id="qr-text-input"
                rows={4}
                maxLength={1500}
                placeholder="Enter a URL or text..."
                value={forms.text.text}
                onChange={(e) => {
                  setHasInteracted(true);
                  if (pasteFeedback) setPasteFeedback(null);
                  onUpdateForm('text', { text: e.target.value });
                }}
                onPaste={() => {
                  setHasInteracted(true);
                  if (pasteFeedback) setPasteFeedback(null);
                }}
                className={`${inputBaseClass} h-auto min-h-[112px] py-2.5 resize-y ${
                  shouldShowError('text', forms.text.text.length > 0) ? inputErrorClass : ''
                }`}
              />
              {pasteFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className={`mt-1.5 flex items-start gap-1.5 text-xs rounded-md px-2.5 py-1.5 border ${
                    pasteFeedback.tone === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]'
                  }`}
                >
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      pasteFeedback.tone === 'warning' ? 'text-amber-600' : 'text-[#2563EB]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{pasteFeedback.message}</span>
                </p>
              )}
              {shouldShowError('text', forms.text.text.length > 0) && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">
                  {validation.errors.text}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="qr-text-label" className={labelBaseClass}>
                  Label <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="qr-text-label"
                  type="text"
                  maxLength={60}
                  placeholder="e.g., Check-in instructions"
                  value={forms.text.label}
                  onChange={(e) => onUpdateForm('text', { label: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
              <button
                type="button"
                onClick={() => handleGenerateClick()}
                className="h-10 sm:w-auto w-full inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        );

      case 'wifi':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="qr-wifi-ssid" className={labelBaseClass}>
                  Network name (SSID) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="qr-wifi-ssid"
                  type="text"
                  maxLength={64}
                  autoComplete="off"
                  placeholder="e.g., OfficeGuestWiFi"
                  value={forms.wifi.ssid}
                  onChange={(e) => {
                    setHasInteracted(true);
                    onUpdateForm('wifi', { ssid: e.target.value });
                  }}
                  className={`${inputBaseClass} ${
                    shouldShowError('ssid', forms.wifi.ssid.length > 0) ? inputErrorClass : ''
                  }`}
                />
                {shouldShowError('ssid', forms.wifi.ssid.length > 0) && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">
                    {validation.errors.ssid}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="qr-wifi-encryption" className={labelBaseClass}>
                  Security type
                </label>
                <select
                  id="qr-wifi-encryption"
                  value={forms.wifi.encryption}
                  onChange={(e) =>
                    onUpdateForm('wifi', {
                      encryption: e.target.value as 'WPA' | 'WEP' | 'nopass',
                    })
                  }
                  className={inputBaseClass}
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP (Legacy)</option>
                  <option value="nopass">None (Open network)</option>
                </select>
              </div>
            </div>

            {forms.wifi.encryption !== 'nopass' && (
              <div>
                <label htmlFor="qr-wifi-password" className={labelBaseClass}>
                  Password <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="qr-wifi-password"
                    type={showWifiPassword ? 'text' : 'password'}
                    autoComplete="off"
                    maxLength={128}
                    placeholder="Enter network password"
                    value={forms.wifi.password}
                    onChange={(e) => {
                      setHasInteracted(true);
                      onUpdateForm('wifi', { password: e.target.value });
                    }}
                    className={`${inputBaseClass} pr-10 ${
                      shouldShowError('password', forms.wifi.password.length > 0)
                        ? inputErrorClass
                        : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowWifiPassword((p) => !p)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    aria-label={showWifiPassword ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'}
                  >
                    {showWifiPassword ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
                {shouldShowError('password', forms.wifi.password.length > 0) && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">
                    {validation.errors.password}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-[13px] text-[#172033] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={forms.wifi.hidden}
                    onChange={(e) => onUpdateForm('wifi', { hidden: e.target.checked })}
                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <span>Hidden network</span>
                </label>

                {forms.wifi.encryption !== 'nopass' && (
                  <label className="inline-flex items-center gap-2 text-[13px] text-[#172033] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={omitWifiSecretOnSave}
                      onChange={(e) => setOmitWifiSecretOnSave(e.target.checked)}
                      className="w-4 h-4 rounded border-[#CBD5E1] text-[#4F46E5] focus:ring-[#4F46E5]"
                    />
                    <span>Exclude password from history</span>
                  </label>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleGenerateClick()}
                className="h-10 sm:w-auto w-full inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex items-start gap-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-xs text-[#64748B]">
              <Lock className="w-3.5 h-3.5 text-[#4F46E5] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>Credentials are encoded locally in your browser and never transmitted.</span>
            </div>
          </div>
        );

      case 'email':
        return (
          <div className="space-y-4">
            <div>
              <label htmlFor="qr-email-to" className={labelBaseClass}>
                Recipient email <span className="text-rose-600">*</span>
              </label>
              <input
                id="qr-email-to"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="hello@example.com"
                value={forms.email.to}
                onChange={(e) => {
                  setHasInteracted(true);
                  onUpdateForm('email', { to: e.target.value });
                }}
                className={`${inputBaseClass} ${
                  shouldShowError('to', forms.email.to.length > 0) ? inputErrorClass : ''
                }`}
              />
              {shouldShowError('to', forms.email.to.length > 0) && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">
                  {validation.errors.to}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="qr-email-subject" className={labelBaseClass}>
                Subject <span className="text-[#64748B] font-normal">(optional)</span>
              </label>
              <input
                id="qr-email-subject"
                type="text"
                maxLength={200}
                placeholder="e.g., Sales inquiry"
                value={forms.email.subject}
                onChange={(e) => onUpdateForm('email', { subject: e.target.value })}
                className={inputBaseClass}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="qr-email-body" className="text-[13px] font-medium text-[#172033]">
                  Message <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <span className="text-xs font-mono tabular-nums text-[#64748B]">
                  {forms.email.body.length}/1000
                </span>
              </div>
              <textarea
                id="qr-email-body"
                rows={3}
                maxLength={1000}
                placeholder="Pre-fill a short email message..."
                value={forms.email.body}
                onChange={(e) => onUpdateForm('email', { body: e.target.value })}
                className={`${inputBaseClass} h-auto min-h-[88px] py-2.5 resize-y`}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleGenerateClick()}
                className="h-10 sm:w-auto w-full inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        );

      case 'phone':
        return (
          <div className="space-y-4">
            <div>
              <label htmlFor="qr-phone-input" className={labelBaseClass}>
                Phone number <span className="text-rose-600">*</span>
              </label>
              <input
                id="qr-phone-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+1 555 019 2834"
                value={forms.phone.phone}
                onChange={(e) => {
                  setHasInteracted(true);
                  onUpdateForm('phone', { phone: e.target.value });
                }}
                className={`${inputBaseClass} ${
                  shouldShowError('phone', forms.phone.phone.length > 0) ? inputErrorClass : ''
                }`}
              />
              {shouldShowError('phone', forms.phone.phone.length > 0) ? (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">
                  {validation.errors.phone}
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-[#64748B]">
                  Include the country code (for example, +1 or +44) for international calling.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="qr-phone-label" className={labelBaseClass}>
                  Label <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="qr-phone-label"
                  type="text"
                  maxLength={60}
                  placeholder="e.g., Front desk"
                  value={forms.phone.label}
                  onChange={(e) => onUpdateForm('phone', { label: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
              <button
                type="button"
                onClick={() => handleGenerateClick()}
                className="h-10 sm:w-auto w-full inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        );

      case 'sms':
        return (
          <div className="space-y-4">
            <div>
              <label htmlFor="qr-sms-phone" className={labelBaseClass}>
                Phone number <span className="text-rose-600">*</span>
              </label>
              <input
                id="qr-sms-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+1 555 019 2834"
                value={forms.sms.phone}
                onChange={(e) => {
                  setHasInteracted(true);
                  onUpdateForm('sms', { phone: e.target.value });
                }}
                className={`${inputBaseClass} ${
                  shouldShowError('phone', forms.sms.phone.length > 0) ? inputErrorClass : ''
                }`}
              />
              {shouldShowError('phone', forms.sms.phone.length > 0) && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">
                  {validation.errors.phone}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="qr-sms-message" className="text-[13px] font-medium text-[#172033]">
                  Pre-filled message <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <span className="text-xs font-mono tabular-nums text-[#64748B]">
                  {forms.sms.message.length}/500
                </span>
              </div>
              <textarea
                id="qr-sms-message"
                rows={3}
                maxLength={500}
                placeholder="e.g., Hello, I would like to schedule a callback."
                value={forms.sms.message}
                onChange={(e) => onUpdateForm('sms', { message: e.target.value })}
                className={`${inputBaseClass} h-auto min-h-[88px] py-2.5 resize-y`}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleGenerateClick()}
                className="h-10 sm:w-auto w-full inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        );

      case 'vcard':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="qr-vcard-first" className={labelBaseClass}>
                  First name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="qr-vcard-first"
                  type="text"
                  maxLength={60}
                  placeholder="Alex"
                  value={forms.vcard.firstName}
                  onChange={(e) => {
                    setHasInteracted(true);
                    onUpdateForm('vcard', { firstName: e.target.value });
                  }}
                  className={`${inputBaseClass} ${
                    shouldShowError('firstName', forms.vcard.firstName.length > 0)
                      ? inputErrorClass
                      : ''
                  }`}
                />
              </div>

              <div>
                <label htmlFor="qr-vcard-last" className={labelBaseClass}>
                  Last name
                </label>
                <input
                  id="qr-vcard-last"
                  type="text"
                  maxLength={60}
                  placeholder="Morgan"
                  value={forms.vcard.lastName}
                  onChange={(e) => {
                    setHasInteracted(true);
                    onUpdateForm('vcard', { lastName: e.target.value });
                  }}
                  className={inputBaseClass}
                />
              </div>
            </div>
            {shouldShowError('firstName', false) && (
              <p className="-mt-2 text-xs text-rose-600" role="alert">
                {validation.errors.firstName}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="qr-vcard-org" className={labelBaseClass}>
                  Company
                </label>
                <input
                  id="qr-vcard-org"
                  type="text"
                  maxLength={80}
                  placeholder="Northstar Systems"
                  value={forms.vcard.organization}
                  onChange={(e) => {
                    setHasInteracted(true);
                    onUpdateForm('vcard', { organization: e.target.value });
                  }}
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label htmlFor="qr-vcard-title" className={labelBaseClass}>
                  Job title
                </label>
                <input
                  id="qr-vcard-title"
                  type="text"
                  maxLength={80}
                  placeholder="Product Manager"
                  value={forms.vcard.title}
                  onChange={(e) => onUpdateForm('vcard', { title: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="qr-vcard-phone" className={labelBaseClass}>
                  Phone
                </label>
                <input
                  id="qr-vcard-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="+1 555 019 2834"
                  value={forms.vcard.phone}
                  onChange={(e) => {
                    setHasInteracted(true);
                    onUpdateForm('vcard', { phone: e.target.value });
                  }}
                  className={`${inputBaseClass} ${
                    shouldShowError('phone', forms.vcard.phone.length > 0) ? inputErrorClass : ''
                  }`}
                />
                {shouldShowError('phone', forms.vcard.phone.length > 0) && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">
                    {validation.errors.phone}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="qr-vcard-email" className={labelBaseClass}>
                  Email
                </label>
                <input
                  id="qr-vcard-email"
                  type="email"
                  inputMode="email"
                  placeholder="alex@example.com"
                  value={forms.vcard.email}
                  onChange={(e) => {
                    setHasInteracted(true);
                    onUpdateForm('vcard', { email: e.target.value });
                  }}
                  className={`${inputBaseClass} ${
                    shouldShowError('email', forms.vcard.email.length > 0) ? inputErrorClass : ''
                  }`}
                />
                {shouldShowError('email', forms.vcard.email.length > 0) && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">
                    {validation.errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="qr-vcard-website" className={labelBaseClass}>
                Website
              </label>
              <input
                id="qr-vcard-website"
                type="url"
                inputMode="url"
                placeholder="https://example.com"
                value={forms.vcard.website}
                onChange={(e) => {
                  setHasInteracted(true);
                  onUpdateForm('vcard', { website: e.target.value });
                }}
                className={`${inputBaseClass} ${
                  shouldShowError('website', forms.vcard.website.length > 0) ? inputErrorClass : ''
                }`}
              />
              {shouldShowError('website', forms.vcard.website.length > 0) && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">
                  {validation.errors.website}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="qr-vcard-street" className={labelBaseClass}>
                  Street address <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="qr-vcard-street"
                  type="text"
                  maxLength={100}
                  placeholder="123 Market Street, Suite 400"
                  value={forms.vcard.street}
                  onChange={(e) => onUpdateForm('vcard', { street: e.target.value })}
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label htmlFor="qr-vcard-city" className={labelBaseClass}>
                  City
                </label>
                <input
                  id="qr-vcard-city"
                  type="text"
                  maxLength={60}
                  placeholder="Seattle"
                  value={forms.vcard.city}
                  onChange={(e) => onUpdateForm('vcard', { city: e.target.value })}
                  className={inputBaseClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qr-vcard-state" className={labelBaseClass}>
                    State
                  </label>
                  <input
                    id="qr-vcard-state"
                    type="text"
                    maxLength={40}
                    placeholder="WA"
                    value={forms.vcard.state}
                    onChange={(e) => onUpdateForm('vcard', { state: e.target.value })}
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <label htmlFor="qr-vcard-zip" className={labelBaseClass}>
                    Postal code
                  </label>
                  <input
                    id="qr-vcard-zip"
                    type="text"
                    maxLength={20}
                    placeholder="98101"
                    value={forms.vcard.zip}
                    onChange={(e) => onUpdateForm('vcard', { zip: e.target.value })}
                    className={inputBaseClass}
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="qr-vcard-country" className={labelBaseClass}>
                  Country
                </label>
                <input
                  id="qr-vcard-country"
                  type="text"
                  maxLength={60}
                  placeholder="United States"
                  value={forms.vcard.country}
                  onChange={(e) => onUpdateForm('vcard', { country: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label htmlFor="qr-vcard-note" className={labelBaseClass}>
                  Note <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="qr-vcard-note"
                  type="text"
                  maxLength={180}
                  placeholder="e.g., Available Monday to Friday"
                  value={forms.vcard.note}
                  onChange={(e) => onUpdateForm('vcard', { note: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
              <button
                type="button"
                onClick={() => handleGenerateClick()}
                className="h-10 sm:w-auto w-full inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Generate QR Code</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex items-start gap-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-xs text-[#64748B]">
              <Lock className="w-3.5 h-3.5 text-[#4F46E5] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>Formatted locally as standard vCard 3.0. Nothing is uploaded.</span>
            </div>
          </div>
        );
    }
  };

  const activeTool = QR_TOOLS.find((t) => t.type === activeType);

  return (
    <div className="rounded-xl bg-white border border-[#E2E8F0] overflow-hidden shadow-xs">
      {/* Compact segmented tab bar */}
      <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-2 sm:px-4">
        <div
          role="tablist"
          aria-label="QR generator mode"
          className="flex items-center gap-0.5 overflow-x-auto no-scrollbar -mb-px"
        >
          {QR_TOOLS.map((tool) => {
            const Icon = TOOL_ICONS[tool.type];
            const isActive = activeType === tool.type;
            return (
              <button
                key={tool.type}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => {
                  setHasInteracted(false);
                  if (!isStudioDesignActive) {
                    setHasGenerated(false);
                  }
                  onChangeType(tool.type);
                }}
                className={`inline-flex items-center gap-1.5 h-10 px-2.5 sm:px-3 text-[12.5px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#2563EB] text-[#172033] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#172033]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${isActive ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`}
                  strokeWidth={1.75}
                />
                <span>{tool.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1: Compact Input Form & Create Button */}
      <div className="p-3 sm:p-4">
        {activeType !== 'url' && (
          <div className="mb-2.5">
            <h2 className="text-sm font-semibold text-[#172033]">
              {activeTool?.label} QR Code
            </h2>
            <p className="text-xs text-[#64748B]">{activeTool?.description}</p>
          </div>
        )}
        {renderFormFields()}
      </div>

      {/* Step 2: Compact QR Result Area (1. Preview -> 2. Downloads -> 3. Destination -> 4. Edit Design -> 5. Customize -> 6. Advanced) */}
      {showResultArea && (
        <div
          ref={previewSectionRef}
          aria-live="polite"
          className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:p-4 scroll-mt-16"
        >
          <div className="max-w-xl mx-auto w-full space-y-2.5">
            {/* 1. Centered QR / Complete Design Preview + 2. PNG, SVG, PDF Download Row */}
            <div className="max-w-[300px] sm:max-w-[320px] mx-auto w-full flex flex-col items-center gap-2">
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#172033]">
                  {isStudioDesignActive ? 'Design Preview' : 'Generated QR Code'}
                </span>
                <span className="text-[10.5px] font-mono tabular-nums text-[#64748B] truncate">
                  {isStudioDesignActive
                    ? studioPageLabel
                    : `${customization.size}px · ECC ${customization.errorCorrectionLevel}`}
                </span>
              </div>

              <div
                className={`relative w-full flex items-center justify-center rounded-lg border border-[#E2E8F0] p-2 sm:p-2.5 ${
                  isStudioDesignActive
                    ? designDoc.transparentBg
                      ? 'qr-checkerboard'
                      : 'bg-[#E2E8F0]/45'
                    : customization.transparentBg
                    ? 'qr-checkerboard'
                    : 'bg-white'
                }`}
              >
                {validation.valid && !renderError ? (
                  isStudioDesignActive ? (
                    syncedDesignPreviewUrl ? (
                      <div className="w-full flex items-center justify-center">
                        <img
                          src={syncedDesignPreviewUrl}
                          alt={`Live complete design preview for ${designDoc.designName}`}
                          className="max-w-full max-h-[220px] w-auto h-auto rounded border border-[#CBD5E1] bg-white shadow-sm object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-6 text-xs text-[#64748B]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#4F46E5]" strokeWidth={1.75} />
                        <span>Syncing design preview…</span>
                      </div>
                    )
                  ) : (
                    <canvas
                      ref={previewCanvasRef}
                      className="max-w-[184px] sm:max-w-[200px] w-full h-auto"
                      aria-label={`Live QR code preview for ${validation.label}`}
                    />
                  )
                ) : (
                  <div className="text-center px-3 py-4 max-w-[240px] space-y-1 bg-white/90 rounded-md">
                    <div className="w-8 h-8 mx-auto rounded-md bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#94A3B8]">
                      {(() => {
                        const Icon = TOOL_ICONS[activeType];
                        return <Icon className="w-4 h-4" strokeWidth={1.75} />;
                      })()}
                    </div>
                    <p className="text-xs font-semibold text-[#172033]">
                      {renderError ? 'Unable to render code' : 'Check input fields'}
                    </p>
                    <p className="text-[11px] text-[#64748B] leading-snug">
                      {renderError ||
                        validation.errorSummary ||
                        'Enter valid details above and click Generate QR Code.'}
                    </p>
                  </div>
                )}

                {isStudioDesignActive && refreshingDesignPreview && (
                  <div className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-white/95 border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-medium text-[#475569] shadow-xs">
                    <Loader2 className="w-3 h-3 animate-spin text-[#4F46E5]" strokeWidth={2} />
                    <span>Syncing…</span>
                  </div>
                )}
              </div>

              {/* 2. Compact horizontal Download controls: PNG, SVG, PDF */}
              <div className="w-full grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDownloadPng(customization.size)}
                  disabled={!validation.valid || Boolean(renderError) || busyAction !== null}
                  title={
                    isStudioDesignActive
                      ? `Download Design PNG (${studioDimensionsLabel})`
                      : `Download PNG (${customization.size} × ${customization.size}px)`
                  }
                  className="h-9 inline-flex items-center justify-center gap-1 px-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                >
                  {busyAction === 'png' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.75} />
                  ) : (
                    <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  )}
                  <span>{busyAction === 'png' ? 'Saving…' : 'PNG'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={!validation.valid || Boolean(renderError) || busyAction !== null}
                  title={isStudioDesignActive ? 'Download Design SVG' : 'Download vector SVG'}
                  className="h-9 inline-flex items-center justify-center gap-1 px-2 text-xs font-semibold text-[#4F46E5] bg-white hover:bg-[#EEF2FF] border border-[#C7D2FE] disabled:border-[#E2E8F0] disabled:text-[#94A3B8] disabled:bg-[#F8FAFC] disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                >
                  {busyAction === 'svg' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.75} />
                  ) : (
                    <FileCode2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  )}
                  <span>{busyAction === 'svg' ? 'Saving…' : 'SVG'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={!validation.valid || Boolean(renderError) || busyAction !== null}
                  title={isStudioDesignActive ? 'Download Design PDF' : 'Download printable PDF'}
                  className="h-9 inline-flex items-center justify-center gap-1 px-2 text-xs font-semibold text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] disabled:border-[#E2E8F0] disabled:text-[#94A3B8] disabled:bg-[#F8FAFC] disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
                >
                  {busyAction === 'pdf' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.75} />
                  ) : (
                    <FileDown className="w-3.5 h-3.5 text-[#2563EB] shrink-0" strokeWidth={1.75} />
                  )}
                  <span>{busyAction === 'pdf' ? 'Saving…' : 'PDF'}</span>
                </button>
              </div>
            </div>

            {/* Active Studio design strip (when customized in Design Studio) */}
            {isStudioDesignActive && (
              <div className="w-full rounded-md bg-[#EEF2FF]/70 border border-[#C7D2FE] px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#1E1B4B] truncate">
                    {designDoc.designName || 'Untitled QR Design'}
                  </p>
                  <p className="text-[10.5px] text-[#4338CA]">
                    {designDoc.objectCount} {designDoc.objectCount === 1 ? 'layer' : 'layers'} · Synced with exports
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onResetDesignDoc();
                    onNotify('Reset to plain QR code preview and export.', 'info');
                  }}
                  className="shrink-0 h-7 px-2 text-[11px] font-medium text-[#4338CA] bg-white hover:bg-[#EEF2FF] border border-[#C7D2FE] rounded transition-colors cursor-pointer whitespace-nowrap"
                >
                  Reset to QR
                </button>
              </div>
            )}

            {/* 3. Encoded Destination & Test Link (compact strip) */}
            {activeType === 'url' && validation.valid && !renderError && (
              <div className="w-full rounded-md bg-white border border-[#E2E8F0] px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <span className="block text-[10px] font-medium uppercase tracking-wide text-[#64748B] leading-tight">
                    Encoded destination
                  </span>
                  <p className="font-mono text-[11px] text-[#172033] break-all leading-snug">
                    {validation.payload}
                  </p>
                </div>
                <a
                  href={validation.payload}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 h-7 inline-flex items-center gap-1 px-2 rounded bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[11px] font-medium text-[#2563EB] transition-colors whitespace-nowrap"
                >
                  <span>Test link</span>
                  <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                </a>
              </div>
            )}

            {/* 4. Edit Design Button */}
            <button
              type="button"
              onClick={onOpenStudio}
              disabled={!validation.valid || Boolean(renderError)}
              className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs sm:text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer touch-manipulation"
            >
              <LayoutTemplate className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>
                {isStudioDesignActive ? 'Edit Design in Studio' : 'Edit Design (Freeform Canvas)'}
              </span>
            </button>

            {/* 5. Compact QR Customization Controls (Module Style open; others collapsed by default) */}
            <div className="w-full bg-white rounded-lg border border-[#E2E8F0] overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172033]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#4F46E5]" strokeWidth={1.75} />
                  <span>Customize QR Code</span>
                </div>

                <button
                  type="button"
                  onClick={handleResetCustomization}
                  className="h-6 inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[#64748B] hover:text-[#172033] hover:bg-white border border-transparent hover:border-[#E2E8F0] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                  <span>Reset</span>
                </button>
              </div>

              {(isLowContrast || isInvertedWarning) && (
                <div
                  role="status"
                  className="flex items-start gap-1.5 bg-amber-50 border-b border-amber-200 px-3 py-1.5 text-[11px] text-amber-900"
                >
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                    strokeWidth={1.75}
                  />
                  <span className="leading-snug">
                    {isLowContrast
                      ? `Low contrast (${contrastRatio.toFixed(1)}:1). Use a darker foreground or lighter background.`
                      : 'Inverted colors detected. Dark modules on light background scan best.'}
                  </span>
                </div>
              )}

              <div className="divide-y divide-[#E2E8F0]">
                {/* Module Style (expanded by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('moduleStyle')}
                    aria-expanded={openSections.moduleStyle}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Module Style</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      <span>
                        {MODULE_STYLE_OPTIONS.find((o) => o.value === customization.moduleStyle)?.label ||
                          customization.moduleStyle}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.moduleStyle ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.moduleStyle && (
                    <div className="px-3 pb-2.5 pt-0.5">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {MODULE_STYLE_OPTIONS.map((opt) => {
                          const active = customization.moduleStyle === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                onChangeCustomization({
                                  ...customization,
                                  moduleStyle: opt.value,
                                })
                              }
                              className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-left transition-colors cursor-pointer min-w-0 ${
                                active
                                  ? 'border-[#2563EB] bg-[#EFF6FF]/70 text-[#2563EB] ring-1 ring-[#2563EB]/20'
                                  : 'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#CBD5E1]'
                              }`}
                            >
                              <ModuleStyleIcon style={opt.value} className="w-3.5 h-3.5 shrink-0" />
                              <span className="text-[11px] font-semibold leading-tight truncate">
                                {opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Finder Eye Shape (collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('finderEye')}
                    aria-expanded={openSections.finderEye}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Finder Eye Shape</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      <span className="capitalize">{customization.finderStyle || 'auto'}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.finderEye ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.finderEye && (
                    <div className="px-3 pb-2.5 pt-0.5">
                      <div className="grid grid-cols-5 gap-1">
                        {FINDER_STYLE_OPTIONS.map((opt) => {
                          const active = (customization.finderStyle || 'auto') === opt.value;
                          const shortLabel =
                            opt.value === 'auto'
                              ? 'Auto'
                              : opt.value.charAt(0).toUpperCase() + opt.value.slice(1);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              title={opt.label}
                              onClick={() =>
                                onChangeCustomization({
                                  ...customization,
                                  finderStyle: opt.value,
                                })
                              }
                              className={`h-9 flex flex-col items-center justify-center gap-0.5 rounded-md border font-medium transition-colors cursor-pointer px-0.5 min-w-0 ${
                                active
                                  ? 'border-[#2563EB] bg-[#EFF6FF]/70 text-[#2563EB]'
                                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                              }`}
                            >
                              <FinderStyleIcon style={opt.value} className="w-3.5 h-3.5 shrink-0" />
                              <span className="text-[9px] sm:text-[10px] leading-none truncate max-w-full">
                                {shortLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Foreground Color (collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('fgColor')}
                    aria-expanded={openSections.fgColor}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Foreground Color</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                      <span
                        className="w-3 h-3 rounded-sm border border-[#CBD5E1] shrink-0"
                        style={{ backgroundColor: normalizeHex(customization.fgColor, '#172033') }}
                      />
                      <span>{customization.fgColor.toUpperCase()}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.fgColor ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.fgColor && (
                    <div className="px-3 pb-2.5 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            aria-label="Pick QR foreground color"
                            value={normalizeHex(customization.fgColor, '#172033')}
                            onChange={(e) => {
                              const hex = e.target.value.toUpperCase();
                              setFgHexDraft(hex);
                              onChangeCustomization({ ...customization, fgColor: hex });
                            }}
                            className="w-7 h-7 rounded border border-[#E2E8F0] bg-white p-0.5 cursor-pointer shrink-0"
                          />
                          <input
                            id="qr-fg-hex"
                            type="text"
                            aria-label="Foreground color hex"
                            maxLength={7}
                            value={fgHexDraft}
                            onChange={(e) => handleFgHexInput(e.target.value)}
                            onBlur={() => setFgHexDraft(customization.fgColor)}
                            className={`${compactInputClass} w-[88px] font-mono uppercase`}
                          />
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {FG_COLOR_PRESETS.map((preset) => (
                            <button
                              key={preset.hex}
                              type="button"
                              title={preset.name}
                              aria-label={`Set foreground to ${preset.name}`}
                              onClick={() => {
                                setFgHexDraft(preset.hex);
                                onChangeCustomization({ ...customization, fgColor: preset.hex });
                              }}
                              className={`w-5 h-5 rounded border transition-colors cursor-pointer ${
                                customization.fgColor.toUpperCase() === preset.hex
                                  ? 'ring-2 ring-[#2563EB] ring-offset-1 border-transparent'
                                  : 'border-[#CBD5E1] hover:border-[#64748B]'
                              }`}
                              style={{ backgroundColor: preset.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Background Color (collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('bgColor')}
                    aria-expanded={openSections.bgColor}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Background Color</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      {customization.transparentBg ? (
                        <span>Transparent</span>
                      ) : (
                        <>
                          <span
                            className="w-3 h-3 rounded-sm border border-[#CBD5E1] shrink-0"
                            style={{ backgroundColor: normalizeHex(customization.bgColor, '#FFFFFF') }}
                          />
                          <span className="font-mono">{customization.bgColor.toUpperCase()}</span>
                        </>
                      )}
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.bgColor ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.bgColor && (
                    <div className="px-3 pb-2.5 pt-0.5 space-y-2">
                      <div
                        className={`flex flex-wrap items-center gap-2 ${
                          customization.transparentBg ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            aria-label="Pick QR background color"
                            value={normalizeHex(customization.bgColor, '#FFFFFF')}
                            onChange={(e) => {
                              const hex = e.target.value.toUpperCase();
                              setBgHexDraft(hex);
                              onChangeCustomization({ ...customization, bgColor: hex });
                            }}
                            className="w-7 h-7 rounded border border-[#E2E8F0] bg-white p-0.5 cursor-pointer shrink-0"
                          />
                          <input
                            id="qr-bg-hex"
                            type="text"
                            aria-label="Background color hex"
                            maxLength={7}
                            value={bgHexDraft}
                            onChange={(e) => handleBgHexInput(e.target.value)}
                            onBlur={() => setBgHexDraft(customization.bgColor)}
                            className={`${compactInputClass} w-[88px] font-mono uppercase`}
                          />
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {BG_COLOR_PRESETS.map((preset) => (
                            <button
                              key={preset.hex}
                              type="button"
                              title={preset.name}
                              aria-label={`Set background to ${preset.name}`}
                              onClick={() => {
                                setBgHexDraft(preset.hex);
                                onChangeCustomization({ ...customization, bgColor: preset.hex });
                              }}
                              className={`w-5 h-5 rounded border transition-colors cursor-pointer ${
                                customization.bgColor.toUpperCase() === preset.hex
                                  ? 'ring-2 ring-[#2563EB] ring-offset-1 border-transparent'
                                  : 'border-[#CBD5E1] hover:border-[#64748B]'
                              }`}
                              style={{ backgroundColor: preset.hex }}
                            />
                          ))}
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#172033] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(customization.transparentBg)}
                          onChange={(e) =>
                            onChangeCustomization({
                              ...customization,
                              transparentBg: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                        />
                        <span>Transparent background</span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Gradient (collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('gradient')}
                    aria-expanded={openSections.gradient}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Gradient</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      {customization.useGradient ? (
                        <>
                          <span
                            className="w-4 h-3 rounded-sm border border-[#CBD5E1] shrink-0"
                            style={{
                              background: `linear-gradient(90deg, ${normalizeHex(
                                customization.fgColor,
                                '#172033'
                              )}, ${normalizeHex(customization.gradientColor2 || '#2563EB', '#2563EB')})`,
                            }}
                          />
                          <span>On</span>
                        </>
                      ) : (
                        <span>Off</span>
                      )}
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.gradient ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.gradient && (
                    <div className="px-3 pb-2.5 pt-0.5 space-y-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#172033] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(customization.useGradient)}
                          onChange={(e) =>
                            onChangeCustomization({
                              ...customization,
                              useGradient: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                        />
                        <span>Enable foreground gradient</span>
                      </label>

                      {customization.useGradient && (
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              aria-label="Pick gradient second color"
                              value={normalizeHex(customization.gradientColor2 || '#2563EB', '#2563EB')}
                              onChange={(e) => {
                                const hex = e.target.value.toUpperCase();
                                setGradHexDraft(hex);
                                onChangeCustomization({ ...customization, gradientColor2: hex });
                              }}
                              className="w-7 h-7 rounded border border-[#E2E8F0] bg-white p-0.5 cursor-pointer shrink-0"
                            />
                            <input
                              type="text"
                              aria-label="Gradient second hex color"
                              maxLength={7}
                              value={gradHexDraft}
                              onChange={(e) => handleGradHexInput(e.target.value)}
                              onBlur={() => setGradHexDraft(customization.gradientColor2 || '#2563EB')}
                              className={`${compactInputClass} w-[88px] font-mono uppercase`}
                            />
                          </div>
                          <select
                            aria-label="Gradient direction"
                            value={customization.gradientDirection || 'diagonal'}
                            onChange={(e) =>
                              onChangeCustomization({
                                ...customization,
                                gradientDirection: e.target.value as QrGradientDirection,
                              })
                            }
                            className={`${compactInputClass} flex-1 min-w-[130px]`}
                          >
                            <option value="diagonal">Diagonal gradient</option>
                            <option value="horizontal">Horizontal gradient</option>
                            <option value="vertical">Vertical gradient</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Center Logo (collapsed by default, embedded cleanly with zero double card) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('centerLogo')}
                    aria-expanded={openSections.centerLogo}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Center Logo</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B] truncate max-w-[55%]">
                      <span className="truncate">
                        {customization.logoDataUrl
                          ? customization.logoLabel || 'Custom logo'
                          : 'None'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] shrink-0 transition-transform ${
                          openSections.centerLogo ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.centerLogo && (
                    <div className="px-3 pb-2.5 pt-1">
                      <SmartLogoPicker
                        payload={
                          validation.payload ||
                          (activeType === 'url' ? forms.url.url : forms.text.text || '')
                        }
                        qrType={activeType}
                        customization={customization}
                        onChangeCustomization={onChangeCustomization}
                        onNotify={onNotify}
                        compact
                        embedded
                      />
                    </div>
                  )}
                </div>

                {/* Size and Margin (collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('sizeMargin')}
                    aria-expanded={openSections.sizeMargin}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Size and Margin</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#64748B]">
                      <span>
                        {customization.size}px · M{customization.margin}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.sizeMargin ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.sizeMargin && (
                    <div className="px-3 pb-2.5 pt-0.5 space-y-2">
                      <div>
                        <label
                          htmlFor="qr-size-select"
                          className="block text-[11px] font-medium text-[#64748B] mb-1"
                        >
                          Resolution (PNG)
                        </label>
                        <select
                          id="qr-size-select"
                          value={customization.size}
                          onChange={(e) =>
                            onChangeCustomization({
                              ...customization,
                              size: Number(e.target.value),
                            })
                          }
                          className={compactInputClass}
                        >
                          {SIZE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label} ({opt.note})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="qr-margin-range"
                            className="text-[11px] font-medium text-[#64748B]"
                          >
                            Quiet zone margin
                          </label>
                          <span className="text-[11px] font-mono tabular-nums text-[#172033]">
                            {customization.margin} modules
                          </span>
                        </div>
                        <input
                          id="qr-margin-range"
                          type="range"
                          min={1}
                          max={6}
                          step={1}
                          value={customization.margin}
                          onChange={(e) =>
                            onChangeCustomization({
                              ...customization,
                              margin: Number(e.target.value),
                            })
                          }
                          className="qr-range w-full"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Error Correction (collapsed by default) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('ecc')}
                    aria-expanded={openSections.ecc}
                    className="w-full min-h-[34px] px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#172033]">Error Correction</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                      <span>ECC {customization.errorCorrectionLevel}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                          openSections.ecc ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </span>
                  </button>
                  {openSections.ecc && (
                    <div className="px-3 pb-2.5 pt-0.5">
                      <label htmlFor="qr-ecc-select" className="sr-only">
                        Error correction level
                      </label>
                      <select
                        id="qr-ecc-select"
                        value={customization.errorCorrectionLevel}
                        onChange={(e) =>
                          onChangeCustomization({
                            ...customization,
                            errorCorrectionLevel: e.target.value as ErrorCorrectionLevel,
                          })
                        }
                        className={compactInputClass}
                      >
                        {ECC_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label} — {opt.recovery}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 6. Remaining Advanced Settings (compact inline utility group — no bloated separate card) */}
            <div className="pt-1 space-y-2">
              {!isStudioDesignActive ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#64748B]">PNG resolution</span>
                  <div className="grid grid-cols-4 gap-1 flex-1 max-w-[260px]">
                    {SIZE_OPTIONS.map((opt) => {
                      const active = customization.size === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            onChangeCustomization({
                              ...customization,
                              size: opt.value,
                            })
                          }
                          aria-pressed={active}
                          title={`${opt.label} — ${opt.note}`}
                          className={`h-7 text-[11px] font-medium tabular-nums rounded border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#172033] text-white border-[#172033]'
                              : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#172033]'
                          }`}
                        >
                          {opt.value}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[#475569] flex items-center justify-between gap-2">
                  <span className="font-medium">Complete canvas export</span>
                  <span className="font-mono tabular-nums text-[#64748B]">
                    {studioDimensionsLabel}
                  </span>
                </p>
              )}

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <label htmlFor="qr-pdf-size" className="text-[#64748B] font-medium whitespace-nowrap">
                  PDF page size
                </label>
                {isStudioDesignActive ? (
                  <select
                    id="qr-pdf-size"
                    value={designDoc.printSettings.pdfPageSize}
                    onChange={(e) =>
                      onChangeDesignDoc({
                        ...designDoc,
                        printSettings: {
                          ...designDoc.printSettings,
                          pdfPageSize: e.target.value as SharedPdfPageSize,
                        },
                        updatedAt: Date.now(),
                      })
                    }
                    className="h-7 px-2 text-[11px] font-medium text-[#172033] bg-white border border-[#E2E8F0] rounded focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] max-w-[65%]"
                  >
                    <option value="canvas">Exact Canvas ({studioDimensionsLabel})</option>
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="a5">A5 (148 × 210 mm)</option>
                    <option value="a3">A3 (297 × 420 mm)</option>
                    <option value="letter">US Letter (8.5 × 11 in)</option>
                  </select>
                ) : (
                  <select
                    id="qr-pdf-size"
                    value={pdfPageSize}
                    onChange={(e) => setPdfPageSize(e.target.value as QuickPdfPageSize)}
                    className="h-7 px-2 text-[11px] font-medium text-[#172033] bg-white border border-[#E2E8F0] rounded focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] max-w-[65%]"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="a5">A5 (148 × 210 mm)</option>
                    <option value="letter">US Letter (8.5 × 11 in)</option>
                    <option value="square">Square Card (120 × 120 mm)</option>
                  </select>
                )}
              </div>
              {isStudioDesignActive && studioPdfLayout && (
                <p className="text-[10.5px] text-[#64748B] font-mono tabular-nums text-right">
                  {studioPdfLayout.label} · {studioPdfLayout.effectiveDpi} DPI
                </p>
              )}

              <div className="w-full grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={handleManualSave}
                  disabled={!validation.valid || Boolean(renderError)}
                  className="h-8 inline-flex items-center justify-center gap-1 px-2 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#2563EB] shrink-0" strokeWidth={1.75} />
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={!validation.valid || Boolean(renderError) || busyAction !== null}
                  className="h-8 inline-flex items-center justify-center gap-1 px-2 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" strokeWidth={1.75} />
                  <span>Copy PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPayload}
                  disabled={!validation.valid || Boolean(renderError)}
                  className="h-8 inline-flex items-center justify-center gap-1 px-2 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedPayload ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={1.75} />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#64748B] shrink-0" strokeWidth={1.75} />
                  )}
                  <span>{copiedPayload ? 'Copied' : 'Copy data'}</span>
                </button>
              </div>

              {lastExport && (
                <button
                  type="button"
                  onClick={() => setFallbackModalItem(lastExport)}
                  className="w-full h-8 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium text-[#1E40AF] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-md transition-colors cursor-pointer touch-manipulation"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">
                    Share / Save {lastExport.kind.toUpperCase()} ({lastExport.sizeLabel})
                  </span>
                </button>
              )}

              <p className="text-[11px] text-[#64748B] text-center leading-snug">
                Contrast {contrastRatio.toFixed(1)}:1 · Created directly in your browser.
              </p>
            </div>
          </div>
        </div>
      )}

      <ExportFallbackModal
        item={fallbackModalItem}
        onClose={() => setFallbackModalItem(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
