import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { PageRoute } from '../types/qr';
import { QrLogo } from './QrLogo';

interface HeaderProps {
  currentRoute: PageRoute;
  historyCount: number;
  onNavigate: (route: PageRoute, hash?: string) => void;
}

export function Header({ currentRoute, historyCount, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [currentRoute]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    route: PageRoute,
    hash?: string
  ) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(route, hash);
  };

  const navItems: Array<{ label: string; route: PageRoute; hash?: string; active: boolean }> = [
    { label: 'Generator', route: '/', hash: 'generator', active: currentRoute === '/' },
    {
      label: historyCount > 0 ? `History (${historyCount})` : 'History',
      route: '/history',
      active: currentRoute === '/history',
    },
    { label: 'FAQ', route: '/faq', active: currentRoute === '/faq' },
    { label: 'About', route: '/about', active: currentRoute === '/about' },
    { label: 'Contact', route: '/contact', active: currentRoute === '/contact' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-[#E2E8F0]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
        {/* Brand mark */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="inline-flex items-center gap-2 text-[#172033] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
          aria-label="QR Generator Home"
        >
          <QrLogo className="w-7 h-7 shrink-0" />
          <span className="font-semibold text-[15px] tracking-[-0.015em] text-[#172033]">
            QR Generator
          </span>
        </a>

        {/* Primary navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-6 text-[13.5px] font-medium"
        >
          {navItems.map((item) => {
            const href = item.hash ? `/#${item.hash}` : item.route;
            return (
              <a
                key={item.label}
                href={href}
                onClick={(e) => handleLinkClick(e, item.route, item.hash)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  item.active
                    ? 'text-[#2563EB] font-medium'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                {item.label}
                {item.active && (
                  <span
                    className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#2563EB]"
                    aria-hidden="true"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Primary action + mobile toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/', 'generator')}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-1.5 text-[13px] font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Create QR Code
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#172033] hover:bg-[#F8FAFC] border border-transparent hover:border-[#E2E8F0] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" strokeWidth={1.75} />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden border-t border-[#E2E8F0] bg-white"
        >
          <nav
            aria-label="Mobile navigation"
            className="max-w-6xl mx-auto px-4 py-2.5 flex flex-col gap-0.5"
          >
            {navItems.map((item) => {
              const href = item.hash ? `/#${item.hash}` : item.route;
              return (
                <a
                  key={item.label}
                  href={href}
                  onClick={(e) => handleLinkClick(e, item.route, item.hash)}
                  className={`flex items-center min-h-[42px] px-3 rounded-md text-sm font-medium transition-colors ${
                    item.active
                      ? 'bg-[#EFF6FF] text-[#2563EB]'
                      : 'text-[#172033] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('/', 'generator');
              }}
              className="mt-2 w-full min-h-[42px] inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors cursor-pointer"
            >
              Create QR Code
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
