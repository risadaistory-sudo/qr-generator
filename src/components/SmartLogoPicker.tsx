import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  Circle,
  Grid2x2,
  ImagePlus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  buildLogoSvgDataUrl,
  findLogoById,
  LOGO_CATEGORIES,
  LOGO_LIBRARY,
  LogoCategoryId,
  LogoLibraryEntry,
  resolveToneHex,
  sanitizeSvgContent,
} from '../data/logoLibrary';
import { getLogoScanWarnings, getSmartLogoSuggestions } from '../lib/logoSuggestions';
import {
  ErrorCorrectionLevel,
  QrCustomization,
  QrLogoShape,
  QrLogoTone,
  QrType,
} from '../types/qr';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

interface SmartLogoPickerProps {
  payload: string;
  qrType: QrType;
  customization: QrCustomization;
  onChangeCustomization: (next: QrCustomization) => void;
  onNotify?: (message: string, variant?: 'success' | 'error' | 'info') => void;
  /** Compact layout for the narrow sidebar inside the Freeform Design Editor */
  compact?: boolean;
  /** Strip outer card border/padding and duplicate heading when placed inside an accordion */
  embedded?: boolean;
}

type LogoTab = 'suggested' | 'library' | 'upload';

function LogoGlyph({
  entry,
  color = '#111827',
  className = 'w-5 h-5',
}: {
  entry: LogoLibraryEntry;
  color?: string;
  className?: string;
}) {
  if (entry.kind === 'brand' && entry.path) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        fill={color}
        aria-hidden="true"
      >
        <path d={entry.path} />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: entry.strokeMarkup || '' }}
    />
  );
}

export function SmartLogoPicker({
  payload,
  qrType,
  customization,
  onChangeCustomization,
  onNotify,
  compact = false,
  embedded = false,
}: SmartLogoPickerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<LogoTab>('suggested');
  const [selectedCategory, setSelectedCategory] = useState<LogoCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const suggestions = useMemo(
    () => getSmartLogoSuggestions(payload, qrType, compact ? 6 : 7),
    [payload, qrType, compact]
  );

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LOGO_LIBRARY.filter((entry) => {
      const catMatch =
        selectedCategory === 'all' ||
        entry.category === selectedCategory ||
        Boolean(entry.extraCategories?.includes(selectedCategory));
      if (!catMatch) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [selectedCategory, searchQuery]);

  const activeLibraryEntry = useMemo(
    () => (customization.logoSource === 'library' ? findLogoById(customization.logoId) : undefined),
    [customization.logoSource, customization.logoId]
  );

  const currentLogoSize = customization.logoSizeRatio ?? 0.2;
  const currentShape: QrLogoShape = customization.logoShape || 'rounded';
  const currentTone: QrLogoTone = customization.logoTone || 'original';
  const currentOffsetX = customization.logoOffsetX ?? 0;
  const currentOffsetY = customization.logoOffsetY ?? 0;
  const effectiveBadgeBg =
    customization.logoBgColor || (customization.transparentBg ? '#FFFFFF' : customization.bgColor || '#FFFFFF');

  // Keep built-in library logo tinted when QR foreground color changes in 'match-fg' mode
  useEffect(() => {
    if (
      customization.logoSource === 'library' &&
      customization.logoTone === 'match-fg' &&
      customization.logoId
    ) {
      const entry = findLogoById(customization.logoId);
      if (!entry) return;
      const expected = buildLogoSvgDataUrl(entry, customization.fgColor || '#172033');
      if (expected !== customization.logoDataUrl) {
        onChangeCustomization({
          ...customization,
          logoDataUrl: expected,
        });
      }
    }
  }, [
    customization.fgColor,
    customization.logoSource,
    customization.logoTone,
    customization.logoId,
    customization.logoDataUrl,
    customization,
    onChangeCustomization,
  ]);

  const scanWarnings = useMemo(
    () =>
      getLogoScanWarnings({
        hasLogo: Boolean(customization.logoDataUrl),
        logoSizeRatio: currentLogoSize,
        errorCorrectionLevel: customization.errorCorrectionLevel,
        logoOffsetX: currentOffsetX,
        logoOffsetY: currentOffsetY,
        logoTone: currentTone,
        logoBgHex: effectiveBadgeBg,
      }),
    [
      customization.logoDataUrl,
      currentLogoSize,
      customization.errorCorrectionLevel,
      currentOffsetX,
      currentOffsetY,
      currentTone,
      effectiveBadgeBg,
    ]
  );

  const handleSelectLibraryLogo = (entry: LogoLibraryEntry) => {
    setUploadError(null);
    const tone: QrLogoTone =
      customization.logoSource === 'library' && customization.logoTone
        ? customization.logoTone
        : 'black';
    const color = resolveToneHex(tone, customization.fgColor);
    const dataUrl = buildLogoSvgDataUrl(entry, color);
    const nextEcc: ErrorCorrectionLevel =
      customization.errorCorrectionLevel !== 'H' ? 'H' : customization.errorCorrectionLevel;
    const nextBg =
      tone === 'white' && !customization.logoBgColor ? '#172033' : customization.logoBgColor ?? null;

    onChangeCustomization({
      ...customization,
      logoDataUrl: dataUrl,
      logoId: entry.id,
      logoLabel: entry.name,
      logoSource: 'library',
      logoTone: tone,
      logoBgColor: nextBg,
      logoShape: customization.logoShape || 'rounded',
      logoSizeRatio: customization.logoSizeRatio ?? 0.2,
      logoOffsetX: customization.logoOffsetX ?? 0,
      logoOffsetY: customization.logoOffsetY ?? 0,
      errorCorrectionLevel: nextEcc,
    });

    if (onNotify) {
      onNotify(
        customization.errorCorrectionLevel !== 'H'
          ? `${entry.name} logo added. Error correction raised to High (H) for reliable scanning.`
          : `${entry.name} logo added.`,
        'success'
      );
    }
  };

  const handleRemoveLogo = () => {
    setUploadError(null);
    onChangeCustomization({
      ...customization,
      logoDataUrl: null,
      logoId: null,
      logoLabel: null,
      logoSource: null,
      logoOffsetX: 0,
      logoOffsetY: 0,
      logoBgColor: null,
      logoTone: 'original',
    });
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowedExt = ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext);
    if (!ALLOWED_LOGO_TYPES.has(file.type) && !allowedExt) {
      setUploadError('Please choose a PNG, JPG, JPEG, WebP, or SVG image file.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setUploadError('Logo image must be 2 MB or smaller.');
      e.target.value = '';
      return;
    }

    const applyUploaded = (dataUrl: string) => {
      const nextEcc: ErrorCorrectionLevel =
        customization.errorCorrectionLevel !== 'H' ? 'H' : customization.errorCorrectionLevel;
      onChangeCustomization({
        ...customization,
        logoDataUrl: dataUrl,
        logoId: null,
        logoLabel: file.name,
        logoSource: 'upload',
        logoTone: 'original',
        logoBgColor: null,
        logoShape: customization.logoShape || 'rounded',
        logoSizeRatio: customization.logoSizeRatio ?? 0.2,
        logoOffsetX: 0,
        logoOffsetY: 0,
        errorCorrectionLevel: nextEcc,
      });
      if (onNotify) {
        onNotify(
          customization.errorCorrectionLevel !== 'H'
            ? 'Custom logo added. Error correction raised to High (H) for reliable scanning.'
            : 'Custom logo added.',
          'success'
        );
      }
    };

    const isSvg = file.type === 'image/svg+xml' || ext === 'svg';
    const reader = new FileReader();
    if (isSvg) {
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          setUploadError('Could not read SVG file.');
          return;
        }
        const safeSvg = sanitizeSvgContent(reader.result);
        if (!/<svg[\s>]/i.test(safeSvg)) {
          setUploadError('This file does not appear to be a valid SVG image.');
          return;
        }
        applyUploaded(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`);
      };
      reader.onerror = () => setUploadError('Could not read this SVG file.');
      reader.readAsText(file);
    } else {
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          applyUploaded(reader.result);
        } else {
          setUploadError('Could not read this image file.');
        }
      };
      reader.onerror = () => setUploadError('Could not read this image file.');
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleToneChange = (nextTone: QrLogoTone) => {
    if (customization.logoSource === 'library' && activeLibraryEntry) {
      const color = resolveToneHex(nextTone, customization.fgColor);
      const nextUrl = buildLogoSvgDataUrl(activeLibraryEntry, color);
      let nextBg = customization.logoBgColor;
      if (nextTone === 'white' && (!nextBg || nextBg.toUpperCase() === '#FFFFFF')) {
        nextBg = '#172033';
      } else if (nextTone === 'black' && nextBg && nextBg.toUpperCase() === '#172033') {
        nextBg = '#FFFFFF';
      } else if (nextTone === 'match-fg' && nextBg && nextBg.toUpperCase() === customization.fgColor.toUpperCase()) {
        nextBg = '#FFFFFF';
      }
      onChangeCustomization({
        ...customization,
        logoTone: nextTone,
        logoDataUrl: nextUrl,
        logoBgColor: nextBg ?? null,
      });
    } else {
      let nextBg = customization.logoBgColor;
      if (nextTone === 'white' && (!nextBg || nextBg.toUpperCase() === '#FFFFFF')) {
        nextBg = '#172033';
      } else if (nextTone === 'black' && nextBg && nextBg.toUpperCase() === '#172033') {
        nextBg = '#FFFFFF';
      }
      onChangeCustomization({
        ...customization,
        logoTone: nextTone,
        logoBgColor: nextBg ?? null,
      });
    }
  };

  const handleNudge = (dx: number, dy: number) => {
    const nextX = Math.max(-0.08, Math.min(0.08, Number((currentOffsetX + dx).toFixed(3))));
    const nextY = Math.max(-0.08, Math.min(0.08, Number((currentOffsetY + dy).toFixed(3))));
    onChangeCustomization({
      ...customization,
      logoOffsetX: nextX,
      logoOffsetY: nextY,
    });
  };

  const previewRadiusClass =
    currentShape === 'circle'
      ? 'rounded-full'
      : currentShape === 'square'
      ? 'rounded-[3px]'
      : 'rounded-lg';

  const uploadedPreviewFilter =
    customization.logoSource === 'upload'
      ? currentTone === 'black'
        ? 'grayscale(1) contrast(1.6) brightness(0.7)'
        : currentTone === 'white'
        ? 'grayscale(1) invert(1) contrast(1.3)'
        : undefined
      : undefined;

  return (
    <div
      className={
        embedded
          ? 'space-y-2.5'
          : 'p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-3'
      }
    >
      {/* Hidden Gallery / File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
        onChange={handleUploadFile}
        className="sr-only"
      />

      {/* Header (omitted when embedded inside a labeled accordion section) */}
      {!embedded ? (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#172033]">
                Center logo
              </span>
              <span className="text-[11px] text-[#64748B]">(optional)</span>
            </div>
            {!compact && (
              <p className="text-[11.5px] text-[#64748B] mt-0.5">
                Smart suggestions, monochrome logo library, or upload from your device.
              </p>
            )}
          </div>
          {customization.logoDataUrl && (
            <button
              type="button"
              onClick={handleRemoveLogo}
              className="h-7 inline-flex items-center gap-1 px-2 text-[11px] font-medium text-rose-600 bg-white hover:bg-rose-50 border border-[#E2E8F0] hover:border-rose-200 rounded-md transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" strokeWidth={1.75} />
              <span>Remove</span>
            </button>
          )}
        </div>
      ) : (
        customization.logoDataUrl && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#64748B] truncate">
              Active: <strong className="font-medium text-[#172033]">{customization.logoLabel || 'Custom logo'}</strong>
            </span>
            <button
              type="button"
              onClick={handleRemoveLogo}
              className="h-6 inline-flex items-center gap-1 px-2 text-[11px] font-medium text-rose-600 bg-white hover:bg-rose-50 border border-[#E2E8F0] hover:border-rose-200 rounded transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" strokeWidth={1.75} />
              <span>Remove</span>
            </button>
          </div>
        )
      )}

      {/* 3-Mode Tab Bar */}
      <div
        role="tablist"
        aria-label="Center logo source"
        className="grid grid-cols-3 gap-1 p-1 rounded-md bg-white border border-[#E2E8F0]"
      >
        {(
          [
            { id: 'suggested', label: 'Suggested', icon: Sparkles },
            { id: 'library', label: 'Library', icon: Grid2x2 },
            { id: 'upload', label: 'Upload', icon: ImagePlus },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`h-7.5 inline-flex items-center justify-center gap-1 px-1.5 text-[11.5px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SMART AUTOMATIC SUGGESTIONS */}
      {activeTab === 'suggested' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="truncate">
              {suggestions[0]?.reason ? `Based on your content · ${suggestions[0].reason}` : 'Recommended symbols'}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className="text-[#2563EB] hover:underline font-medium shrink-0 cursor-pointer"
            >
              Browse all ({LOGO_LIBRARY.length})
            </button>
          </div>

          <div
            className={`grid gap-1.5 ${compact ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-4 md:grid-cols-8'}`}
          >
            {/* Explicit "None" choice — never force a logo */}
            <button
              type="button"
              onClick={handleRemoveLogo}
              title="No logo"
              aria-pressed={!customization.logoDataUrl}
              className={`flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border text-[10.5px] transition-colors cursor-pointer ${
                !customization.logoDataUrl
                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] font-medium'
                  : 'bg-white border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1] hover:text-[#172033]'
              }`}
            >
              <Ban className="w-4 h-4" strokeWidth={1.75} />
              <span className="truncate max-w-full leading-tight">None</span>
            </button>

            {suggestions.map(({ entry }) => {
              const selected =
                customization.logoSource === 'library' && customization.logoId === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleSelectLibraryLogo(entry)}
                  title={`${entry.name} (${entry.licenseNote})`}
                  aria-pressed={selected}
                  className={`flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border text-[10.5px] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] font-medium ring-1 ring-[#2563EB]/25'
                      : 'bg-white border-[#E2E8F0] text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <LogoGlyph entry={entry} color="#111827" className="w-4 h-4" />
                  <span className="truncate max-w-full leading-tight">{entry.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: BUILT-IN MONOCHROME LOGO LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-2.5">
          {/* Search input */}
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search logos (YouTube, WhatsApp, shop, pay...)"
              className="w-full h-8 pl-8 pr-7 text-xs text-[#172033] bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172033] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* 9-Category Filter Strip */}
          <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-thin">
            {LOGO_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#172033] text-white border-[#172033]'
                      : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#172033]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Monochrome Logo Grid */}
          <div
            className={`grid gap-1.5 max-h-52 overflow-y-auto pr-0.5 ${
              compact ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-6 md:grid-cols-7'
            }`}
          >
            {filteredLibrary.length === 0 ? (
              <div className="col-span-full py-6 text-center text-xs text-[#64748B]">
                No matching logos found. Try another keyword or upload your own logo.
              </div>
            ) : (
              filteredLibrary.map((entry) => {
                const selected =
                  customization.logoSource === 'library' && customization.logoId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectLibraryLogo(entry)}
                    title={`${entry.name} · ${entry.licenseNote}`}
                    aria-pressed={selected}
                    className={`flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border text-[10px] transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] font-medium ring-1 ring-[#2563EB]/25'
                        : 'bg-white border-[#E2E8F0] text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <LogoGlyph entry={entry} color="#111827" className="w-4 h-4 shrink-0" />
                    <span className="truncate max-w-full leading-tight">
                      {entry.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <p className="text-[10.5px] text-[#64748B]">
            Monochrome brand marks provided by Simple Icons (CC0); general symbols built locally.
          </p>
        </div>
      )}

      {/* TAB 3: UPLOAD FROM GALLERY / COMPUTER */}
      {activeTab === 'upload' && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-5 px-4 flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#2563EB] bg-white hover:bg-[#EFF6FF]/40 transition-colors cursor-pointer"
          >
            <ImagePlus className="w-5 h-5 text-[#2563EB]" strokeWidth={1.75} />
            <span className="text-xs font-medium text-[#172033]">
              {customization.logoSource === 'upload'
                ? 'Choose a different image from gallery'
                : 'Upload logo from gallery or computer'}
            </span>
            <span className="text-[11px] text-[#64748B]">
              PNG, JPG, JPEG, WebP, or SVG · Max 2 MB · Processed locally
            </span>
          </button>
          {uploadError && (
            <p className="text-xs text-rose-600" role="alert">
              {uploadError}
            </p>
          )}
        </div>
      )}

      {/* SELECTED LOGO EDITING CONTROLS */}
      {customization.logoDataUrl && (
        <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
          {/* Active preview row */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 flex items-center justify-center border border-[#CBD5E1] shrink-0 overflow-hidden p-1.5 ${previewRadiusClass}`}
                style={{ backgroundColor: effectiveBadgeBg }}
              >
                <img
                  src={customization.logoDataUrl}
                  alt={customization.logoLabel || 'Center logo preview'}
                  className="w-full h-full object-contain"
                  style={uploadedPreviewFilter ? { filter: uploadedPreviewFilter } : undefined}
                />
              </div>
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-[#172033] truncate">
                  {customization.logoLabel || 'Center logo'}
                </span>
                <span className="block text-[10.5px] text-[#64748B]">
                  {customization.logoSource === 'library' ? 'Built-in monochrome logo' : 'Uploaded image'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 px-2 text-[11px] font-medium text-[#172033] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-md cursor-pointer shrink-0"
            >
              Replace
            </button>
          </div>

          {/* Size slider + presets */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#64748B]">Logo size</span>
              <span
                className={`font-medium tabular-nums ${
                  currentLogoSize > 0.24 ? 'text-amber-700' : 'text-[#172033]'
                }`}
              >
                {Math.round(currentLogoSize * 100)}%
                {currentLogoSize <= 0.24 ? ' · Safe' : ' · Large'}
              </span>
            </div>
            <input
              type="range"
              min={12}
              max={28}
              step={1}
              value={Math.round(currentLogoSize * 100)}
              onChange={(e) =>
                onChangeCustomization({
                  ...customization,
                  logoSizeRatio: Number(e.target.value) / 100,
                })
              }
              className="qr-range w-full"
              aria-label="Center logo size percentage"
            />
            <div className="flex items-center gap-1">
              {[
                { label: 'Small', ratio: 0.16 },
                { label: 'Medium', ratio: 0.2 },
                { label: 'Large', ratio: 0.24 },
              ].map((preset) => {
                const active = Math.abs(currentLogoSize - preset.ratio) < 0.008;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onChangeCustomization({
                        ...customization,
                        logoSizeRatio: preset.ratio,
                      })
                    }
                    className={`flex-1 py-1 text-[10.5px] font-medium rounded border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#172033]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Shape & Appearance */}
          <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
            {/* Shape */}
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-[#64748B]">Background shape</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'rounded', label: 'Rounded', icon: Square, rounded: true },
                    { id: 'circle', label: 'Circle', icon: Circle, rounded: false },
                    { id: 'square', label: 'Square', icon: Square, rounded: false },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = currentShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChangeCustomization({ ...customization, logoShape: opt.id })
                      }
                      aria-pressed={active}
                      className={`h-7.5 inline-flex items-center justify-center gap-1 px-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#2563EB]'
                          : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#172033]'
                      }`}
                    >
                      <Icon
                        className={`w-3 h-3 shrink-0 ${opt.rounded ? 'rounded-[3px]' : ''}`}
                        strokeWidth={1.75}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Black & White Appearance */}
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-[#64748B]">Logo appearance</span>
              <div className="grid grid-cols-3 gap-1">
                {(customization.logoSource === 'library'
                  ? ([
                      { id: 'black', label: 'Black' },
                      { id: 'white', label: 'White' },
                      { id: 'match-fg', label: 'Match QR' },
                    ] as const)
                  : ([
                      { id: 'original', label: 'Original' },
                      { id: 'black', label: 'B&W' },
                      { id: 'white', label: 'Inverted' },
                    ] as const)
                ).map((opt) => {
                  const active =
                    currentTone === opt.id ||
                    (customization.logoSource === 'library' &&
                      currentTone === 'original' &&
                      opt.id === 'black');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToneChange(opt.id)}
                      aria-pressed={active}
                      className={`h-7.5 px-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#172033] text-white border-[#172033]'
                          : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#172033]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Badge Color & Position Controls */}
          <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
            {/* Badge background color */}
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-[#64748B]">Badge background</span>
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'White', color: '#FFFFFF' },
                  { label: 'Dark', color: '#172033' },
                  { label: 'QR color', color: customization.fgColor },
                ].map((sw) => {
                  const active =
                    (customization.logoBgColor || customization.bgColor || '#FFFFFF').toUpperCase() ===
                    sw.color.toUpperCase();
                  return (
                    <button
                      key={sw.label}
                      type="button"
                      onClick={() =>
                        onChangeCustomization({
                          ...customization,
                          logoBgColor: sw.color,
                        })
                      }
                      title={sw.label}
                      className={`h-7 px-2 inline-flex items-center gap-1 text-[10.5px] font-medium rounded border cursor-pointer ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: sw.color }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
                <input
                  type="color"
                  value={effectiveBadgeBg}
                  onChange={(e) =>
                    onChangeCustomization({ ...customization, logoBgColor: e.target.value })
                  }
                  aria-label="Custom logo badge background color"
                  className="w-7 h-7 p-0.5 rounded border border-[#E2E8F0] bg-white cursor-pointer shrink-0"
                />
              </div>
            </div>

            {/* Fine-tune Position */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#64748B]">Position</span>
                <span className="text-[10.5px] text-[#64748B] tabular-nums">
                  {currentOffsetX === 0 && currentOffsetY === 0
                    ? 'Centered'
                    : `X ${Math.round(currentOffsetX * 100)}% · Y ${Math.round(currentOffsetY * 100)}%`}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleNudge(-0.015, 0)}
                  aria-label="Move logo left"
                  className="h-7 w-7 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#334155] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => handleNudge(0.015, 0)}
                  aria-label="Move logo right"
                  className="h-7 w-7 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#334155] cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => handleNudge(0, -0.015)}
                  aria-label="Move logo up"
                  className="h-7 w-7 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#334155] cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => handleNudge(0, 0.015)}
                  aria-label="Move logo down"
                  className="h-7 w-7 inline-flex items-center justify-center rounded border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#334155] cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCustomization({
                      ...customization,
                      logoOffsetX: 0,
                      logoOffsetY: 0,
                    })
                  }
                  disabled={currentOffsetX === 0 && currentOffsetY === 0}
                  className="h-7 px-2 inline-flex items-center gap-1 text-[10.5px] font-medium rounded border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#334155] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                  <span>Center</span>
                </button>
              </div>
            </div>
          </div>

          {/* Scan Reliability Warnings */}
          {scanWarnings.length > 0 && (
            <div className="space-y-1.5">
              {scanWarnings.map((warning, idx) => (
                <div
                  key={idx}
                  role="status"
                  className="flex items-start justify-between gap-2 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11.5px] text-amber-900"
                >
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                      strokeWidth={1.75}
                    />
                    <span>{warning}</span>
                  </div>
                  {customization.errorCorrectionLevel !== 'H' && idx === 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCustomization({
                          ...customization,
                          errorCorrectionLevel: 'H',
                        })
                      }
                      className="px-2 py-0.5 text-[10.5px] font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded shrink-0 cursor-pointer"
                    >
                      Set High
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
