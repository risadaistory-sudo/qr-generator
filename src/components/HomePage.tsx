import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Download,
  FileCode2,
  Globe,
  HardDrive,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import {
  AllFormsData,
  PageRoute,
  QrCustomization,
  QrHistoryEntry,
  QrType,
} from '../types/qr';
import { SharedDesignDocument } from '../types/editor';
import { FAQ_ITEMS, HOW_IT_WORKS_STEPS, QR_TOOLS } from '../data/siteContent';
import { QrGeneratorTool, TOOL_ICONS } from './QrGeneratorTool';
import { HistorySection } from './HistorySection';

interface HomePageProps {
  activeType: QrType;
  onChangeType: (type: QrType) => void;
  forms: AllFormsData;
  onUpdateForm: <K extends QrType>(type: K, next: Partial<AllFormsData[K]>) => void;
  customization: QrCustomization;
  onChangeCustomization: (next: QrCustomization) => void;
  history: QrHistoryEntry[];
  onSaveToHistory: (params: {
    type: QrType;
    label: string;
    displaySummary: string;
    payload: string;
    omitWifiSecret: boolean;
    customization: QrCustomization;
    formSnapshot: Record<string, unknown>;
  }) => void;
  onLoadHistoryEntry: (entry: QrHistoryEntry) => void;
  onDeleteHistoryEntry: (id: string) => void;
  onClearHistory: () => void;
  onNavigate: (route: PageRoute, hash?: string) => void;
  onSelectToolAndScroll: (type: QrType) => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
  onOpenStudio: () => void;
  designDoc: SharedDesignDocument;
  onChangeDesignDoc: (next: SharedDesignDocument) => void;
  onResetDesignDoc: () => void;
  resultTriggerKey?: number;
}

const PRODUCT_FEATURES = [
  {
    icon: Globe,
    title: 'Works with any valid URL',
    description:
      'Encode links from any country, domain, app, payment service, map, or social network without restrictions.',
  },
  {
    icon: ShieldCheck,
    title: 'Client-side privacy',
    description:
      'All encoding happens inside your browser. Links, Wi-Fi passwords, and contacts never leave your device.',
  },
  {
    icon: FileCode2,
    title: 'PNG, SVG, and PDF exports',
    description:
      'Export crisp PNG files up to 4096px, scalable SVG vectors for design tools, or print-ready PDF pages.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Styles & center logos',
    description:
      'Customize colors, scan-safe module styles, quiet-zone margin, error correction, and optional center logo.',
  },
  {
    icon: Smartphone,
    title: 'Scan contrast check',
    description:
      'Real-time contrast monitoring flags low-contrast color combinations before you print or share.',
  },
  {
    icon: HardDrive,
    title: 'Device-local history',
    description:
      'Recent codes are saved in browser localStorage so you can reload, re-download, or delete entries anytime.',
  },
];

export function HomePage({
  activeType,
  onChangeType,
  forms,
  onUpdateForm,
  customization,
  onChangeCustomization,
  history,
  onSaveToHistory,
  onLoadHistoryEntry,
  onDeleteHistoryEntry,
  onClearHistory,
  onNavigate,
  onSelectToolAndScroll,
  onNotify,
  onOpenStudio,
  designDoc,
  onChangeDesignDoc,
  onResetDesignDoc,
  resultTriggerKey,
}: HomePageProps) {
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0]?.id ?? '');

  // Keep all non-URL QR generator tools cleanly accessible in dedicated separate cards below.
  const otherTools = QR_TOOLS.filter((tool) => tool.type !== 'url');

  return (
    <div className="w-full bg-[#F8FAFC]">
      {/* Primary Feature: Compact Centered QR Code Generator */}
      <section
        id="generator"
        aria-label="Universal QR Code Generator"
        className="max-w-3xl mx-auto px-3 sm:px-6 pt-3 pb-4 sm:pt-5 sm:pb-6 scroll-mt-16"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 mb-2.5">
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold tracking-[-0.025em] text-[#172033] leading-tight">
              Universal QR Code Generator
            </h1>
            <p className="mt-0.5 text-xs sm:text-[13.5px] text-[#64748B] leading-snug">
              Enter any link or content to create a scannable QR code in seconds.
            </p>
          </div>
          <p className="text-[11px] text-[#64748B] whitespace-nowrap shrink-0">
            Free · Private · PNG, SVG &amp; PDF
          </p>
        </div>

        <QrGeneratorTool
          activeType={activeType}
          onChangeType={onChangeType}
          forms={forms}
          onUpdateForm={onUpdateForm}
          customization={customization}
          onChangeCustomization={onChangeCustomization}
          onSaveToHistory={onSaveToHistory}
          onNotify={onNotify}
          onOpenStudio={onOpenStudio}
          designDoc={designDoc}
          onChangeDesignDoc={onChangeDesignDoc}
          onResetDesignDoc={onResetDesignDoc}
          resultTriggerKey={resultTriggerKey}
        />
      </section>

      {/* Other QR Generation Tools (compact 2-col mobile, 3-col desktop) */}
      <section
        id="tools"
        aria-labelledby="tools-heading"
        className="border-t border-[#E2E8F0] bg-white py-5 sm:py-6 scroll-mt-16"
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div>
              <h2
                id="tools-heading"
                className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-[#172033]"
              >
                Other QR Code Tools
              </h2>
              <p className="text-xs text-[#64748B]">
                Choose a specialized generator for text, Wi-Fi, contacts, or messaging.
              </p>
            </div>
            {activeType !== 'url' && (
              <button
                type="button"
                onClick={() => onSelectToolAndScroll('url')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>URL QR</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
            {otherTools.map((tool) => {
              const Icon = TOOL_ICONS[tool.type];
              const isSelected = activeType === tool.type;
              return (
                <button
                  key={tool.type}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectToolAndScroll(tool.type)}
                  className={`group text-left p-2.5 sm:p-3 rounded-lg border transition-colors flex flex-col justify-start h-full cursor-pointer ${
                    isSelected
                      ? 'bg-[#EFF6FF]/50 border-[#2563EB] ring-1 ring-[#2563EB]/20'
                      : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div
                      className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#4F46E5] group-hover:border-[#CBD5E1]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </div>
                    <h3
                      className={`text-[12.5px] sm:text-[13px] font-semibold leading-tight ${
                        isSelected ? 'text-[#2563EB]' : 'text-[#172033]'
                      }`}
                    >
                      {tool.label}
                    </h3>
                  </div>
                  <p className="text-[11px] sm:text-[11.5px] text-[#64748B] leading-snug line-clamp-2">
                    {tool.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Device History */}
      <section
        id="history"
        aria-labelledby="history-heading"
        className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-7 sm:py-9 scroll-mt-16"
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6 space-y-3.5">
          <div>
            <h2
              id="history-heading"
              className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-[#172033]"
            >
              Recent History
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Saved locally in this browser via localStorage. Nothing is uploaded to a server.
            </p>
          </div>

          <HistorySection
            entries={history}
            onLoadEntry={onLoadHistoryEntry}
            onDeleteEntry={onDeleteHistoryEntry}
            onClearAll={onClearHistory}
            onNotify={onNotify}
            limit={5}
            showFilters={history.length > 0}
            onViewAll={() => onNavigate('/history')}
          />
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="border-t border-[#E2E8F0] bg-white py-7 sm:py-9"
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6 space-y-4">
          <div className="max-w-xl">
            <h2
              id="how-heading"
              className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-[#172033]"
            >
              How It Works
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Three steps from any link to a scannable, print-ready file.
            </p>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {HOW_IT_WORKS_STEPS.map((step, idx) => (
              <li
                key={step.number}
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5 space-y-1.5"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#EFF6FF] text-[#2563EB] font-mono text-[11px] font-medium tabular-nums">
                  {idx + 1}
                </span>
                <h3 className="text-[13px] font-semibold text-[#172033]">{step.title}</h3>
                <p className="text-xs text-[#64748B] leading-snug">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Capabilities / Features Grid */}
      <section
        id="features"
        aria-labelledby="features-heading"
        className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-7 sm:py-9"
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6 space-y-4">
          <div className="max-w-xl">
            <h2
              id="features-heading"
              className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-[#172033]"
            >
              Built for Universal Compatibility
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              No country locks, no redirect servers, no expiration dates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {PRODUCT_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-3.5 rounded-lg bg-white border border-[#E2E8F0] flex flex-col gap-1.5 h-full"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#2563EB] shrink-0">
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                    <h3 className="text-[13px] font-semibold text-[#172033] leading-tight">
                      {feat.title}
                    </h3>
                  </div>
                  <p className="text-xs text-[#64748B] leading-snug">{feat.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-[#E2E8F0] bg-white py-7 sm:py-9"
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6">
          <div className="flex items-center justify-between gap-3 mb-3.5">
            <div>
              <h2
                id="faq-heading"
                className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-[#172033]"
              >
                Frequently Asked Questions
              </h2>
              <p className="text-xs text-[#64748B]">
                Answers on privacy, scan quality, file formats, and storage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/faq')}
              className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View all FAQs
            </button>
          </div>

          <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
            {FAQ_ITEMS.slice(0, 6).map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-[13px] font-medium text-[#172033]">{item.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[#2563EB]' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3 text-xs text-[#64748B] leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet final action bar */}
      <section className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-5">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-[#172033]">
              Ready to encode a link?
            </p>
            <p className="text-xs text-[#64748B]">
              Paste any valid URL above to download high-resolution PNG, SVG, or PDF files free.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectToolAndScroll('url')}
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Open Generator</span>
          </button>
        </div>
      </section>
    </div>
  );
}
