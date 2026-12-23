import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Lock,
  Trash2,
} from 'lucide-react';
import { QrHistoryEntry, QrType } from '../types/qr';
import { QR_TYPE_LABEL_MAP } from '../data/siteContent';
import { formatHistoryDate } from '../lib/historyStorage';
import { generateQrDataUrl, prepareQrPngExport } from '../lib/qrExport';
import { slugifyFilename } from '../lib/qrPayload';
import {
  attemptDirectAnchorDownload,
  PreparedExport,
  revokePreparedExport,
} from '../lib/downloadManager';
import { ExportFallbackModal } from './ExportFallbackModal';

function HistoryThumbnail({ entry }: { entry: QrHistoryEntry }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (entry.secretOmitted || !entry.payload) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    generateQrDataUrl(entry.payload, entry.customization, 128)
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [entry.payload, entry.secretOmitted, entry.customization]);

  if (entry.secretOmitted || !entry.payload) {
    return (
      <div
        className="w-12 h-12 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#4F46E5] shrink-0"
        title="Password not saved to device history"
      >
        <Lock className="w-4 h-4" strokeWidth={1.75} />
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div className="w-12 h-12 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] shrink-0 animate-pulse" />
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Saved QR code for ${entry.label}`}
      className="w-12 h-12 rounded-md border border-[#E2E8F0] bg-white object-contain p-0.5 shrink-0"
    />
  );
}

interface HistorySectionProps {
  entries: QrHistoryEntry[];
  onLoadEntry: (entry: QrHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
  limit?: number;
  onViewAll?: () => void;
  showFilters?: boolean;
}

const FILTER_OPTIONS: Array<{ value: 'all' | QrType; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'url', label: 'URL' },
  { value: 'text', label: 'Text' },
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'sms', label: 'SMS' },
  { value: 'vcard', label: 'vCard' },
];

export function HistorySection({
  entries,
  onLoadEntry,
  onDeleteEntry,
  onClearAll,
  onNotify,
  limit,
  onViewAll,
  showFilters = true,
}: HistorySectionProps) {
  const [filter, setFilter] = useState<'all' | QrType>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [fallbackExport, setFallbackExport] = useState<PreparedExport | null>(null);
  const lastExportRef = useRef<PreparedExport | null>(null);

  useEffect(() => {
    return () => {
      if (lastExportRef.current) {
        revokePreparedExport(lastExportRef.current, 0);
        lastExportRef.current = null;
      }
    };
  }, []);

  const filtered =
    filter === 'all' ? entries : entries.filter((item) => item.type === filter);
  const displayed = typeof limit === 'number' ? filtered.slice(0, limit) : filtered;

  const handleQuickDownload = async (entry: QrHistoryEntry) => {
    if (entry.secretOmitted || !entry.payload) {
      onLoadEntry(entry);
      onNotify('Re-enter your Wi-Fi password to download this code again.', 'info');
      return;
    }
    try {
      const prepared = await prepareQrPngExport(
        entry.payload,
        entry.customization,
        `qr-${entry.type}-${slugifyFilename(entry.label, 'saved')}`
      );
      if (lastExportRef.current && lastExportRef.current.id !== prepared.id) {
        revokePreparedExport(lastExportRef.current, 60_000);
      }
      lastExportRef.current = prepared;

      const attempt = attemptDirectAnchorDownload(prepared);
      if (attempt.shouldShowFallback) {
        setFallbackExport(prepared);
        onNotify(
          attempt.inIframe
            ? 'Preview may block automatic downloads. Use Save or Share below.'
            : 'Could not start automatic download. Use Save or Share below.',
          'info'
        );
      } else {
        onNotify(
          `Download started: ${prepared.filename}. Check your browser Downloads.`,
          'success'
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not prepare this QR code for download.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-4">
      {entries.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {showFilters ? (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {FILTER_OPTIONS.map((opt) => {
                const active = filter === opt.value;
                const count =
                  opt.value === 'all'
                    ? entries.length
                    : entries.filter((i) => i.type === opt.value).length;
                if (opt.value !== 'all' && count === 0) return null;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFilter(opt.value)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#172033] text-white border-[#172033]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#172033] hover:border-[#CBD5E1]'
                    }`}
                  >
                    {opt.label} ({count})
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-3 shrink-0">
            {onViewAll && entries.length > (limit ?? 0) && (
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
              >
                View all ({entries.length})
              </button>
            )}

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-rose-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Clear all</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#64748B]">Clear all?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                    setFilter('all');
                  }}
                  className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-medium cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 rounded bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#172033] font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-white px-6 py-9 text-center">
          <p className="text-sm font-medium text-[#172033]">No saved QR codes yet</p>
          <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
            Codes you save or download are kept locally in your browser&apos;s localStorage on this
            device.
          </p>
        </div>
      ) : displayed.length === 0 ? (
        <div className="rounded-lg border border-[#E2E8F0] bg-white px-6 py-8 text-center text-sm text-[#64748B]">
          No saved entries match this filter.
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
          {displayed.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <HistoryThumbnail entry={entry} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-[#64748B]">
                    <span className="font-medium text-[#2563EB]">
                      {QR_TYPE_LABEL_MAP[entry.type]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{entry.customization.size}px</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatHistoryDate(entry.createdAt)}</span>
                  </div>
                  <h3 className="text-sm font-medium text-[#172033] truncate mt-0.5">
                    {entry.label}
                  </h3>
                  <p className="text-xs text-[#64748B] truncate max-w-lg">
                    {entry.displaySummary}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 sm:pl-4">
                <button
                  type="button"
                  onClick={() => onLoadEntry(entry)}
                  className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-medium text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={1.75} />
                  <span>Load</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDownload(entry)}
                  className="h-8 inline-flex items-center gap-1 px-2.5 text-xs font-medium text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{entry.secretOmitted ? 'Re-enter' : 'PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label={`Delete ${entry.label} from history`}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#94A3B8] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {fallbackExport && (
        <ExportFallbackModal
          item={fallbackExport}
          onClose={() => setFallbackExport(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
