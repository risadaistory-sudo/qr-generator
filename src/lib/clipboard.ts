export type ClipboardErrorCode = 'empty' | 'insecure' | 'iframe-blocked' | 'denied' | 'unavailable';

export type ClipboardReadResult =
  | { status: 'ok'; text: string }
  | { status: ClipboardErrorCode };

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isSecureClipboardContext(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.isSecureContext);
}

/**
 * Classifies a rejected navigator.clipboard.readText() error without stealing
 * input focus. Detects permissions-policy blocks inside embedded Preview iframes.
 */
export function classifyClipboardError(err: unknown): ClipboardErrorCode {
  if (!isSecureClipboardContext()) return 'insecure';
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message.toLowerCase() : '';

  if (
    isRunningInIframe() &&
    (name === 'NotAllowedError' ||
      name === 'SecurityError' ||
      message.includes('permissions policy') ||
      message.includes('disallowed'))
  ) {
    return 'iframe-blocked';
  }
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
    return 'denied';
  }
  return 'unavailable';
}

/**
 * Legacy synchronous execCommand('paste') fallback used ONLY when the browser
 * does not implement navigator.clipboard.readText at all.
 */
export function tryLegacyPasteFallback(): ClipboardReadResult {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return { status: 'unavailable' };
  }
  const textarea = document.createElement('textarea');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  let result: ClipboardReadResult = { status: 'unavailable' };
  try {
    textarea.focus({ preventScroll: true });
    const ok = document.execCommand('paste');
    if (ok) {
      result = textarea.value.trim()
        ? { status: 'ok', text: textarea.value.trim() }
        : { status: 'empty' };
    }
  } catch {
    result = { status: 'unavailable' };
  } finally {
    document.body.removeChild(textarea);
  }
  return result;
}

export function getClipboardFailureMessage(code: ClipboardErrorCode): string {
  switch (code) {
    case 'empty':
      return 'Your clipboard is empty. Copy a link or text first, then tap Paste.';
    case 'insecure':
      return 'Press and hold inside the input field, then tap Paste. (Direct clipboard access requires HTTPS.)';
    case 'iframe-blocked':
      return 'Press and hold inside the input field, then tap Paste. (Preview mode restricts automatic clipboard reading.)';
    case 'denied':
    case 'unavailable':
    default:
      return 'Press and hold inside the input field, then tap Paste.';
  }
}

/**
 * Returns true if the supplied string looks like an HTTP/HTTPS URL or domain
 * rather than ordinary multi-word text.
 */
export function looksLikeUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed) || /^\/\//.test(trimmed)) return true;

  try {
    const parsed = new URL(`https://${trimmed}`);
    const host = parsed.hostname;
    const isLocal = host === 'localhost';
    const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
    const hasDot = host.includes('.') && !host.startsWith('.') && !host.endsWith('.');
    return hasDot || isLocal || isIpv4;
  } catch {
    return false;
  }
}
