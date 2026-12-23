import { findFontEntry, FontEntry, FONT_LIBRARY } from '../data/fonts';

const loadedStylesheets = new Set<string>();
const loadedFontPromises = new Map<string, Promise<void>>();

/**
 * Injects a deduplicated Google Fonts CSS2 stylesheet link into <head> and
 * waits for its stylesheet to finish loading (resolves gracefully if offline).
 */
function injectGoogleFontLink(specs: string[], idSuffix: string): Promise<void> {
  if (typeof document === 'undefined' || specs.length === 0) return Promise.resolve();

  const uniqueSpecs = Array.from(new Set(specs)).filter((s) => !loadedStylesheets.has(s));
  if (uniqueSpecs.length === 0) return Promise.resolve();

  const href = `https://fonts.googleapis.com/css2?${uniqueSpecs
    .map((s) => `family=${s}`)
    .join('&')}&display=swap`;

  uniqueSpecs.forEach((s) => loadedStylesheets.add(s));

  return new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.qrFontBundle = idSuffix;

    const timeout = window.setTimeout(resolve, 4000);
    link.onload = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    link.onerror = () => {
      window.clearTimeout(timeout);
      // Remove from set so user can retry if network reconnects
      uniqueSpecs.forEach((s) => loadedStylesheets.delete(s));
      resolve();
    };
    document.head.appendChild(link);
  });
}

/**
 * Ensures a specific font (and optional weight/Bengali subset) is loaded in
 * document.fonts so Fabric.js measures and renders the genuine typeface.
 */
export async function ensureFontLoaded(
  fontOrFamily: FontEntry | string,
  weight: number | string = 400,
  sampleText?: string
): Promise<void> {
  if (typeof document === 'undefined') return;
  const entry = typeof fontOrFamily === 'string' ? findFontEntry(fontOrFamily) : fontOrFamily;
  if (!entry || !entry.googleSpec) return;

  const numWeight = weight === 'bold' ? 700 : weight === 'normal' ? 400 : Number(weight) || 400;
  const closestWeight = entry.weights.reduce((prev, curr) =>
    Math.abs(curr - numWeight) < Math.abs(prev - numWeight) ? curr : prev
  );
  const key = `${entry.name}:${closestWeight}:${entry.isBengali ? 'bn' : 'en'}`;
  const existing = loadedFontPromises.get(key);
  if (existing) return existing;

  const promise = (async () => {
    await injectGoogleFontLink([entry.googleSpec!], entry.name.replace(/\s+/g, '-').toLowerCase());
    if (document.fonts && document.fonts.load) {
      const testStr = entry.isBengali
        ? sampleText || 'বাংলা টেক্সট ১২৩ Abc'
        : sampleText || 'Abc 123';
      try {
        await Promise.race([
          document.fonts.load(`${closestWeight} 32px "${entry.name}"`, testStr),
          new Promise<void>((r) => window.setTimeout(r, 3500)),
        ]);
      } catch {
        // Ignore individual font load errors gracefully
      }
    }
  })();

  loadedFontPromises.set(key, promise);
  return promise;
}

/**
 * Loads a batch of fonts smoothly in one CSS2 request so live previews inside
 * the font picker render in their genuine typefaces without dozens of requests.
 */
export async function preloadFontPreviewBatch(entries: FontEntry[]): Promise<void> {
  const specs = entries
    .map((e) => e.googleSpec)
    .filter((s): s is string => typeof s === 'string' && s.length > 0 && !loadedStylesheets.has(s));

  if (specs.length === 0) return;

  // Chunk into batches of 12 so URLs stay short and reliable on mobile browsers
  for (let i = 0; i < specs.length; i += 12) {
    const chunk = specs.slice(i, i + 12);
    await injectGoogleFontLink(chunk, `preview-${i}`);
  }
}

/** Ensures all fonts used across a list of Fabric fontFamily strings are loaded before export. */
export async function ensureAllCanvasFontsLoaded(fontFamilies: string[]): Promise<void> {
  const unique = Array.from(new Set(fontFamilies.filter(Boolean)));
  await Promise.all(unique.map((fam) => ensureFontLoaded(fam)));
  // Always ensure Noto Sans Bengali is ready if any text contains Bengali characters
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((r) => window.setTimeout(r, 2500)),
    ]);
  }
}

/**
 * Injects Google Fonts @import rules into exported SVG markup so standalone SVG
 * viewers preserve the selected Google Fonts and Bengali Unicode typefaces.
 */
export function embedFontImportsInSvg(svgMarkup: string, fontFamilies: string[]): string {
  const specs = new Set<string>();
  for (const fam of fontFamilies) {
    const entry = findFontEntry(fam);
    if (entry?.googleSpec) specs.add(entry.googleSpec);
  }
  // Ensure Bengali fallback font is embedded if SVG text contains Bengali Unicode
  if (/[\u0980-\u09FF]/.test(svgMarkup)) {
    const notoBn = FONT_LIBRARY.find((f) => f.name === 'Noto Sans Bengali');
    if (notoBn?.googleSpec) specs.add(notoBn.googleSpec);
  }

  if (specs.size === 0) return svgMarkup;

  const url = `https://fonts.googleapis.com/css2?${Array.from(specs)
    .map((s) => `family=${s}`)
    .join('&amp;')}&amp;display=swap`;
  const styleTag = `<style type="text/css">@import url('${url}');</style>`;

  if (svgMarkup.includes('<defs>')) {
    return svgMarkup.replace('<defs>', `<defs>${styleTag}`);
  }
  return svgMarkup.replace(/(<svg[^>]*>)/, `$1<defs>${styleTag}</defs>`);
}
