import { QR_TOOLS } from '../data/siteContent';
import { PageRoute, QrType } from '../types/qr';
import { QrLogo } from './QrLogo';

interface FooterProps {
  onNavigate: (route: PageRoute, hash?: string) => void;
  onSelectTool: (type: QrType) => void;
}

export function Footer({ onNavigate, onSelectTool }: FooterProps) {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, route: PageRoute, hash?: string) => {
    e.preventDefault();
    onNavigate(route, hash);
  };

  return (
    <footer className="bg-white border-t border-[#E2E8F0] mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Brand summary */}
          <div className="md:col-span-5 space-y-3">
            <a
              href="/"
              onClick={(e) => handleNav(e, '/')}
              className="inline-flex items-center gap-2 text-[#172033]"
            >
              <QrLogo className="w-6 h-6" />
              <span className="font-semibold text-[15px] tracking-[-0.015em]">QR Generator</span>
            </a>
            <p className="text-[13.5px] text-[#64748B] leading-relaxed max-w-sm">
              Create QR Codes Easily, Instantly &amp; Free. Generate permanent static QR codes
              directly in your browser with zero registration or external uploads.
            </p>
            <p className="text-xs text-[#64748B]">
              Client-side encoding · PNG, SVG &amp; PDF export · Device-local history
            </p>
          </div>

          {/* Generators */}
          <nav aria-label="QR Code Generators" className="md:col-span-3 space-y-2.5">
            <h2 className="text-[13px] font-semibold text-[#172033]">
              Generators
            </h2>
            <ul className="space-y-1.5">
              {QR_TOOLS.map((tool) => (
                <li key={tool.type}>
                  <button
                    type="button"
                    onClick={() => onSelectTool(tool.type)}
                    className="text-[13.5px] text-[#64748B] hover:text-[#2563EB] transition-colors cursor-pointer text-left"
                  >
                    {tool.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Resources */}
          <nav aria-label="Product links" className="md:col-span-2 space-y-2.5">
            <h2 className="text-[13px] font-semibold text-[#172033]">
              Product
            </h2>
            <ul className="space-y-1.5 text-[13.5px] text-[#64748B]">
              <li>
                <a href="/" onClick={(e) => handleNav(e, '/')} className="hover:text-[#2563EB] transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="/history" onClick={(e) => handleNav(e, '/history')} className="hover:text-[#2563EB] transition-colors">
                  History
                </a>
              </li>
              <li>
                <a href="/faq" onClick={(e) => handleNav(e, '/faq')} className="hover:text-[#2563EB] transition-colors">
                  FAQ
                </a>
              </li>
              <li>
                <a href="/about" onClick={(e) => handleNav(e, '/about')} className="hover:text-[#2563EB] transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => handleNav(e, '/contact')} className="hover:text-[#2563EB] transition-colors">
                  Contact Us
                </a>
              </li>
            </ul>
          </nav>

          {/* Legal */}
          <nav aria-label="Legal links" className="md:col-span-2 space-y-2.5">
            <h2 className="text-[13px] font-semibold text-[#172033]">
              Legal
            </h2>
            <ul className="space-y-1.5 text-[13.5px] text-[#64748B]">
              <li>
                <a href="/privacy" onClick={(e) => handleNav(e, '/privacy')} className="hover:text-[#2563EB] transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/terms" onClick={(e) => handleNav(e, '/terms')} className="hover:text-[#2563EB] transition-colors">
                  Terms &amp; Conditions
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-10 pt-5 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#64748B]">
          <p>© {new Date().getFullYear()} QR Generator. All encoding runs locally in your browser.</p>
          <p>Works with iOS, Android, tablet, and desktop scanners.</p>
        </div>
      </div>
    </footer>
  );
}
