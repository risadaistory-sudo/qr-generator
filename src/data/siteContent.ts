import { PageRoute, QrType } from '../types/qr';

export interface QrToolMeta {
  type: QrType;
  label: string;
  shortLabel: string;
  description: string;
  example: string;
}

export const QR_TOOLS: QrToolMeta[] = [
  {
    type: 'url',
    label: 'Universal URL',
    shortLabel: 'Universal URL',
    description: 'Encode any valid HTTP or HTTPS link worldwide.',
    example: 'https://example.com',
  },
  {
    type: 'text',
    label: 'Plain Text',
    shortLabel: 'Text',
    description: 'Encode notes, codes, or instructions offline.',
    example: 'Plain text note',
  },
  {
    type: 'wifi',
    label: 'Wi-Fi Network',
    shortLabel: 'Wi-Fi',
    description: 'Share network credentials for instant login.',
    example: 'WPA / WEP / Open',
  },
  {
    type: 'email',
    label: 'Email',
    shortLabel: 'Email',
    description: 'Open a draft with recipient and subject.',
    example: 'mailto:address',
  },
  {
    type: 'phone',
    label: 'Phone Number',
    shortLabel: 'Phone',
    description: 'Dial a business or support number directly.',
    example: '+1 555 019 2834',
  },
  {
    type: 'sms',
    label: 'SMS Message',
    shortLabel: 'SMS',
    description: 'Start a text message with number and body.',
    example: 'SMSTO:number',
  },
  {
    type: 'vcard',
    label: 'Contact / vCard',
    shortLabel: 'vCard',
    description: 'Save contact details straight to a phone.',
    example: 'vCard 3.0',
  },
];

export const QR_TYPE_LABEL_MAP: Record<QrType, string> = {
  url: 'Universal URL',
  text: 'Plain Text',
  wifi: 'Wi-Fi',
  email: 'Email',
  phone: 'Phone',
  sms: 'SMS',
  vcard: 'vCard',
};

export const FG_COLOR_PRESETS = [
  { name: 'Dark Navy', hex: '#172033' },
  { name: 'Classic Black', hex: '#000000' },
  { name: 'Deep Blue', hex: '#2563EB' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Deep Teal', hex: '#0F766E' },
  { name: 'Burgundy', hex: '#9F1239' },
];

export const BG_COLOR_PRESETS = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Soft Neutral', hex: '#F8FAFC' },
  { name: 'Cool Blue Tint', hex: '#EFF6FF' },
  { name: 'Indigo Tint', hex: '#EEF2FF' },
  { name: 'Warm Paper', hex: '#FEFCE8' },
];

export const SIZE_OPTIONS = [
  { value: 512, label: '512 × 512 px', note: 'Standard' },
  { value: 1024, label: '1024 × 1024 px', note: 'High Quality' },
  { value: 2048, label: '2048 × 2048 px', note: 'Very High Quality' },
  { value: 4096, label: '4096 × 4096 px', note: 'Ultra High Quality' },
];

export const ECC_OPTIONS: Array<{
  value: 'L' | 'M' | 'Q' | 'H';
  label: string;
  recovery: string;
}> = [
  { value: 'L', label: 'Low (L)', recovery: '7% recovery · simplest pattern' },
  { value: 'M', label: 'Medium (M)', recovery: '15% recovery · recommended default' },
  { value: 'Q', label: 'Quartile (Q)', recovery: '25% recovery · durable print' },
  { value: 'H', label: 'High (H)', recovery: '30% recovery · best with center logo' },
];

export const MODULE_STYLE_OPTIONS: Array<{
  value: 'square' | 'rounded' | 'dots' | 'modern';
  label: string;
  note: string;
}> = [
  { value: 'square', label: 'Classic Square', note: 'Sharp modules' },
  { value: 'rounded', label: 'Rounded', note: 'Smooth corners' },
  { value: 'dots', label: 'Dot Style', note: 'Circular cells' },
  { value: 'modern', label: 'Modern Custom', note: 'Geometric cut' },
];

export const FINDER_STYLE_OPTIONS: Array<{
  value: 'auto' | 'square' | 'rounded' | 'circle' | 'leaf';
  label: string;
}> = [
  { value: 'auto', label: 'Match style' },
  { value: 'square', label: 'Square eyes' },
  { value: 'rounded', label: 'Rounded eyes' },
  { value: 'circle', label: 'Circular eyes' },
  { value: 'leaf', label: 'Leaf eyes' },
];

export interface FaqItem {
  id: string;
  category: 'General' | 'Privacy' | 'Customization' | 'Printing';
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'free',
    category: 'General',
    question: 'Is QR Generator completely free with no sign-up?',
    answer:
      'Yes. All seven generators, color and size customization controls, on-device history, and high-resolution PNG (up to 4096 px), SVG, and PDF downloads are completely free. There are no accounts, paywalls, watermarks, or hidden scan caps.',
  },
  {
    id: 'expire',
    category: 'General',
    question: 'Do generated QR codes expire or stop working?',
    answer:
      'No. Every QR code created here is a static code, meaning your website URL, Wi-Fi details, or contact card is encoded directly inside the square pattern. It does not depend on any redirect server and remains scannable indefinitely.',
  },
  {
    id: 'privacy-wifi',
    category: 'Privacy',
    question: 'Are my Wi-Fi passwords or contact details sent to a server?',
    answer:
      'No. QR encoding runs entirely inside your web browser using JavaScript. Your Wi-Fi credentials, phone numbers, emails, and vCard details never leave your device, and you can choose to keep Wi-Fi passwords out of local history when saving.',
  },
  {
    id: 'history-storage',
    category: 'Privacy',
    question: 'Where is my QR code history stored?',
    answer:
      'Your history is saved locally in your browser via localStorage so you can quickly reopen or re-download past codes on the same device. You can delete individual entries or clear everything at any time.',
  },
  {
    id: 'colors-scan',
    category: 'Customization',
    question: 'Will colored QR codes still scan on iPhones and Android phones?',
    answer:
      'Yes, as long as the foreground pattern stays noticeably darker than the background. Our tool automatically checks the contrast ratio between your selected colors and warns you before downloading if contrast is too low for smartphone cameras.',
  },
  {
    id: 'png-vs-svg',
    category: 'Printing',
    question: 'Should I download PNG, SVG, or PDF?',
    answer:
      'Choose PNG (up to 4096 × 4096 px) for presentations, social posts, emails, documents, and everyday printing. Choose SVG for graphic design, packaging, signs, and large banners because vectors scale cleanly without blurring. Choose PDF for ready-to-print A4, A5, A3, Letter, or custom page layouts.',
  },
  {
    id: 'quiet-zone',
    category: 'Printing',
    question: 'What does the Quiet Zone (Margin) setting do?',
    answer:
      'The quiet zone is the clean border surrounding the QR code modules. Camera scanners rely on this empty frame to detect the code against busy backgrounds. Keeping at least 2 to 4 modules of margin improves scan speed on paper and screens.',
  },
  {
    id: 'ecc',
    category: 'Customization',
    question: 'Which Error Correction level should I choose?',
    answer:
      'Medium (M, 15% recovery) works best for most websites, business cards, and screens. Choose Quartile (Q) or High (H) if your code will be printed on outdoor stickers, shipping labels, or surfaces prone to slight scuffs or folds.',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    number: '01.',
    title: 'Choose a QR Code Type',
    description:
      'Select from Website URL, Plain Text, Wi-Fi, Email, Phone Number, SMS, or Contact vCard. Each form guides you with clear inputs and real-time validation.',
  },
  {
    number: '02.',
    title: 'Customize Colors & Resolution',
    description:
      'Pick brand-friendly foreground and background colors, confirm camera readability with the live contrast checker, and adjust output size, quiet zone, and error correction.',
  },
  {
    number: '03.',
    title: 'Download PNG, SVG, or PDF',
    description:
      'Preview your crisp code immediately and download it as a high-resolution PNG (up to 4096 px), scalable SVG, or print-ready PDF with a clean filename—ready for web, menus, signs, or business cards.',
  },
];

export const PAGE_SEO: Record<PageRoute, { title: string; description: string }> = {
  '/': {
    title: 'QR Generator – Create Free Custom QR Codes Instantly',
    description:
      'Create free, scannable QR codes in your browser for URLs, Wi-Fi, text, email, phone, SMS, and vCard contacts. Download PNG (up to 4096px), SVG, or PDF.',
  },
  '/about': {
    title: 'About Us – QR Generator',
    description:
      'Learn why QR Generator builds fast, privacy-first, completely free QR code creation tools that run entirely inside your web browser without registration.',
  },
  '/contact': {
    title: 'Contact Us – QR Generator',
    description:
      'Get in touch with the QR Generator team for questions, accessibility feedback, bug reports, or feature requests.',
  },
  '/privacy': {
    title: 'Privacy Policy – QR Generator',
    description:
      'Read how QR Generator protects your privacy with 100% local browser-based QR generation, zero external data uploads, and device-only localStorage history.',
  },
  '/terms': {
    title: 'Terms and Conditions – QR Generator',
    description:
      'Review the straightforward terms and conditions governing the free use of QR Generator web tools and downloaded QR code assets.',
  },
  '/faq': {
    title: 'Frequently Asked Questions – QR Generator',
    description:
      'Find answers about free static QR codes, Wi-Fi privacy, camera scannability, color contrast, PNG, SVG, and PDF printing, and local history management.',
  },
  '/history': {
    title: 'History – QR Generator',
    description:
      'View, reload, filter, download, and manage the QR codes saved locally on your device in browser storage.',
  },
};
