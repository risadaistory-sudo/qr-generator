import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, AlertCircle } from 'lucide-react';
import {
  AllFormsData,
  DEFAULT_CUSTOMIZATION,
  INITIAL_FORMS_DATA,
  PageRoute,
  QrCustomization,
  QrHistoryEntry,
  QrType,
} from './types/qr';
import {
  createInitialSharedDesignDocument,
  SharedDesignDocument,
} from './types/editor';
import {
  addQrHistoryEntry,
  clearQrHistory,
  generateEntryId,
  loadQrHistory,
  removeQrHistoryEntry,
} from './lib/historyStorage';
import { buildAndValidatePayload } from './lib/qrPayload';
import { PAGE_SEO } from './data/siteContent';
import { buildLogoSvgDataUrl, findLogoById, resolveToneHex } from './data/logoLibrary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';

const FreeformEditorModal = lazy(() =>
  import('./components/FreeformEditorModal').then((m) => ({
    default: m.FreeformEditorModal,
  }))
);
import {
  AboutPage,
  ContactPage,
  FaqPage,
  HistoryPage,
  PrivacyPage,
  TermsPage,
} from './components/SubPages';

const VALID_ROUTES: PageRoute[] = [
  '/',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/faq',
  '/history',
];

function parseRouteFromPathname(pathname: string): PageRoute {
  const cleaned = pathname.length > 1 && pathname.endsWith('/')
    ? pathname.slice(0, -1)
    : pathname;
  return VALID_ROUTES.includes(cleaned as PageRoute) ? (cleaned as PageRoute) : '/';
}

interface ToastState {
  message: string;
  variant: 'success' | 'error' | 'info';
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() =>
    typeof window !== 'undefined' ? parseRouteFromPathname(window.location.pathname) : '/'
  );
  const [activeType, setActiveType] = useState<QrType>('url');
  const [forms, setForms] = useState<AllFormsData>(INITIAL_FORMS_DATA);
  const [customization, setCustomization] = useState<QrCustomization>({
    ...DEFAULT_CUSTOMIZATION,
  });
  const [history, setHistory] = useState<QrHistoryEntry[]>(() =>
    typeof window !== 'undefined' ? loadQrHistory() : []
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [resultTriggerKey, setResultTriggerKey] = useState(0);
  const [designDoc, setDesignDoc] = useState<SharedDesignDocument>(() =>
    createInitialSharedDesignDocument()
  );

  const handleResetDesignDoc = useCallback(() => {
    setDesignDoc(createInitialSharedDesignDocument());
  }, []);

  const activeValidation = useMemo(
    () => buildAndValidatePayload(activeType, forms),
    [activeType, forms]
  );

  const handleOpenStudio = useCallback(() => {
    if (!activeValidation.valid || !activeValidation.payload) {
      setToast({
        message: activeValidation.errorSummary || 'Enter a valid URL or QR content before opening Design Studio.',
        variant: 'error',
      });
      return;
    }
    setStudioOpen(true);
  }, [activeValidation]);

  const notify = useCallback(
    (message: string, variant: 'success' | 'error' | 'info' = 'info') => {
      setToast({ message, variant });
    },
    []
  );

  // Auto-dismiss toast after 3.2 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen to browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Update document SEO title & meta tags dynamically per route
  useEffect(() => {
    const meta = PAGE_SEO[route] || PAGE_SEO['/'];
    document.title = meta.title;

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', meta.title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', meta.description);

    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute('content', meta.title);

    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) twitterDesc.setAttribute('content', meta.description);
  }, [route]);

  const navigate = useCallback((targetRoute: PageRoute, hash?: string) => {
    const url = hash ? `${targetRoute === '/' ? '' : targetRoute}/#${hash}`.replace('//', '/') : targetRoute;
    if (window.location.pathname !== targetRoute) {
      window.history.pushState({}, '', targetRoute === '/' && hash ? `/#${hash}` : url);
    } else if (hash) {
      window.history.replaceState({}, '', `/#${hash}`);
    }
    setRoute(targetRoute);

    if (hash) {
      // Allow DOM to render home route before scrolling to anchor
      window.setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleUpdateForm = useCallback(
    <K extends QrType>(type: K, next: Partial<AllFormsData[K]>) => {
      setForms((prev) => ({
        ...prev,
        [type]: { ...prev[type], ...next },
      }));
    },
    []
  );

  const handleSelectToolAndScroll = useCallback(
    (type: QrType) => {
      setActiveType(type);
      navigate('/', 'generator');
    },
    [navigate]
  );

  const handleSaveToHistory = useCallback(
    (params: {
      type: QrType;
      label: string;
      displaySummary: string;
      payload: string;
      omitWifiSecret: boolean;
      customization: QrCustomization;
      formSnapshot: Record<string, unknown>;
    }) => {
      const entry: QrHistoryEntry = {
        id: generateEntryId(),
        type: params.type,
        label: params.label,
        displaySummary: params.displaySummary,
        payload: params.payload,
        secretOmitted: params.omitWifiSecret,
        formSnapshot: params.formSnapshot,
        customization: {
          ...params.customization,
          // Keep localStorage compact; do not persist uploaded base64 logo images.
          logoDataUrl: null,
          ...(params.customization.logoSource === 'upload'
            ? { logoId: null, logoLabel: null, logoSource: null }
            : {}),
        },
        createdAt: Date.now(),
      };
      setHistory((prev) => addQrHistoryEntry(prev, entry));
    },
    []
  );

  const handleLoadHistoryEntry = useCallback(
    (entry: QrHistoryEntry) => {
      setActiveType(entry.type);
      const savedLibEntry =
        entry.customization.logoSource === 'library'
          ? findLogoById(entry.customization.logoId)
          : undefined;
      const restoredLogoUrl = savedLibEntry
        ? buildLogoSvgDataUrl(
            savedLibEntry,
            resolveToneHex(entry.customization.logoTone, entry.customization.fgColor)
          )
        : null;
      setCustomization({
        ...DEFAULT_CUSTOMIZATION,
        ...entry.customization,
        logoDataUrl: restoredLogoUrl,
        ...(savedLibEntry
          ? {}
          : { logoId: null, logoLabel: null, logoSource: null }),
      });
      if (entry.formSnapshot && typeof entry.formSnapshot === 'object') {
        setForms((prev) => ({
          ...prev,
          [entry.type]: {
            ...INITIAL_FORMS_DATA[entry.type],
            ...entry.formSnapshot,
          },
        }));
      }
      // Reset any previous Studio canvas so the loaded history QR never shows a stale design preview.
      setDesignDoc(createInitialSharedDesignDocument());
      setResultTriggerKey((k) => k + 1);
      navigate('/', 'generator');
      notify(
        entry.secretOmitted
          ? `Loaded "${entry.label}". Re-enter your Wi-Fi password to preview.`
          : `Loaded "${entry.label}" into the generator.`,
        'info'
      );
    },
    [navigate, notify]
  );

  const handleDeleteHistoryEntry = useCallback(
    (id: string) => {
      setHistory((prev) => removeQrHistoryEntry(prev, id));
      notify('Removed entry from history.', 'info');
    },
    [notify]
  );

  const handleClearHistory = useCallback(() => {
    setHistory(clearQrHistory());
    notify('Cleared all saved QR history on this device.', 'info');
  }, [notify]);

  const renderPage = () => {
    switch (route) {
      case '/about':
        return <AboutPage onNavigate={navigate} />;
      case '/contact':
        return <ContactPage onNavigate={navigate} />;
      case '/privacy':
        return <PrivacyPage onNavigate={navigate} />;
      case '/terms':
        return <TermsPage onNavigate={navigate} />;
      case '/faq':
        return <FaqPage onNavigate={navigate} />;
      case '/history':
        return (
          <HistoryPage
            onNavigate={navigate}
            entries={history}
            onLoadEntry={handleLoadHistoryEntry}
            onDeleteEntry={handleDeleteHistoryEntry}
            onClearAll={handleClearHistory}
            onNotify={notify}
          />
        );
      case '/':
      default:
        return (
          <HomePage
            activeType={activeType}
            onChangeType={setActiveType}
            forms={forms}
            onUpdateForm={handleUpdateForm}
            customization={customization}
            onChangeCustomization={setCustomization}
            history={history}
            onSaveToHistory={handleSaveToHistory}
            onLoadHistoryEntry={handleLoadHistoryEntry}
            onDeleteHistoryEntry={handleDeleteHistoryEntry}
            onClearHistory={handleClearHistory}
            onNavigate={navigate}
            onSelectToolAndScroll={handleSelectToolAndScroll}
            onNotify={notify}
            onOpenStudio={handleOpenStudio}
            designDoc={designDoc}
            onChangeDesignDoc={setDesignDoc}
            onResetDesignDoc={handleResetDesignDoc}
            resultTriggerKey={resultTriggerKey}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#172033]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3.5 focus:py-2 focus:rounded-md focus:bg-[#2563EB] focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      <Header
        currentRoute={route}
        historyCount={history.length}
        onNavigate={navigate}
      />

      <main id="main-content" className="flex-1 w-full">
        {renderPage()}
      </main>

      <Footer onNavigate={navigate} onSelectTool={handleSelectToolAndScroll} />

      {studioOpen && (
        <Suspense
          fallback={
            <div
              role="status"
              aria-live="polite"
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] text-sm font-medium text-white"
            >
              Loading Design Studio…
            </div>
          }
        >
          <FreeformEditorModal
            open={studioOpen}
            onClose={() => setStudioOpen(false)}
            payload={activeValidation.valid ? activeValidation.payload : 'https://example.com'}
            fileBase={activeValidation.suggestedFileBase || 'qr-code'}
            customization={customization}
            onChangeCustomization={setCustomization}
            onNotify={notify}
            designDoc={designDoc}
            onChangeDesignDoc={setDesignDoc}
          />
        </Suspense>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-toast-in fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md flex items-center gap-2 px-3.5 py-2.5 rounded-lg shadow-md border text-[13px] font-medium ${
            toast.variant === 'success'
              ? 'bg-[#172033] text-white border-[#172033]'
              : toast.variant === 'error'
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-white text-[#172033] border-[#E2E8F0]'
          }`}
        >
          {toast.variant === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={1.75} />
          )}
          {toast.variant === 'error' && (
            <AlertCircle className="w-4 h-4 text-rose-100 shrink-0" strokeWidth={1.75} />
          )}
          {toast.variant === 'info' && (
            <Info className="w-4 h-4 text-[#2563EB] shrink-0" strokeWidth={1.75} />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
