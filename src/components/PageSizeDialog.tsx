import { useEffect, useState } from 'react';
import {
  Check,
  FileText,
  Lock,
  Maximize2,
  Move,
  RotateCw,
  Scaling,
  Unlock,
  X,
} from 'lucide-react';
import {
  CANVAS_PRESETS,
  CanvasPreset,
  CanvasPresetId,
  convertUnitToMm,
  convertUnitToPx,
  convertMmToUnit,
  convertPxToUnit,
  DIGITAL_PRESETS,
  DimensionUnit,
  PageResizeMode,
  PAPER_PRESETS,
} from '../types/editor';

export interface PageSizeSelection {
  presetId: CanvasPresetId;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
  unit: DimensionUnit;
  resizeMode: PageResizeMode;
}

interface PageSizeDialogProps {
  open: boolean;
  isInitialSetup?: boolean;
  currentPresetId: CanvasPresetId;
  currentWidthPx: number;
  currentHeightPx: number;
  currentWidthMm: number;
  currentHeightMm: number;
  currentUnit: DimensionUnit;
  hasExistingObjects: boolean;
  onApply: (selection: PageSizeSelection) => void;
  onClose: () => void;
}

function AspectThumbnail({ width, height, active }: { width: number; height: number; active: boolean }) {
  const maxDim = 28;
  const ratio = width / Math.max(1, height);
  const w = ratio >= 1 ? maxDim : Math.max(11, Math.round(maxDim * ratio));
  const h = ratio >= 1 ? Math.max(11, Math.round(maxDim / ratio)) : maxDim;
  return (
    <div className="w-8 h-8 flex items-center justify-center shrink-0">
      <div
        className={`rounded-[2px] border-[1.5px] transition-colors ${
          active ? 'border-[#2563EB] bg-[#DBEAFE]' : 'border-[#94A3B8] bg-[#F8FAFC]'
        }`}
        style={{ width: w, height: h }}
      />
    </div>
  );
}

export function PageSizeDialog({
  open,
  isInitialSetup = false,
  currentPresetId,
  currentWidthPx,
  currentHeightPx,
  currentWidthMm,
  currentHeightMm,
  currentUnit,
  hasExistingObjects,
  onApply,
  onClose,
}: PageSizeDialogProps) {
  const [selectedId, setSelectedId] = useState<CanvasPresetId>(currentPresetId);
  const [tab, setTab] = useState<'paper' | 'digital' | 'custom'>(() => {
    if (currentPresetId === 'custom') return 'custom';
    const match = CANVAS_PRESETS.find((p) => p.id === currentPresetId);
    return match?.category === 'digital' ? 'digital' : 'paper';
  });
  const [unit, setUnit] = useState<DimensionUnit>(currentUnit);
  const [customW, setCustomW] = useState<string>(() =>
    String(currentUnit === 'px' ? Math.round(currentWidthPx) : convertMmToUnit(currentWidthMm, currentUnit))
  );
  const [customH, setCustomH] = useState<string>(() =>
    String(currentUnit === 'px' ? Math.round(currentHeightPx) : convertMmToUnit(currentHeightMm, currentUnit))
  );
  const [lockRatio, setLockRatio] = useState<boolean>(true);
  const [resizeMode, setResizeMode] = useState<PageResizeMode>('fit');

  useEffect(() => {
    if (!open) return;
    setSelectedId(currentPresetId);
    setUnit(currentUnit);
    if (currentPresetId === 'custom') {
      setTab('custom');
    } else {
      const match = CANVAS_PRESETS.find((p) => p.id === currentPresetId);
      setTab(match?.category === 'digital' ? 'digital' : 'paper');
    }
    setCustomW(
      String(currentUnit === 'px' ? Math.round(currentWidthPx) : convertMmToUnit(currentWidthMm, currentUnit))
    );
    setCustomH(
      String(currentUnit === 'px' ? Math.round(currentHeightPx) : convertMmToUnit(currentHeightMm, currentUnit))
    );
    setResizeMode('fit');
  }, [open, currentPresetId, currentWidthPx, currentHeightPx, currentWidthMm, currentHeightMm, currentUnit]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const parsedW = Math.max(0.1, Number(customW) || 1);
  const parsedH = Math.max(0.1, Number(customH) || 1);
  const currentCustomAspect = Math.max(0.1, Math.min(10, parsedW / parsedH));

  const handleSelectPreset = (preset: CanvasPreset) => {
    setSelectedId(preset.id);
    setUnit(preset.defaultUnit);
    setCustomW(
      String(
        preset.defaultUnit === 'px'
          ? preset.width
          : convertMmToUnit(preset.widthMm, preset.defaultUnit)
      )
    );
    setCustomH(
      String(
        preset.defaultUnit === 'px'
          ? preset.height
          : convertMmToUnit(preset.heightMm, preset.defaultUnit)
      )
    );
  };

  const handleUnitChange = (nextUnit: DimensionUnit) => {
    if (nextUnit === unit) return;
    const pxW = convertUnitToPx(parsedW, unit);
    const pxH = convertUnitToPx(parsedH, unit);
    setUnit(nextUnit);
    setCustomW(String(convertPxToUnit(pxW, nextUnit)));
    setCustomH(String(convertPxToUnit(pxH, nextUnit)));
    setSelectedId('custom');
  };

  const handleCustomWChange = (val: string) => {
    setCustomW(val);
    setSelectedId('custom');
    const n = Number(val);
    if (lockRatio && Number.isFinite(n) && n > 0) {
      const nextH = n / currentCustomAspect;
      setCustomH(unit === 'px' ? String(Math.round(nextH)) : String(Number(nextH.toFixed(unit === 'mm' ? 1 : 2))));
    }
  };

  const handleCustomHChange = (val: string) => {
    setCustomH(val);
    setSelectedId('custom');
    const n = Number(val);
    if (lockRatio && Number.isFinite(n) && n > 0) {
      const nextW = n * currentCustomAspect;
      setCustomW(unit === 'px' ? String(Math.round(nextW)) : String(Number(nextW.toFixed(unit === 'mm' ? 1 : 2))));
    }
  };

  const handleSwapCustom = () => {
    setCustomW(customH);
    setCustomH(customW);
    setSelectedId('custom');
  };

  const buildActiveSelection = (): PageSizeSelection => {
    if (selectedId !== 'custom') {
      const preset = CANVAS_PRESETS.find((p) => p.id === selectedId);
      if (preset) {
        return {
          presetId: preset.id,
          widthPx: preset.width,
          heightPx: preset.height,
          widthMm: preset.widthMm,
          heightMm: preset.heightMm,
          unit: preset.defaultUnit,
          resizeMode,
        };
      }
    }

    const rawW = Math.max(1, Number(customW) || 210);
    const rawH = Math.max(1, Number(customH) || 297);
    const widthMm = Math.max(20, Math.min(1000, convertUnitToMm(rawW, unit)));
    const heightMm = Math.max(20, Math.min(1000, convertUnitToMm(rawH, unit)));
    const widthPx = Math.max(240, Math.min(3000, Math.round(convertUnitToPx(rawW, unit))));
    const heightPx = Math.max(240, Math.min(3000, Math.round(convertUnitToPx(rawH, unit))));

    // Keep exact ratio if one axis hit the logical pixel clamp
    const rawAspect = widthMm / heightMm;
    let finalPxW = widthPx;
    let finalPxH = heightPx;
    if (Math.abs(finalPxW / finalPxH - rawAspect) > 0.02) {
      if (rawAspect >= 1) {
        finalPxH = Math.max(240, Math.round(finalPxW / rawAspect));
      } else {
        finalPxW = Math.max(240, Math.round(finalPxH * rawAspect));
      }
    }

    return {
      presetId: 'custom',
      widthPx: finalPxW,
      heightPx: finalPxH,
      widthMm: Number(widthMm.toFixed(1)),
      heightMm: Number(heightMm.toFixed(1)),
      unit,
      resizeMode,
    };
  };

  const previewSel = buildActiveSelection();
  const isChanged =
    Math.abs(previewSel.widthPx - currentWidthPx) > 1 ||
    Math.abs(previewSel.heightPx - currentHeightPx) > 1 ||
    Math.abs(previewSel.widthMm - currentWidthMm) > 0.5 ||
    Math.abs(previewSel.heightMm - currentHeightMm) > 0.5;

  const renderPresetGrid = (items: CanvasPreset[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {items.map((preset) => {
        const active = selectedId === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSelectPreset(preset)}
            className={`relative p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
              active
                ? 'border-[#2563EB] bg-[#EFF6FF] ring-1 ring-[#2563EB]/25'
                : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {active && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
              </span>
            )}
            <AspectThumbnail width={preset.width} height={preset.height} active={active} />
            <div className="text-center w-full">
              <div className="text-xs font-semibold text-[#172033] leading-tight truncate">
                {preset.shortLabel}
              </div>
              <div className="text-[10.5px] font-mono text-[#64748B] mt-0.5 truncate">
                {preset.sublabel}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[65] bg-[#0F172A]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="page-size-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2563EB]" strokeWidth={1.75} />
            <div>
              <h2 id="page-size-dialog-title" className="text-sm font-semibold text-[#172033]">
                {isInitialSetup ? 'Choose Page Size' : 'Change Page Size'}
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Select standard paper for printing &amp; photocopying, digital canvas, or custom size.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close page size dialog"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#E2E8F0]/60 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-4 pt-3 border-b border-[#E2E8F0] flex items-center gap-1 shrink-0">
          {(
            [
              { id: 'paper', label: 'Paper Sizes (Print)' },
              { id: 'digital', label: 'Digital Canvas' },
              { id: 'custom', label: 'Custom Size' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id === 'custom') setSelectedId('custom');
              }}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {tab === 'paper' && renderPresetGrid(PAPER_PRESETS)}
          {tab === 'digital' && renderPresetGrid(DIGITAL_PRESETS)}
          {tab === 'custom' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#172033]">Measurement unit</span>
                <div className="inline-flex rounded-lg border border-[#E2E8F0] p-0.5 bg-[#F8FAFC]">
                  {(['mm', 'in', 'px'] as DimensionUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => handleUnitChange(u)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        unit === u
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#64748B] hover:text-[#172033]'
                      }`}
                    >
                      {u === 'in' ? 'inches' : u}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                    Width ({unit})
                  </label>
                  <input
                    type="number"
                    min={unit === 'px' ? 240 : unit === 'mm' ? 20 : 1}
                    max={unit === 'px' ? 3000 : unit === 'mm' ? 1000 : 40}
                    step={unit === 'px' ? 1 : 0.1}
                    value={customW}
                    onChange={(e) => handleCustomWChange(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono text-[#172033] bg-white border border-[#CBD5E1] rounded-lg focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  title={lockRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                  aria-label={lockRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                  onClick={() => setLockRatio((v) => !v)}
                  className={`h-10 w-10 inline-flex items-center justify-center rounded-lg border cursor-pointer ${
                    lockRatio
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  {lockRatio ? <Lock className="w-4 h-4" strokeWidth={1.75} /> : <Unlock className="w-4 h-4" strokeWidth={1.75} />}
                </button>
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                    Height ({unit})
                  </label>
                  <input
                    type="number"
                    min={unit === 'px' ? 240 : unit === 'mm' ? 20 : 1}
                    max={unit === 'px' ? 3000 : unit === 'mm' ? 1000 : 40}
                    step={unit === 'px' ? 1 : 0.1}
                    value={customH}
                    onChange={(e) => handleCustomHChange(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono text-[#172033] bg-white border border-[#CBD5E1] rounded-lg focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#64748B] font-mono">
                  Ratio: {(previewSel.widthMm / previewSel.heightMm).toFixed(2)}:1 ·{' '}
                  {previewSel.widthMm} × {previewSel.heightMm} mm · {previewSel.widthPx} ×{' '}
                  {previewSel.heightPx} px
                </span>
                <button
                  type="button"
                  onClick={handleSwapCustom}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#172033] font-medium cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Swap Orientation</span>
                </button>
              </div>
            </div>
          )}

          {/* Safe Reflow Options when editing an existing design */}
          {!isInitialSetup && hasExistingObjects && isChanged && (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <span className="block text-xs font-semibold text-[#172033]">
                When resizing, how should existing elements adjust?
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'keep',
                      label: 'Keep element sizes',
                      desc: 'Re-center without resizing',
                      icon: Move,
                    },
                    {
                      id: 'scale',
                      label: 'Scale proportionally',
                      desc: 'Scale layout evenly to page',
                      icon: Scaling,
                    },
                    {
                      id: 'fit',
                      label: 'Fit design to page',
                      desc: 'Fit inside printable margins',
                      icon: Maximize2,
                    },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = resizeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setResizeMode(m.id)}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>{m.label}</span>
                      </div>
                      <p className="text-[10.5px] text-[#64748B] mt-0.5">{m.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#64748B] font-mono truncate">
            {previewSel.widthMm} × {previewSel.heightMm} mm · {previewSel.widthPx} ×{' '}
            {previewSel.heightPx} px
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#172033] cursor-pointer"
            >
              {isInitialSetup ? 'Use A4 Portrait' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => onApply(previewSel)}
              className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-medium text-white cursor-pointer"
            >
              {isInitialSetup ? 'Start Designing' : 'Apply Size'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
