import {
  AllFormsData,
  PayloadValidationResult,
  QrType,
} from '../types/qr';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[\d\s\-().]{4,24}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

export function normalizeHex(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex, '#000000').slice(1);
  return [
    parseInt(norm.slice(0, 2), 16),
    parseInt(norm.slice(2, 4), 16),
    parseInt(norm.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Calculates W3C contrast ratio (1..21) between QR foreground and background colors. */
export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Escapes special characters per the ZXing/standard Wi-Fi QR specification. */
function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

/** Escapes special characters per RFC 2426 (vCard 3.0). */
function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Cleans a phone string while keeping optional leading '+'. */
export function sanitizePhoneForUri(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

/** Ensures safe, readable filenames across OS platforms. */
export function slugifyFilename(value: string, fallback = 'qr-code'): string {
  const cleaned = value
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

/**
 * Normalizes a user-supplied URL while preserving the exact path, query string,
 * fragment, casing, trailing slash, and Unicode characters.
 * Only prepends "https://" when no URL scheme is present.
 */
export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)) return trimmed;
  if (/^\/\//.test(trimmed)) return `https:${trimmed}`;
  return `https://${trimmed}`;
}

export function buildAndValidatePayload(
  type: QrType,
  forms: AllFormsData
): PayloadValidationResult {
  switch (type) {
    case 'url': {
      const { url, label } = forms.url;
      const errors: Record<string, string> = {};
      const trimmed = url.trim();
      let finalUrl = '';
      let hostLabel = '';

      if (!trimmed) {
        errors.url = 'Paste any valid HTTP or HTTPS link to generate a QR code.';
      } else if (/\s/.test(trimmed)) {
        errors.url = 'URLs cannot contain spaces. Check the pasted link and try again.';
      } else {
        const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed);
        const candidate = normalizeUrlInput(trimmed);
        try {
          const parsed = new URL(candidate);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            errors.url = 'Only http:// and https:// URLs are supported.';
          } else {
            const host = parsed.hostname;
            const isLocal = host === 'localhost';
            const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
            const isIpv6 = host.startsWith('[') && host.endsWith(']');
            const hasDot = host.includes('.') && !host.startsWith('.') && !host.endsWith('.');

            if (!host || (!hasDot && !isLocal && !isIpv4 && !isIpv6)) {
              errors.url = 'Enter a valid domain, IP address, or full website URL.';
            } else {
              // Preserve the exact user-supplied URL verbatim (do not re-serialize query params or strip trailing slashes).
              finalUrl = hasScheme ? trimmed : candidate;
              hostLabel = host.replace(/^www\./i, '');
            }
          }
        } catch {
          errors.url = 'Enter a valid URL (for example, https://example.com or youtube.com/@channel).';
        }
      }

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: label.trim() || 'Universal URL',
          displaySummary: trimmed || 'Website link',
          suggestedFileBase: 'qr-url',
          errors,
          errorSummary: errors.url,
        };
      }

      return {
        valid: true,
        payload: finalUrl,
        label: label.trim() || hostLabel || 'Universal URL',
        displaySummary: finalUrl,
        suggestedFileBase: `qr-url-${slugifyFilename(label.trim() || hostLabel, 'link')}`,
        errors: {},
      };
    }

    case 'text': {
      const { text, label } = forms.text;
      const errors: Record<string, string> = {};
      if (!text.trim()) {
        errors.text = 'Enter text or a short message to encode.';
      } else if (text.length > 1500) {
        errors.text = 'Keep plain text under 1,500 characters for reliable scanning.';
      }

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: label.trim() || 'Plain Text',
          displaySummary: 'Text note',
          suggestedFileBase: 'qr-text',
          errors,
          errorSummary: errors.text,
        };
      }

      const trimmed = text.trim();
      const snippet = trimmed.length > 68 ? `${trimmed.slice(0, 68)}…` : trimmed;
      return {
        valid: true,
        payload: trimmed,
        label: label.trim() || snippet.slice(0, 36),
        displaySummary: snippet,
        suggestedFileBase: `qr-text-${slugifyFilename(label.trim() || trimmed.slice(0, 24), 'note')}`,
        errors: {},
      };
    }

    case 'wifi': {
      const { ssid, password, encryption, hidden } = forms.wifi;
      const errors: Record<string, string> = {};
      const cleanSsid = ssid.trim();

      if (!cleanSsid) {
        errors.ssid = 'Enter your Wi-Fi network name (SSID).';
      } else if (cleanSsid.length > 64) {
        errors.ssid = 'Network name must be 64 characters or fewer.';
      }

      if (encryption === 'WPA' && password.length < 8) {
        errors.password = 'WPA/WPA2 passwords are at least 8 characters long.';
      } else if (encryption === 'WEP' && password.length === 0) {
        errors.password = 'Enter your WEP key or switch encryption to None.';
      } else if (password.length > 128) {
        errors.password = 'Password must be 128 characters or fewer.';
      }

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: cleanSsid ? `Wi-Fi: ${cleanSsid}` : 'Wi-Fi Network',
          displaySummary: cleanSsid ? `${cleanSsid} (${encryption === 'nopass' ? 'Open' : encryption})` : 'Wi-Fi credentials',
          suggestedFileBase: 'qr-wifi',
          errors,
          errorSummary: errors.ssid || errors.password,
        };
      }

      const encField = encryption;
      const passField = encryption === 'nopass' ? '' : `P:${escapeWifiValue(password)};`;
      const hiddenField = hidden ? 'H:true;' : 'H:false;';
      const payload = `WIFI:T:${encField};S:${escapeWifiValue(cleanSsid)};${passField}${hiddenField};`;
      const encLabel = encryption === 'nopass' ? 'Open network' : `${encryption} protected · Password hidden`;

      return {
        valid: true,
        payload,
        label: `Wi-Fi: ${cleanSsid}`,
        displaySummary: `${cleanSsid} · ${encLabel}${hidden ? ' · Hidden' : ''}`,
        suggestedFileBase: `qr-wifi-${slugifyFilename(cleanSsid, 'network')}`,
        errors: {},
      };
    }

    case 'email': {
      const { to, subject, body } = forms.email;
      const errors: Record<string, string> = {};
      const cleanTo = to.trim();

      if (!cleanTo) {
        errors.to = 'Enter a recipient email address.';
      } else if (!EMAIL_RE.test(cleanTo)) {
        errors.to = 'Enter a valid email address (for example, hello@example.com).';
      }

      if (subject.length > 200) {
        errors.subject = 'Keep the subject line under 200 characters.';
      }
      if (body.length > 1000) {
        errors.body = 'Keep the message body under 1,000 characters.';
      }

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: cleanTo || 'Email QR Code',
          displaySummary: cleanTo || 'Email message',
          suggestedFileBase: 'qr-email',
          errors,
          errorSummary: errors.to || errors.subject || errors.body,
        };
      }

      const params = new URLSearchParams();
      if (subject.trim()) params.set('subject', subject.trim());
      if (body.trim()) params.set('body', body.trim());
      const query = params.toString().replace(/\+/g, '%20');
      const payload = query ? `mailto:${cleanTo}?${query}` : `mailto:${cleanTo}`;

      return {
        valid: true,
        payload,
        label: subject.trim() ? `${cleanTo} (${subject.trim().slice(0, 24)})` : cleanTo,
        displaySummary: subject.trim() ? `To: ${cleanTo} · Subject: ${subject.trim()}` : `To: ${cleanTo}`,
        suggestedFileBase: `qr-email-${slugifyFilename(cleanTo.split('@')[0] || 'contact', 'mail')}`,
        errors: {},
      };
    }

    case 'phone': {
      const { phone, label } = forms.phone;
      const errors: Record<string, string> = {};
      const clean = phone.trim();
      const digitsOnly = clean.replace(/\D/g, '');

      if (!clean) {
        errors.phone = 'Enter a phone number including country code if needed.';
      } else if (!PHONE_RE.test(clean) || digitsOnly.length < 4 || digitsOnly.length > 18) {
        errors.phone = 'Enter a valid phone number (4 to 18 digits).';
      }

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: label.trim() || 'Phone Number',
          displaySummary: clean || 'Phone call link',
          suggestedFileBase: 'qr-phone',
          errors,
          errorSummary: errors.phone,
        };
      }

      const uriNumber = sanitizePhoneForUri(clean);
      return {
        valid: true,
        payload: `tel:${uriNumber}`,
        label: label.trim() || clean,
        displaySummary: `Call ${clean}`,
        suggestedFileBase: `qr-phone-${slugifyFilename(label.trim() || digitsOnly, 'number')}`,
        errors: {},
      };
    }

    case 'sms': {
      const { phone, message } = forms.sms;
      const errors: Record<string, string> = {};
      const clean = phone.trim();
      const digitsOnly = clean.replace(/\D/g, '');

      if (!clean) {
        errors.phone = 'Enter a destination phone number for the SMS.';
      } else if (!PHONE_RE.test(clean) || digitsOnly.length < 4 || digitsOnly.length > 18) {
        errors.phone = 'Enter a valid phone number (4 to 18 digits).';
      }

      if (message.length > 500) {
        errors.message = 'Keep the SMS message under 500 characters.';
      }

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: clean ? `SMS: ${clean}` : 'SMS Message',
          displaySummary: clean || 'Text message',
          suggestedFileBase: 'qr-sms',
          errors,
          errorSummary: errors.phone || errors.message,
        };
      }

      const uriNumber = sanitizePhoneForUri(clean);
      const cleanMsg = message.trim();
      const payload = `SMSTO:${uriNumber}:${cleanMsg}`;
      const preview = cleanMsg
        ? `To: ${clean} · "${cleanMsg.length > 42 ? `${cleanMsg.slice(0, 42)}…` : cleanMsg}"`
        : `To: ${clean}`;

      return {
        valid: true,
        payload,
        label: `SMS: ${clean}`,
        displaySummary: preview,
        suggestedFileBase: `qr-sms-${slugifyFilename(digitsOnly, 'message')}`,
        errors: {},
      };
    }

    case 'vcard': {
      const v = forms.vcard;
      const errors: Record<string, string> = {};

      if (!v.firstName.trim() && !v.lastName.trim() && !v.organization.trim()) {
        errors.firstName = 'Enter at least a first name, last name, or company name.';
      }
      if (v.email.trim() && !EMAIL_RE.test(v.email.trim())) {
        errors.email = 'Enter a valid email address.';
      }
      if (v.phone.trim()) {
        const digits = v.phone.replace(/\D/g, '');
        if (!PHONE_RE.test(v.phone.trim()) || digits.length < 4 || digits.length > 18) {
          errors.phone = 'Enter a valid phone number.';
        }
      }
      if (v.website.trim()) {
        try {
          const parsed = new URL(normalizeUrlInput(v.website.trim()));
          if (!parsed.hostname.includes('.')) {
            errors.website = 'Enter a valid website address.';
          }
        } catch {
          errors.website = 'Enter a valid website address.';
        }
      }

      const fullName = [v.firstName.trim(), v.lastName.trim()].filter(Boolean).join(' ') || v.organization.trim();

      if (Object.keys(errors).length > 0) {
        return {
          valid: false,
          payload: '',
          label: fullName || 'Contact Card',
          displaySummary: fullName || 'vCard 3.0 contact',
          suggestedFileBase: 'qr-contact',
          errors,
          errorSummary: errors.firstName || errors.email || errors.phone || errors.website,
        };
      }

      const lines: string[] = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escapeVCardValue(v.lastName.trim())};${escapeVCardValue(v.firstName.trim())};;;`,
        `FN:${escapeVCardValue(fullName)}`,
      ];

      if (v.organization.trim()) lines.push(`ORG:${escapeVCardValue(v.organization.trim())}`);
      if (v.title.trim()) lines.push(`TITLE:${escapeVCardValue(v.title.trim())}`);
      if (v.phone.trim()) lines.push(`TEL;TYPE=CELL,VOICE:${sanitizePhoneForUri(v.phone)}`);
      if (v.email.trim()) lines.push(`EMAIL:${escapeVCardValue(v.email.trim())}`);
      if (v.website.trim()) lines.push(`URL:${normalizeUrlInput(v.website.trim())}`);

      const hasAddress = [v.street, v.city, v.state, v.zip, v.country].some((s) => s.trim().length > 0);
      if (hasAddress) {
        lines.push(
          `ADR;TYPE=WORK:;;${escapeVCardValue(v.street.trim())};${escapeVCardValue(v.city.trim())};${escapeVCardValue(v.state.trim())};${escapeVCardValue(v.zip.trim())};${escapeVCardValue(v.country.trim())}`
        );
      }

      if (v.note.trim()) lines.push(`NOTE:${escapeVCardValue(v.note.trim())}`);
      lines.push('END:VCARD');

      const summaryParts = [
        v.organization.trim(),
        v.title.trim(),
        v.phone.trim() ? 'Phone included' : '',
        v.email.trim() ? 'Email included' : '',
      ].filter(Boolean);

      return {
        valid: true,
        payload: lines.join('\r\n'),
        label: fullName || 'Contact Card',
        displaySummary: summaryParts.length > 0 ? summaryParts.join(' · ') : 'Contact vCard 3.0',
        suggestedFileBase: `qr-vcard-${slugifyFilename(fullName, 'contact')}`,
        errors: {},
      };
    }
  }
}
