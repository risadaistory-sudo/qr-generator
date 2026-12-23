export type QrType = 'url' | 'text' | 'wifi' | 'email' | 'phone' | 'sms' | 'vcard';

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export type QrModuleStyle = 'square' | 'rounded' | 'dots' | 'modern';

export type QrFinderStyle = 'auto' | 'square' | 'rounded' | 'circle' | 'leaf';

export type QrGradientDirection = 'diagonal' | 'horizontal' | 'vertical';

export type QrLogoShape = 'rounded' | 'circle' | 'square';

export type QrLogoTone = 'original' | 'black' | 'white' | 'match-fg';

export type QrLogoSource = 'upload' | 'library';

export type PageRoute = '/' | '/about' | '/contact' | '/privacy' | '/terms' | '/faq' | '/history';

export interface QrCustomization {
  fgColor: string;
  bgColor: string;
  transparentBg?: boolean;
  useGradient?: boolean;
  gradientColor2?: string;
  gradientDirection?: QrGradientDirection;
  size: number;
  margin: number;
  errorCorrectionLevel: ErrorCorrectionLevel;
  moduleStyle: QrModuleStyle;
  finderStyle?: QrFinderStyle;
  logoDataUrl?: string | null;
  logoId?: string | null;
  logoLabel?: string | null;
  logoSource?: QrLogoSource | null;
  logoSizeRatio?: number;
  logoShape?: QrLogoShape;
  logoBgColor?: string | null;
  logoOffsetX?: number;
  logoOffsetY?: number;
  logoTone?: QrLogoTone;
}

export const DEFAULT_CUSTOMIZATION: QrCustomization = {
  fgColor: '#172033',
  bgColor: '#FFFFFF',
  transparentBg: false,
  useGradient: false,
  gradientColor2: '#2563EB',
  gradientDirection: 'diagonal',
  size: 1024,
  margin: 2,
  errorCorrectionLevel: 'M',
  moduleStyle: 'square',
  finderStyle: 'auto',
  logoDataUrl: null,
  logoId: null,
  logoLabel: null,
  logoSource: null,
  logoSizeRatio: 0.2,
  logoShape: 'rounded',
  logoBgColor: null,
  logoOffsetX: 0,
  logoOffsetY: 0,
  logoTone: 'original',
};

export interface UrlFormData {
  url: string;
  label: string;
}

export interface TextFormData {
  text: string;
  label: string;
}

export type WifiEncryption = 'WPA' | 'WEP' | 'nopass';

export interface WifiFormData {
  ssid: string;
  password: string;
  encryption: WifiEncryption;
  hidden: boolean;
}

export interface EmailFormData {
  to: string;
  subject: string;
  body: string;
}

export interface PhoneFormData {
  phone: string;
  label: string;
}

export interface SmsFormData {
  phone: string;
  message: string;
}

export interface VCardFormData {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  note: string;
}

export interface AllFormsData {
  url: UrlFormData;
  text: TextFormData;
  wifi: WifiFormData;
  email: EmailFormData;
  phone: PhoneFormData;
  sms: SmsFormData;
  vcard: VCardFormData;
}

export const INITIAL_FORMS_DATA: AllFormsData = {
  url: { url: '', label: '' },
  text: { text: '', label: '' },
  wifi: { ssid: '', password: '', encryption: 'WPA', hidden: false },
  email: { to: '', subject: '', body: '' },
  phone: { phone: '', label: '' },
  sms: { phone: '', message: '' },
  vcard: {
    firstName: '',
    lastName: '',
    organization: '',
    title: '',
    phone: '',
    email: '',
    website: '',
    street: '',
    city: '',
    state: '',
    zip: '',
    country: '',
    note: '',
  },
};

export interface QrHistoryEntry {
  id: string;
  type: QrType;
  label: string;
  displaySummary: string;
  payload: string;
  formSnapshot: Record<string, unknown>;
  secretOmitted?: boolean;
  customization: QrCustomization;
  createdAt: number;
}

export interface PayloadValidationResult {
  valid: boolean;
  payload: string;
  label: string;
  displaySummary: string;
  suggestedFileBase: string;
  errors: Record<string, string>;
  errorSummary?: string;
}
