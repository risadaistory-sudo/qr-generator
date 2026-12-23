import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import {
  containsBengali,
  findFontEntry,
  FONT_CATEGORIES,
  FONT_LIBRARY,
  FontCategory,
  FontEntry,
} from '../data/fonts';
import { ensureFontLoaded, preloadFontPreviewBatch } from '../lib/fontLoader';

interface FontPickerProps {
  value: string;
  previewText?: string;
  onSelect: (entry: FontEntry) => Promise<void> | void;
}

export function FontPicker({ value, previewText, onSelect }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FontCategory | 'all'>('all');
  const [loadingFont, setLoadingFont] = useState<string | null>(null);

  const currentEntry = useMemo(() => findFontEntry(value), [value]);

  const filteredFonts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FONT_LIBRARY.filter((font) => {
      const catMatch = category === 'all' || font.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        font.name.toLowerCase().includes(q) ||
        font.category.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  // If user's text contains Bengali, automatically surface Bengali previews first
  useEffect(() => {
    if (open && previewText && containsBengali(previewText) && category === 'all' && !search) {
      setCategory('bengali');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Batch-load Google Font stylesheets for the visible filtered fonts so every live preview renders genuinely
  useEffect(() => {
    if (!open) return;
    void preloadFontPreviewBatch(filteredFonts.slice(0, 36));
  }, [open, filteredFonts]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const handleChoose = async (entry: FontEntry) => {
    setLoadingFont(entry.name);
    try {
      await ensureFontLoaded(entry, entry.weights.includes(400) ? 400 : entry.weights[0], previewText);
      await onSelect(entry);
    } finally {
      setLoadingFont(null);
      setOpen(false);
    }
  };

  const getLiveSample = (font: FontEntry): string => {
    const userSnippet = (previewText || '').replace(/\s+/g, ' ').trim();
    if (userSnippet) {
      if (font.isBengali && !containsBengali(userSnippet)) {
        return `${font.sampleText || 'বাংলা টেক্সট'} · ${userSnippet.slice(0, 14)}`;
      }
      return userSnippet.slice(0, 26);
    }
    return font.sampleText || 'Abc 123 · Quick Design';
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="w-full h-10 px-2.5 flex items-center justify-between gap-2 bg-white border border-[#E2E8F0] hover:border-[#2563EB] rounded-md text-left transition-colors cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div
            className="text-[13.5px] leading-tight text-[#172033] truncate"
            style={{ fontFamily: value }}
          >
            {currentEntry?.name || value.split(',')[0].replace(/['"]/g, '')}
          </div>
          <div className="text-[10px] text-[#64748B] capitalize leading-tight">
            {currentEntry?.category || 'Custom'}
          </div>
        </div>
        <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" strokeWidth={1.75} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] bg-[#172033]/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose Font"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg h-[82vh] sm:h-[78vh] bg-white rounded-t-2xl sm:rounded-xl border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-sm font-semibold text-[#172033]">
                  Font Library ({FONT_LIBRARY.length} Fonts)
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  English &amp; বাংলা Unicode · Live preview
                </p>
              </div>
              <button
                type="button"
                aria-label="Close font picker"
                onClick={() => setOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Search Input */}
            <div className="px-4 pt-3 pb-2 shrink-0 space-y-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search fonts by name (e.g., Poppins, Pacifico, Bengali)..."
                  className="w-full h-9 pl-9 pr-8 text-xs text-[#172033] bg-white border border-[#E2E8F0] rounded-md placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#172033] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              {/* Category Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {FONT_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`h-7 px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors border cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Live Font Preview List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
              {filteredFonts.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  No fonts matched &ldquo;{search}&rdquo;. Try another keyword or category.
                </div>
              ) : (
                filteredFonts.map((font) => {
                  const isSelected = currentEntry?.name === font.name;
                  const isLoading = loadingFont === font.name;
                  return (
                    <button
                      key={font.name}
                      type="button"
                      onClick={() => void handleChoose(font)}
                      className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFF6FF]/70'
                          : 'bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-[#64748B]">
                            {font.name}
                          </span>
                          <span className="text-[10px] text-[#64748B] capitalize">
                            {font.isBengali ? 'বাংলা Unicode' : font.category}
                          </span>
                        </div>
                        <div
                          className="text-[19px] leading-snug text-[#172033] truncate"
                          style={{
                            fontFamily: font.value,
                            fontWeight: font.weights.includes(400) ? 400 : font.weights[0],
                          }}
                        >
                          {getLiveSample(font)}
                        </div>
                      </div>
                      <div className="shrink-0 w-5 h-5 flex items-center justify-center">
                        {isLoading ? (
                          <Loader2 className="w-4 h-4 text-[#2563EB] animate-spin" />
                        ) : isSelected ? (
                          <Check className="w-4 h-4 text-[#2563EB]" strokeWidth={2.25} />
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
