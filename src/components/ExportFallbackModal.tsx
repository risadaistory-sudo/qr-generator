import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileCode2,
  FileDown,
  Image as ImageIcon,
  Info,
  Share2,
  X,
} from 'lucide-react';
import {
  canSharePreparedFile,
  isAndroidBrowser,
  PreparedExport,
  sharePreparedFile,
} from '../lib/downloadManager';

interface ExportFallbackModalProps {
  item: PreparedExport | null;
  onClose: () => void;
  onNotify?: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function ExportFallbackModal({ item, onClose, onNotify }: ExportFallbackModalProps) {
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'info' | 'warning' | 'success' } | null>(
    null
  );
  const [directClicked, setDirectClicked] = useState(false);

  useEffect(() => {
    setStatusMsg(null);
    setDirectClicked(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const shareSupported = canSharePreparedFile(item);
  const isImage = item.kind === 'png' || item.kind === 'svg';
  const android = isAndroidBrowser();

  const handleShareClick = () => {
    // Call Web Share API directly inside the click handler (no prior await) so Android preserves user gesture
    void sharePreparedFile(item).then((result) => {
      if (result === 'shared') {
        const msg = 'Opened Android/device share sheet. Choose Files, Drive, or an app to save.';
        setStatusMsg({ text: msg, tone: 'success' });
        onNotify?.(msg, 'success');
      } else if (result === 'cancelled') {
        setStatusMsg({ text: 'Share sheet closed. Your file is still ready below.', tone: 'info' });
      } else if (result === 'unsupported') {
        setStatusMsg({
          text: 'File sharing is not supported in this browser or Preview frame. Tap "Download File" or long-press the image preview below.',
          tone: 'warning',
        });
      } else {
        setStatusMsg({
          text: 'Could not open share sheet. Try "Download File" or open this site directly in Chrome.',
          tone: 'warning',
        });
      }
    });
  };

  const KindIcon =
    item.kind === 'pdf' ? FileDown : item.kind === 'svg' ? FileCode2 : ImageIcon;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#0F172A]/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-fallback-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-xl border border-[#E2E8F0] shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="flex items-center gap-2 min-w-0">
            <KindIcon className="w-4 h-4 text-[#2563EB] shrink-0" strokeWidth={1.75} />
            <h2
              id="export-fallback-title"
              className="text-sm font-semibold text-[#172033] truncate"
            >
              Save or Share {item.kind.toUpperCase()} File
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save dialog"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#E2E8F0]/60 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto">
          {/* Honest Preview iframe / Android notice */}
          {item.inIframe ? (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div className="space-y-0.5">
                <p className="font-semibold">Preview mode may block automatic downloads.</p>
                <p className="text-amber-800/90 leading-relaxed">
                  {isImage
                    ? 'Use Share / Save File, tap Download File below, or press and hold the preview image to save it on Android.'
                    : 'Use Share / Save File or tap Download File below. Opening this app in a standalone Chrome tab enables normal downloads.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-xs text-[#1E40AF]">
              <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>
                Your {item.kind.toUpperCase()} file is ready. If it did not appear in your Downloads folder, use the options below.
              </span>
            </div>
          )}

          {/* File details */}
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-mono font-medium text-[#172033] truncate">{item.filename}</p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {item.mimeType} · {item.sizeLabel}
                {item.dimensionsLabel ? ` · ${item.dimensionsLabel}` : ''}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10.5px] font-semibold text-[#172033] uppercase shrink-0">
              {item.kind}
            </span>
          </div>

          {/* Live image preview (supports Android native long-press Save Image!) */}
          {isImage && (
            <div className="space-y-1.5">
              <div className="rounded-lg border border-[#E2E8F0] qr-checkerboard p-3 flex items-center justify-center">
                <img
                  src={item.objectUrl}
                  alt={item.filename}
                  className="max-h-48 w-auto max-w-full rounded shadow-xs bg-white select-auto"
                />
              </div>
              <p className="text-[11px] text-[#64748B] text-center">
                {android
                  ? 'Tip: Press and hold the image above, then tap "Download image" to save directly.'
                  : 'Tip: You can also right-click the image above and choose "Save image as…".'}
              </p>
            </div>
          )}

          {/* Status Feedback */}
          {statusMsg && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2 rounded-md px-3 py-2 text-xs border ${
                statusMsg.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : statusMsg.tone === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
              }`}
            >
              {statusMsg.tone === 'success' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" strokeWidth={2} />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Primary Actions */}
          <div className="space-y-2 pt-1">
            {shareSupported && (
              <button
                type="button"
                onClick={handleShareClick}
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer touch-manipulation"
              >
                <Share2 className="w-4 h-4" strokeWidth={1.75} />
                <span>Share / Save File</span>
              </button>
            )}

            {/* Genuine direct anchor element — tapped directly by user (preserves full user gesture) */}
            <a
              href={item.objectUrl}
              download={item.filename}
              rel="noopener"
              onClick={() => {
                setDirectClicked(true);
                setStatusMsg({
                  text: item.inIframe
                    ? 'Download request sent to Preview. If no file appears, use Share / Save File or open this app directly in Chrome.'
                    : 'Download request sent. Check your browser Downloads folder.',
                  tone: 'info',
                });
              }}
              className={`w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium rounded-lg border transition-colors touch-manipulation ${
                shareSupported
                  ? 'text-[#172033] bg-white hover:bg-[#F8FAFC] border-[#CBD5E1]'
                  : 'text-white bg-[#2563EB] hover:bg-[#1D4ED8] border-[#2563EB]'
              }`}
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              <span>{directClicked ? 'Retry Download File' : 'Download File'}</span>
            </a>

            {!shareSupported && item.kind === 'pdf' && (
              <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
                This browser or Preview frame does not expose native file sharing for PDFs. If Download File is blocked in Preview, open the app URL in Chrome to download normally.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
