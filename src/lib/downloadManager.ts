import { isRunningInIframe } from './clipboard';

export type ExportFileKind = 'png' | 'svg' | 'pdf';

export interface PreparedExport {
  id: string;
  blob: Blob;
  file: File;
  filename: string;
  mimeType: string;
  kind: ExportFileKind;
  sizeBytes: number;
  sizeLabel: string;
  dimensionsLabel?: string;
  objectUrl: string;
  inIframe: boolean;
}

export interface DownloadAttemptResult {
  attempted: boolean;
  inIframe: boolean;
  shouldShowFallback: boolean;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeDownloadFilename(raw: string, fallback: string, ext: string): string {
  const clean = (raw || fallback)
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  const base = clean || fallback;
  const suffix = ext.startsWith('.') ? ext : `.${ext}`;
  return base.toLowerCase().endsWith(suffix.toLowerCase()) ? base : `${base}${suffix}`;
}

/**
 * Wraps a real generated Blob into a typed File + persistent Object URL
 * ready for direct anchor download, Web Share API file sharing, or Android long-press save.
 */
export function createPreparedExport(params: {
  blob: Blob;
  filename: string;
  mimeType: string;
  kind: ExportFileKind;
  dimensionsLabel?: string;
}): PreparedExport {
  if (!params.blob || params.blob.size === 0) {
    throw new Error(`Generated ${params.kind.toUpperCase()} file is empty.`);
  }

  // Ensure exact canonical MIME type on both Blob and File
  const typedBlob =
    params.blob.type === params.mimeType
      ? params.blob
      : new Blob([params.blob], { type: params.mimeType });

  // Web Share API on Android expects clean MIME without ;charset=utf-8
  const shareMime = params.mimeType.split(';')[0].trim();
  const safeName = sanitizeDownloadFilename(params.filename, `QR-Code.${params.kind}`, params.kind);

  let file: File;
  try {
    file = new File([typedBlob], safeName, {
      type: shareMime,
      lastModified: Date.now(),
    });
  } catch {
    // Minimal fallback for older WebViews lacking File constructor
    file = Object.assign(typedBlob, { name: safeName, lastModified: Date.now() }) as unknown as File;
  }

  const objectUrl = URL.createObjectURL(typedBlob);

  return {
    id: `${params.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    blob: typedBlob,
    file,
    filename: safeName,
    mimeType: shareMime,
    kind: params.kind,
    sizeBytes: typedBlob.size,
    sizeLabel: formatFileSize(typedBlob.size),
    dimensionsLabel: params.dimensionsLabel,
    objectUrl,
    inIframe: isRunningInIframe(),
  };
}

export function revokePreparedExport(item: PreparedExport | null | undefined, delayMs = 0): void {
  if (!item?.objectUrl) return;
  const url = item.objectUrl;
  if (delayMs > 0 && typeof window !== 'undefined') {
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    }, delayMs);
    return;
  }
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore
  }
}

/**
 * Checks whether the current browser supports sharing this specific File via
 * Android/iOS/desktop native share sheet (Web Share API Level 2).
 */
export function canSharePreparedFile(item: PreparedExport | null | undefined): boolean {
  if (!item || typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare({ files: [item.file] });
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Triggers the native OS Share / Save sheet. Must be invoked directly from a user tap/click.
 */
export async function sharePreparedFile(
  item: PreparedExport
): Promise<'shared' | 'cancelled' | 'unsupported' | 'failed'> {
  if (!canSharePreparedFile(item)) return 'unsupported';
  try {
    await navigator.share({
      files: [item.file],
      title: item.filename,
    });
    return 'shared';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') return 'cancelled';
    if (name === 'NotSupportedError') return 'unsupported';
    return 'failed';
  }
}

/**
 * Checks whether the user appears to be on Android mobile where embedded
 * downloads and large blob URLs benefit most from explicit Share/Save fallback.
 */
export function isAndroidBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
}

/**
 * Triggers a genuine <a download> click using the prepared Object URL.
 * Never claims the file was saved — reports honestly whether Preview iframe
 * restrictions or Android browser behavior warrant showing the Save/Share sheet.
 */
export function attemptDirectAnchorDownload(item: PreparedExport): DownloadAttemptResult {
  const inIframe = item.inIframe;
  let attempted = false;

  try {
    if (typeof document !== 'undefined') {
      const anchor = document.createElement('a');
      anchor.href = item.objectUrl;
      anchor.download = item.filename;
      anchor.rel = 'noopener';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      attempted = true;
    }
  } catch {
    attempted = false;
  }

  return {
    attempted,
    inIframe,
    // Always show the explicit Save/Share sheet when running inside a restricted Preview iframe
    // or if the anchor attempt failed — never fake a confirmed download.
    shouldShowFallback: !attempted || inIframe,
  };
}

/**
 * Quick binary check ensuring generated PDF bytes start with %PDF- header.
 */
export async function assertValidPdfBlob(blob: Blob): Promise<void> {
  if (!blob || blob.size < 100) {
    throw new Error('Generated PDF is empty or incomplete.');
  }
  const head = await blob.slice(0, 8).text();
  if (!head.startsWith('%PDF-')) {
    throw new Error('Generated file is not a valid PDF document.');
  }
}
