import { findLogoById, LOGO_LIBRARY, LogoLibraryEntry } from '../data/logoLibrary';
import { QrType } from '../types/qr';

export interface LogoSuggestion {
  entry: LogoLibraryEntry;
  reason: string;
  score: number;
}

function extractHostname(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

function domainMatches(hostname: string, pattern: string): boolean {
  const clean = pattern.toLowerCase().replace(/^www\./, '');
  if (clean.includes('/')) {
    return hostname === clean.split('/')[0];
  }
  return hostname === clean || hostname.endsWith(`.${clean}`);
}

/**
 * Lightweight, 100% local smart suggestion engine (zero APIs, zero keys).
 * Analyzes URL hostnames, QR payload types, and text keywords to rank multiple
 * genuinely relevant monochrome center logos for the user to choose from.
 */
export function getSmartLogoSuggestions(
  payload: string,
  qrType: QrType,
  limit = 6
): LogoSuggestion[] {
  const scores = new Map<string, LogoSuggestion>();
  const addScore = (entry: LogoLibraryEntry | undefined, score: number, reason: string) => {
    if (!entry) return;
    const prev = scores.get(entry.id);
    if (!prev || score > prev.score) {
      scores.set(entry.id, { entry, score, reason });
    }
  };

  const trimmed = (payload || '').trim();
  const lower = trimmed.toLowerCase();

  // 1) Explicit QR type signals
  if (qrType === 'wifi' || /^WIFI:/i.test(trimmed)) {
    addScore(findLogoById('wifi'), 98, 'Wi-Fi QR');
    addScore(findLogoById('smartphone'), 68, 'Mobile connect');
    addScore(findLogoById('lock'), 60, 'Network access');
    addScore(findLogoById('home'), 52, 'Guest network');
    addScore(findLogoById('globe'), 46, 'Internet');
  } else if (qrType === 'email' || /^mailto:/i.test(trimmed)) {
    addScore(findLogoById('mail'), 98, 'Email QR');
    addScore(findLogoById('gmail'), 84, 'Email service');
    addScore(findLogoById('protonmail'), 62, 'Secure email');
    addScore(findLogoById('contact-card'), 54, 'Contact');
    addScore(findLogoById('briefcase'), 46, 'Business');
  } else if (qrType === 'phone' || /^tel:/i.test(trimmed)) {
    addScore(findLogoById('phone'), 98, 'Phone call');
    addScore(findLogoById('whatsapp'), 74, 'Messaging');
    addScore(findLogoById('contact-card'), 64, 'Contact');
    addScore(findLogoById('smartphone'), 58, 'Mobile');
    addScore(findLogoById('briefcase'), 44, 'Business');
  } else if (qrType === 'sms' || /^SMSTO:/i.test(trimmed)) {
    addScore(findLogoById('message-circle'), 98, 'SMS message');
    addScore(findLogoById('whatsapp'), 70, 'Messaging');
    addScore(findLogoById('phone'), 62, 'Mobile contact');
    addScore(findLogoById('smartphone'), 54, 'Texting');
    addScore(findLogoById('telegram'), 48, 'Chat');
  } else if (qrType === 'vcard' || /BEGIN:VCARD/i.test(trimmed)) {
    addScore(findLogoById('contact-card'), 98, 'Contact card');
    addScore(findLogoById('briefcase'), 82, 'Business');
    addScore(findLogoById('phone'), 68, 'Phone');
    addScore(findLogoById('mail'), 64, 'Email');
    addScore(findLogoById('building'), 56, 'Company');
    addScore(findLogoById('globe'), 48, 'Website');
  }

  // 2) URL / Domain matching (highest precision for links)
  const hostname =
    qrType === 'url' || /^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+\.[a-z]{2,}/i.test(trimmed)
      ? extractHostname(trimmed)
      : null;

  if (hostname) {
    for (const entry of LOGO_LIBRARY) {
      if (!entry.domains || entry.domains.length === 0) continue;
      for (const pattern of entry.domains) {
        if (pattern.includes('/')) {
          if (lower.includes(pattern.toLowerCase())) {
            addScore(entry, entry.kind === 'brand' ? 142 : 128, `Matches ${hostname}`);
          }
        } else if (domainMatches(hostname, pattern)) {
          const isExact = hostname === pattern.toLowerCase().replace(/^www\./, '');
          const baseScore = entry.kind === 'brand' ? (isExact ? 138 : 120) : isExact ? 124 : 108;
          addScore(entry, baseScore, `Matches ${hostname}`);
        }
      }
    }

    // Companion suggestions when a major platform or URL is detected
    if (hostname.includes('youtube.') || hostname === 'youtu.be') {
      addScore(findLogoById('play'), 85, 'Video symbol');
      addScore(findLogoById('camera'), 55, 'Creator media');
      addScore(findLogoById('globe'), 42, 'Website link');
    } else if (hostname.includes('instagram.') || hostname === 'instagr.am') {
      addScore(findLogoById('camera'), 82, 'Photo symbol');
      addScore(findLogoById('heart'), 56, 'Social symbol');
    } else if (hostname.includes('whatsapp.') || hostname === 'wa.me') {
      addScore(findLogoById('phone'), 82, 'Call symbol');
      addScore(findLogoById('message-circle'), 76, 'Chat symbol');
    } else if (hostname.includes('telegram.') || hostname === 't.me') {
      addScore(findLogoById('message-circle'), 78, 'Chat symbol');
      addScore(findLogoById('users'), 56, 'Community');
    } else if (hostname.includes('amazon.') || hostname === 'amzn.to' || hostname.includes('walmart.') || hostname.includes('flipkart.') || hostname.includes('daraz.')) {
      addScore(findLogoById('shopping-bag'), 112, 'Shopping link');
      addScore(findLogoById('shopping-cart'), 102, 'Store checkout');
      addScore(findLogoById('package'), 90, 'Product / order');
      addScore(findLogoById('store'), 82, 'Online store');
      addScore(findLogoById('tag'), 70, 'Deals & pricing');
    } else if (hostname.includes('linkedin.') || hostname === 'lnkd.in') {
      addScore(findLogoById('briefcase'), 110, 'Professional link');
      addScore(findLogoById('contact-card'), 98, 'Profile card');
      addScore(findLogoById('users'), 84, 'Network');
      addScore(findLogoById('building'), 70, 'Company');
    } else if (hostname.includes('paypal.') || hostname.includes('stripe.') || hostname.includes('pay.') || hostname.includes('cash.app') || hostname.includes('venmo.')) {
      addScore(findLogoById('credit-card'), 86, 'Payment symbol');
      addScore(findLogoById('wallet'), 78, 'Wallet');
      addScore(findLogoById('banknote'), 66, 'Money transfer');
      addScore(findLogoById('shield-check'), 56, 'Secure pay');
    } else if (hostname.includes('facebook.') || hostname === 'fb.com') {
      addScore(findLogoById('users'), 76, 'Community');
      addScore(findLogoById('messenger'), 68, 'Messaging');
    }

    // Always offer clean website symbols as options for any URL
    addScore(findLogoById('globe'), 62, 'Website link');
    addScore(findLogoById('link'), 54, 'Web URL');
    addScore(findLogoById('shield-check'), 38, 'Official link');
    addScore(findLogoById('qr-code'), 34, 'General QR');
  }

  // 3) Lightweight text keyword analysis (works on plain text, labels, URLs & Bengali keywords)
  if (lower.length > 0) {
    const tokens = new Set(
      lower
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 2)
    );

    for (const entry of LOGO_LIBRARY) {
      let keywordHits = 0;
      for (const kw of entry.keywords) {
        const cleanKw = kw.toLowerCase();
        if (cleanKw.includes(' ')) {
          if (lower.includes(cleanKw)) keywordHits += 2;
        } else if (tokens.has(cleanKw)) {
          keywordHits += cleanKw.length >= 4 ? 2 : 1;
        } else if (cleanKw.length >= 4 && lower.includes(cleanKw)) {
          keywordHits += 1;
        }
      }
      if (keywordHits > 0) {
        addScore(entry, Math.min(95, 42 + keywordHits * 16), 'Matches content');
      }
    }
  }

  // 4) Special URI payment schemes (UPI, Bitcoin, Ethereum)
  if (/^upi:\/\//i.test(trimmed)) {
    addScore(findLogoById('googlepay'), 112, 'UPI payment');
    addScore(findLogoById('credit-card'), 100, 'Payment');
    addScore(findLogoById('wallet'), 94, 'Digital wallet');
    addScore(findLogoById('banknote'), 82, 'Transfer');
  } else if (/^bitcoin:/i.test(trimmed)) {
    addScore(findLogoById('bitcoin'), 120, 'Bitcoin URI');
    addScore(findLogoById('wallet'), 88, 'Crypto wallet');
    addScore(findLogoById('shield-check'), 66, 'Verified');
  } else if (/^ethereum:/i.test(trimmed)) {
    addScore(findLogoById('ethereum'), 120, 'Ethereum URI');
    addScore(findLogoById('wallet'), 88, 'Crypto wallet');
  }

  // 5) Always ensure a helpful, balanced set of suggestions (never empty)
  const fallbackIds = ['globe', 'link', 'star', 'qr-code', 'info', 'check-circle', 'sparkles'];
  for (let i = 0; i < fallbackIds.length; i++) {
    addScore(findLogoById(fallbackIds[i]), 28 - i, 'Popular symbol');
  }

  return Array.from(scores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Evaluates QR scanning reliability for the currently configured center logo.
 * Returns concise, actionable warnings without blocking user choice.
 */
export function getLogoScanWarnings(params: {
  hasLogo: boolean;
  logoSizeRatio: number;
  errorCorrectionLevel: string;
  logoOffsetX: number;
  logoOffsetY: number;
  logoTone: string;
  logoBgHex: string;
}): string[] {
  if (!params.hasLogo) return [];
  const warnings: string[] = [];

  if (params.errorCorrectionLevel !== 'H') {
    warnings.push(
      'With a center logo, Error Correction High (H) is strongly recommended for reliable smartphone scanning.'
    );
  }
  if (params.logoSizeRatio > 0.24) {
    warnings.push(
      `Logo size (${Math.round(params.logoSizeRatio * 100)}%) is large and may slow scanning on some cameras. Keep at 24% or smaller for best reliability.`
    );
  }
  if (Math.hypot(params.logoOffsetX, params.logoOffsetY) > 0.055) {
    warnings.push(
      'Logo is shifted far from center, moving closer to timing or alignment patterns. Test with your phone camera before printing.'
    );
  }

  // Rough luminance contrast check for white logo on light badge or black logo on dark badge
  const cleanBg = params.logoBgHex.replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(cleanBg)) {
    const r = parseInt(cleanBg.slice(0, 2), 16);
    const g = parseInt(cleanBg.slice(2, 4), 16);
    const b = parseInt(cleanBg.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (params.logoTone === 'white' && lum > 0.65) {
      warnings.push('White logo on a light badge has low contrast. Switch badge background to Dark or Match QR.');
    } else if (params.logoTone === 'black' && lum < 0.35) {
      warnings.push('Black logo on a dark badge has low contrast. Switch badge background to White.');
    }
  }

  return warnings;
}
