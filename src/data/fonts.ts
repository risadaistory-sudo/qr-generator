export type FontCategory =
  | 'bengali'
  | 'sans-serif'
  | 'serif'
  | 'display'
  | 'handwriting'
  | 'script'
  | 'monospace'
  | 'decorative';

export interface FontEntry {
  name: string;
  category: FontCategory;
  /** Full CSS font-family stack used in Fabric.js and CSS previews. */
  value: string;
  /** Google Fonts CSS2 family parameter (undefined for system fonts). */
  googleSpec?: string;
  /** Supported numeric font weights. */
  weights: number[];
  /** True for Bengali Unicode fonts. */
  isBengali?: boolean;
  /** Optional preview label override. */
  sampleText?: string;
}

export const FONT_CATEGORIES: Array<{ id: FontCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'bengali', label: 'বাংলা Bengali' },
  { id: 'sans-serif', label: 'Sans-serif' },
  { id: 'serif', label: 'Serif' },
  { id: 'display', label: 'Display' },
  { id: 'handwriting', label: 'Handwriting' },
  { id: 'script', label: 'Script' },
  { id: 'monospace', label: 'Monospace' },
  { id: 'decorative', label: 'Decorative' },
];

export const FONT_WEIGHT_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 300, label: 'Light (300)' },
  { value: 400, label: 'Regular (400)' },
  { value: 500, label: 'Medium (500)' },
  { value: 600, label: 'SemiBold (600)' },
  { value: 700, label: 'Bold (700)' },
  { value: 800, label: 'ExtraBold (800)' },
  { value: 900, label: 'Black (900)' },
];

export const FONT_LIBRARY: FontEntry[] = [
  // Bengali Unicode Fonts (supports conjuncts / যুক্তাক্ষর & English fallback)
  {
    name: 'Noto Sans Bengali',
    category: 'bengali',
    value: '"Noto Sans Bengali", "Inter", sans-serif',
    googleSpec: 'Noto+Sans+Bengali:wght@400;500;600;700;800',
    weights: [400, 500, 600, 700, 800],
    isBengali: true,
    sampleText: 'বাংলা টেক্সট ১২৩ · Abc',
  },
  {
    name: 'Noto Serif Bengali',
    category: 'bengali',
    value: '"Noto Serif Bengali", Georgia, serif',
    googleSpec: 'Noto+Serif+Bengali:wght@400;500;600;700;800',
    weights: [400, 500, 600, 700, 800],
    isBengali: true,
    sampleText: 'বাংলা সেরিফ · Abc',
  },
  {
    name: 'Hind Siliguri',
    category: 'bengali',
    value: '"Hind Siliguri", "Inter", sans-serif',
    googleSpec: 'Hind+Siliguri:wght@300;400;500;600;700',
    weights: [300, 400, 500, 600, 700],
    isBengali: true,
    sampleText: 'হিন্দ শিলিগুড়ি · Abc',
  },
  {
    name: 'Baloo Da 2',
    category: 'bengali',
    value: '"Baloo Da 2", "Inter", sans-serif',
    googleSpec: 'Baloo+Da+2:wght@400;500;600;700;800',
    weights: [400, 500, 600, 700, 800],
    isBengali: true,
    sampleText: 'বালু দা ২ · Abc',
  },
  {
    name: 'Tiro Bangla',
    category: 'bengali',
    value: '"Tiro Bangla", Georgia, serif',
    googleSpec: 'Tiro+Bangla:ital@0;1',
    weights: [400],
    isBengali: true,
    sampleText: 'তিরো বাংলা · Abc',
  },
  {
    name: 'Anek Bangla',
    category: 'bengali',
    value: '"Anek Bangla", "Inter", sans-serif',
    googleSpec: 'Anek+Bangla:wght@400;500;600;700;800',
    weights: [400, 500, 600, 700, 800],
    isBengali: true,
    sampleText: 'অনেক বাংলা · Abc',
  },
  {
    name: 'Galada',
    category: 'bengali',
    value: '"Galada", "Noto Sans Bengali", cursive',
    googleSpec: 'Galada',
    weights: [400],
    isBengali: true,
    sampleText: 'গলাদা স্টাইল · Abc',
  },
  {
    name: 'Atma',
    category: 'bengali',
    value: '"Atma", "Noto Sans Bengali", cursive',
    googleSpec: 'Atma:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
    isBengali: true,
    sampleText: 'আত্মা হ্যান্ডরাইটিং · Abc',
  },
  {
    name: 'Mina',
    category: 'bengali',
    value: '"Mina", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Mina:wght@400;700',
    weights: [400, 700],
    isBengali: true,
    sampleText: 'মীনা বাংলা · Abc',
  },

  // Sans-serif Fonts
  {
    name: 'Inter',
    category: 'sans-serif',
    value: '"Inter", "Noto Sans Bengali", Helvetica, Arial, sans-serif',
    googleSpec: 'Inter:wght@300;400;500;600;700;800;900',
    weights: [300, 400, 500, 600, 700, 800, 900],
  },
  {
    name: 'Roboto',
    category: 'sans-serif',
    value: '"Roboto", "Noto Sans Bengali", Arial, sans-serif',
    googleSpec: 'Roboto:ital,wght@0,300;0,400;0,500;0,700;0,900;1,400;1,700',
    weights: [300, 400, 500, 700, 900],
  },
  {
    name: 'Open Sans',
    category: 'sans-serif',
    value: '"Open Sans", "Noto Sans Bengali", Arial, sans-serif',
    googleSpec: 'Open+Sans:ital,wght@0,300;0,400;0,600;0,700;0,800;1,400;1,700',
    weights: [300, 400, 600, 700, 800],
  },
  {
    name: 'Poppins',
    category: 'sans-serif',
    value: '"Poppins", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400',
    weights: [300, 400, 500, 600, 700, 800, 900],
  },
  {
    name: 'Montserrat',
    category: 'sans-serif',
    value: '"Montserrat", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400',
    weights: [300, 400, 500, 600, 700, 800, 900],
  },
  {
    name: 'Lato',
    category: 'sans-serif',
    value: '"Lato", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Lato:ital,wght@0,300;0,400;0,700;0,900;1,400;1,700',
    weights: [300, 400, 700, 900],
  },
  {
    name: 'Nunito',
    category: 'sans-serif',
    value: '"Nunito", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Nunito:ital,wght@0,400;0,600;0,700;0,800;1,400',
    weights: [400, 600, 700, 800],
  },
  {
    name: 'Raleway',
    category: 'sans-serif',
    value: '"Raleway", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Raleway:ital,wght@0,300;0,400;0,600;0,700;0,800;1,400',
    weights: [300, 400, 600, 700, 800],
  },
  {
    name: 'Work Sans',
    category: 'sans-serif',
    value: '"Work Sans", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Work+Sans:wght@400;500;600;700;800',
    weights: [400, 500, 600, 700, 800],
  },
  {
    name: 'DM Sans',
    category: 'sans-serif',
    value: '"DM Sans", "Noto Sans Bengali", sans-serif',
    googleSpec: 'DM+Sans:ital,wght@0,400;0,500;0,700;1,400',
    weights: [400, 500, 700],
  },
  {
    name: 'Plus Jakarta Sans',
    category: 'sans-serif',
    value: '"Plus Jakarta Sans", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Plus+Jakarta+Sans:wght@400;500;600;700;800',
    weights: [400, 500, 600, 700, 800],
  },
  {
    name: 'Arial',
    category: 'sans-serif',
    value: 'Arial, Helvetica, "Noto Sans Bengali", sans-serif',
    weights: [400, 700],
  },
  {
    name: 'Verdana',
    category: 'sans-serif',
    value: 'Verdana, Geneva, "Noto Sans Bengali", sans-serif',
    weights: [400, 700],
  },
  {
    name: 'Trebuchet MS',
    category: 'sans-serif',
    value: '"Trebuchet MS", Helvetica, "Noto Sans Bengali", sans-serif',
    weights: [400, 700],
  },

  // Serif Fonts
  {
    name: 'Playfair Display',
    category: 'serif',
    value: '"Playfair Display", "Noto Serif Bengali", Georgia, serif',
    googleSpec: 'Playfair+Display:ital,wght@0,400;0,600;0,700;0,800;1,400;1,700',
    weights: [400, 600, 700, 800],
  },
  {
    name: 'Lora',
    category: 'serif',
    value: '"Lora", "Noto Serif Bengali", Georgia, serif',
    googleSpec: 'Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Merriweather',
    category: 'serif',
    value: '"Merriweather", "Noto Serif Bengali", Georgia, serif',
    googleSpec: 'Merriweather:ital,wght@0,300;0,400;0,700;0,900;1,400',
    weights: [300, 400, 700, 900],
  },
  {
    name: 'Libre Baskerville',
    category: 'serif',
    value: '"Libre Baskerville", "Noto Serif Bengali", Georgia, serif',
    googleSpec: 'Libre+Baskerville:ital,wght@0,400;0,700;1,400',
    weights: [400, 700],
  },
  {
    name: 'PT Serif',
    category: 'serif',
    value: '"PT Serif", "Noto Serif Bengali", Georgia, serif',
    googleSpec: 'PT+Serif:ital,wght@0,400;0,700;1,400',
    weights: [400, 700],
  },
  {
    name: 'Cormorant Garamond',
    category: 'serif',
    value: '"Cormorant Garamond", "Noto Serif Bengali", Georgia, serif',
    googleSpec: 'Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Georgia',
    category: 'serif',
    value: 'Georgia, "Noto Serif Bengali", "Times New Roman", serif',
    weights: [400, 700],
  },
  {
    name: 'Times New Roman',
    category: 'serif',
    value: '"Times New Roman", Times, "Noto Serif Bengali", serif',
    weights: [400, 700],
  },

  // Display Fonts
  {
    name: 'Oswald',
    category: 'display',
    value: '"Oswald", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Oswald:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Bebas Neue',
    category: 'display',
    value: '"Bebas Neue", "Noto Sans Bengali", Impact, sans-serif',
    googleSpec: 'Bebas+Neue',
    weights: [400],
  },
  {
    name: 'Anton',
    category: 'display',
    value: '"Anton", "Noto Sans Bengali", Impact, sans-serif',
    googleSpec: 'Anton',
    weights: [400],
  },
  {
    name: 'Archivo Black',
    category: 'display',
    value: '"Archivo Black", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Archivo+Black',
    weights: [400],
  },
  {
    name: 'Righteous',
    category: 'display',
    value: '"Righteous", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Righteous',
    weights: [400],
  },
  {
    name: 'Bungee',
    category: 'display',
    value: '"Bungee", "Noto Sans Bengali", sans-serif',
    googleSpec: 'Bungee',
    weights: [400],
  },
  {
    name: 'Impact',
    category: 'display',
    value: 'Impact, "Arial Black", "Noto Sans Bengali", sans-serif',
    weights: [400, 700],
  },

  // Handwriting Fonts
  {
    name: 'Caveat',
    category: 'handwriting',
    value: '"Caveat", "Atma", cursive',
    googleSpec: 'Caveat:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Shadows Into Light',
    category: 'handwriting',
    value: '"Shadows Into Light", "Atma", cursive',
    googleSpec: 'Shadows+Into+Light',
    weights: [400],
  },
  {
    name: 'Patrick Hand',
    category: 'handwriting',
    value: '"Patrick Hand", "Atma", cursive',
    googleSpec: 'Patrick+Hand',
    weights: [400],
  },
  {
    name: 'Indie Flower',
    category: 'handwriting',
    value: '"Indie Flower", "Atma", cursive',
    googleSpec: 'Indie+Flower',
    weights: [400],
  },
  {
    name: 'Kalam',
    category: 'handwriting',
    value: '"Kalam", "Atma", cursive',
    googleSpec: 'Kalam:wght@300;400;700',
    weights: [300, 400, 700],
  },
  {
    name: 'Architects Daughter',
    category: 'handwriting',
    value: '"Architects Daughter", "Atma", cursive',
    googleSpec: 'Architects+Daughter',
    weights: [400],
  },

  // Script Fonts
  {
    name: 'Pacifico',
    category: 'script',
    value: '"Pacifico", "Galada", cursive',
    googleSpec: 'Pacifico',
    weights: [400],
  },
  {
    name: 'Dancing Script',
    category: 'script',
    value: '"Dancing Script", "Galada", cursive',
    googleSpec: 'Dancing+Script:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Great Vibes',
    category: 'script',
    value: '"Great Vibes", "Galada", cursive',
    googleSpec: 'Great+Vibes',
    weights: [400],
  },
  {
    name: 'Satisfy',
    category: 'script',
    value: '"Satisfy", "Galada", cursive',
    googleSpec: 'Satisfy',
    weights: [400],
  },
  {
    name: 'Lobster',
    category: 'script',
    value: '"Lobster", "Galada", cursive',
    googleSpec: 'Lobster',
    weights: [400],
  },
  {
    name: 'Sacramento',
    category: 'script',
    value: '"Sacramento", "Galada", cursive',
    googleSpec: 'Sacramento',
    weights: [400],
  },
  {
    name: 'Allura',
    category: 'script',
    value: '"Allura", "Galada", cursive',
    googleSpec: 'Allura',
    weights: [400],
  },

  // Monospace Fonts
  {
    name: 'JetBrains Mono',
    category: 'monospace',
    value: '"JetBrains Mono", "Noto Sans Bengali", monospace',
    googleSpec: 'JetBrains+Mono:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Fira Code',
    category: 'monospace',
    value: '"Fira Code", "Noto Sans Bengali", monospace',
    googleSpec: 'Fira+Code:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Source Code Pro',
    category: 'monospace',
    value: '"Source Code Pro", "Noto Sans Bengali", monospace',
    googleSpec: 'Source+Code+Pro:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'IBM Plex Mono',
    category: 'monospace',
    value: '"IBM Plex Mono", "Noto Sans Bengali", monospace',
    googleSpec: 'IBM+Plex+Mono:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Roboto Mono',
    category: 'monospace',
    value: '"Roboto Mono", "Noto Sans Bengali", monospace',
    googleSpec: 'Roboto+Mono:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Courier New',
    category: 'monospace',
    value: '"Courier New", Courier, "Noto Sans Bengali", monospace',
    weights: [400, 700],
  },

  // Decorative Fonts
  {
    name: 'Cinzel Decorative',
    category: 'decorative',
    value: '"Cinzel Decorative", "Noto Serif Bengali", serif',
    googleSpec: 'Cinzel+Decorative:wght@400;700;900',
    weights: [400, 700, 900],
  },
  {
    name: 'Abril Fatface',
    category: 'decorative',
    value: '"Abril Fatface", "Noto Serif Bengali", serif',
    googleSpec: 'Abril+Fatface',
    weights: [400],
  },
  {
    name: 'Fredoka',
    category: 'decorative',
    value: '"Fredoka", "Baloo Da 2", sans-serif',
    googleSpec: 'Fredoka:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
  },
  {
    name: 'Permanent Marker',
    category: 'decorative',
    value: '"Permanent Marker", "Atma", cursive',
    googleSpec: 'Permanent+Marker',
    weights: [400],
  },
  {
    name: 'Monoton',
    category: 'decorative',
    value: '"Monoton", sans-serif',
    googleSpec: 'Monoton',
    weights: [400],
  },
  {
    name: 'Alfa Slab One',
    category: 'decorative',
    value: '"Alfa Slab One", "Noto Serif Bengali", serif',
    googleSpec: 'Alfa+Slab+One',
    weights: [400],
  },
];

export const DEFAULT_FONT_ENTRY = FONT_LIBRARY.find((f) => f.name === 'Inter') || FONT_LIBRARY[0];

/** Resolves a FontEntry from a CSS font-family string or exact font name. */
export function findFontEntry(fontFamilyValue?: string): FontEntry | undefined {
  if (!fontFamilyValue) return undefined;
  const trimmed = fontFamilyValue.trim();
  const exact = FONT_LIBRARY.find((f) => f.value === trimmed || f.name.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  const first = trimmed.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
  return FONT_LIBRARY.find((f) => f.name.toLowerCase() === first);
}

/** Detects if a string contains Bengali Unicode characters (U+0980..U+09FF). */
export function containsBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}
