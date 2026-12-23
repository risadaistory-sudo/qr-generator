import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Mail,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { PageRoute, QrHistoryEntry } from '../types/qr';
import { FAQ_ITEMS, FaqItem } from '../data/siteContent';
import { HistorySection } from './HistorySection';

interface BackLinkProps {
  onNavigate: (route: PageRoute, hash?: string) => void;
}

function BackToGenerator({ onNavigate }: BackLinkProps) {
  return (
    <button
      type="button"
      onClick={() => onNavigate('/', 'generator')}
      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors mb-5 cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
      <span>Back to Generator</span>
    </button>
  );
}

export function AboutPage({ onNavigate }: BackLinkProps) {
  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
      <div>
        <BackToGenerator onNavigate={onNavigate} />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#172033]">
          About QR Generator
        </h1>
        <p className="mt-2 text-[15px] text-[#64748B] leading-relaxed max-w-2xl">
          Create QR Codes Easily, Instantly &amp; Free—without user accounts, tracking redirects,
          or server uploads.
        </p>
      </div>

      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-4 text-sm sm:text-[15px] text-[#172033] leading-relaxed">
        <h2 className="text-base font-semibold text-[#172033]">Why we built this tool</h2>
        <p className="text-[#64748B]">
          Creating a QR code for a website link, guest Wi-Fi network, or digital business card
          should be straightforward. Many online services place basic PNG, SVG, or PDF downloads behind
          forced registrations, subscription walls, or temporary redirect links that expire after a
          trial period.
        </p>
        <p className="text-[#64748B]">
          QR Generator runs directly inside your browser using established QR encoding standards.
          Every generated file is a permanent static code with full color and resolution controls,
          contrast checking, and local device history.
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-lg border border-[#E2E8F0] bg-white space-y-1.5">
          <h3 className="text-sm font-semibold text-[#172033]">Privacy by design</h3>
          <p className="text-[13px] text-[#64748B] leading-relaxed">
            Inputs stay inside your browser tab. Wi-Fi passwords and vCard contact details are
            never sent to external servers.
          </p>
        </div>
        <div className="p-5 rounded-lg border border-[#E2E8F0] bg-white space-y-1.5">
          <h3 className="text-sm font-semibold text-[#172033]">Static &amp; permanent</h3>
          <p className="text-[13px] text-[#64748B] leading-relaxed">
            Data is encoded directly in the matrix pattern, so printed menus, labels, and signage
            keep working without expiration.
          </p>
        </div>
        <div className="p-5 rounded-lg border border-[#E2E8F0] bg-white space-y-1.5">
          <h3 className="text-sm font-semibold text-[#172033]">Cross-device ready</h3>
          <p className="text-[13px] text-[#64748B] leading-relaxed">
            Built for desktop, tablet, iOS, and Android browsers with clear contrast and keyboard
            navigation.
          </p>
        </div>
      </section>
    </article>
  );
}

export function ContactPage({ onNavigate }: BackLinkProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('General question');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (message.trim().length < 10) {
      nextErrors.message = 'Please enter a message of at least 10 characters.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      setSubmitted(true);
    }
  };

  const inputClass =
    'w-full h-10 px-3 text-sm text-[#172033] bg-white border border-[#E2E8F0] rounded-md placeholder:text-[#94A3B8] hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
      <BackToGenerator onNavigate={onNavigate} />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#172033]">
            Contact Us
          </h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Questions about QR formats, scanning compatibility, accessibility, or feedback? Prepare
            a message below.
          </p>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" strokeWidth={1.75} />
              <div>
                <p className="font-medium text-[#172033] text-[13px]">Email support</p>
                <a
                  href="mailto:support@qrgenerator.app"
                  className="text-[13px] text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
                >
                  support@qrgenerator.app
                </a>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#4F46E5] mt-0.5 shrink-0" strokeWidth={1.75} />
              <p className="text-xs text-[#64748B] leading-relaxed">
                Do not include sensitive Wi-Fi passwords or private credentials in support emails.
              </p>
            </div>
          </div>
        </div>

        <div className="md:col-span-7">
          {submitted ? (
            <div className="rounded-lg border border-emerald-200 bg-white p-6 space-y-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" strokeWidth={1.75} />
              <h2 className="text-base font-semibold text-[#172033]">Message ready to send</h2>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Thanks, {name.trim()}. Because QR Generator operates strictly in the browser with no
                backend collection server, use the button below to open this draft in your email
                application.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href={`mailto:support@qrgenerator.app?subject=${encodeURIComponent(
                    `[QR Generator] ${topic} from ${name.trim()}`
                  )}&body=${encodeURIComponent(
                    `Name: ${name.trim()}\nEmail: ${email.trim()}\nTopic: ${topic}\n\n${message.trim()}`
                  )}`}
                  className="h-10 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors"
                >
                  <Mail className="w-4 h-4" strokeWidth={1.75} />
                  <span>Open in Email App</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName('');
                    setEmail('');
                    setMessage('');
                  }}
                  className="h-10 inline-flex items-center justify-center px-4 text-sm font-medium text-[#172033] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-md transition-colors cursor-pointer"
                >
                  Write another message
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4"
            >
              <div>
                <label htmlFor="contact-name" className="block text-[13px] font-medium text-[#172033] mb-1.5">
                  Your name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Lee"
                  className={inputClass}
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-[13px] font-medium text-[#172033] mb-1.5">
                  Email address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@example.com"
                  className={inputClass}
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-topic" className="block text-[13px] font-medium text-[#172033] mb-1.5">
                  Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className={inputClass}
                >
                  <option value="General question">General question</option>
                  <option value="Bug report">Bug report</option>
                  <option value="Feature request">Feature request</option>
                  <option value="Privacy inquiry">Privacy inquiry</option>
                  <option value="Accessibility feedback">Accessibility feedback</option>
                </select>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-[13px] font-medium text-[#172033] mb-1.5">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us how we can help..."
                  className={`${inputClass} h-auto min-h-[112px] py-2.5 resize-y`}
                />
                {errors.message && (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full h-10 inline-flex items-center justify-center px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors cursor-pointer"
              >
                Prepare Message
              </button>
              <p className="text-xs text-[#64748B] text-center">
                Validated locally in your browser. No silent server submission occurs.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage({ onNavigate }: BackLinkProps) {
  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <div>
        <BackToGenerator onNavigate={onNavigate} />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#172033]">
          Privacy Policy
        </h1>
        <p className="mt-1.5 text-xs text-[#64748B]">Last updated: December 2026</p>
      </div>

      <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-6 text-sm text-[#64748B] leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">
            1. Local browser-based QR generation
          </h2>
          <p>
            QR Generator encodes every QR code directly inside your web browser using client-side
            JavaScript. Content you enter—including website links, plain text, email drafts, phone
            numbers, SMS text, Wi-Fi network credentials, and vCard contact details—is never
            transmitted to our servers or any third-party QR API.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">
            2. Wi-Fi passwords and private contact data
          </h2>
          <p>
            Wi-Fi passwords are masked by default inside the input field and inside history
            summaries. When saving a Wi-Fi QR code to your local history, the option to exclude the
            password from storage is enabled by default so sensitive credentials are not written to
            localStorage unless you explicitly choose to keep them.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">
            3. Device-only history (localStorage)
          </h2>
          <p>
            Recent QR code entries are stored strictly on your own device using your browser&apos;s{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#172033]">
              localStorage
            </code>{' '}
            API. You can remove individual entries or clear all history at any time from the
            History view or your browser settings.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">
            4. No user accounts or tracking cookies
          </h2>
          <p>
            We do not require registration, login, or payment details to use any generator or
            download feature. We do not sell, rent, or trade personal information, and we do not use
            advertising cookies to profile your QR codes.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">5. External fonts</h2>
          <p>
            Standard web fonts are loaded via Google Fonts to render clear typography. Standard
            HTTP font requests do not include any text or data entered into the QR code tool.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">6. Contact</h2>
          <p>
            Questions regarding this Privacy Policy can be directed to{' '}
            <a
              href="mailto:support@qrgenerator.app"
              className="text-[#2563EB] hover:text-[#1D4ED8] font-medium"
            >
              support@qrgenerator.app
            </a>
            .
          </p>
        </section>
      </div>
    </article>
  );
}

export function TermsPage({ onNavigate }: BackLinkProps) {
  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <div>
        <BackToGenerator onNavigate={onNavigate} />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#172033]">
          Terms and Conditions
        </h1>
        <p className="mt-1.5 text-xs text-[#64748B]">Last updated: December 2026</p>
      </div>

      <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 space-y-6 text-sm text-[#64748B] leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">1. Free license to use</h2>
          <p>
            You may use QR Generator free of charge for personal, educational, non-profit, and
            commercial projects. Downloaded PNG, SVG, and PDF QR code files belong to you and may be
            printed, shared, or embedded freely without attribution or watermarks.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">2. Responsible content</h2>
          <p>
            Because QR Generator operates locally inside your browser, you are solely responsible
            for the accuracy, legality, and safety of the data encoded inside your QR codes. Do not
            use generated codes for phishing, malware distribution, deceptive redirects, or unlawful
            activity.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">
            3. Print verification recommendation
          </h2>
          <p>
            Before printing large quantities of menus, signage, packaging, or business cards, always
            test-scan your downloaded PNG, SVG, or PDF code with at least two different smartphone camera
            apps under typical lighting conditions.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">4. Service provided as is</h2>
          <p>
            QR Generator is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis
            without warranties of any kind. We are not liable for printing costs, misdirected
            traffic, or browser storage clearing on your device.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-semibold text-[#172033]">5. Changes to these terms</h2>
          <p>
            We may update these Terms and Conditions occasionally to reflect new features or legal
            requirements. Continued use after updates are published constitutes acceptance.
          </p>
        </section>
      </div>
    </article>
  );
}

export function FaqPage({ onNavigate }: BackLinkProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | FaqItem['category']>('All');
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0]?.id ?? '');

  const categories: Array<'All' | FaqItem['category']> = [
    'All',
    'General',
    'Privacy',
    'Customization',
    'Printing',
  ];

  const filtered = FAQ_ITEMS.filter((item) => {
    const matchCat = category === 'All' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.question.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <div>
        <BackToGenerator onNavigate={onNavigate} />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#172033]">
          Frequently Asked Questions
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Answers on creating, customizing, downloading, and printing QR codes for free.
        </p>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions (e.g., Wi-Fi, SVG, PDF, expiration)..."
            aria-label="Search frequently asked questions"
            className="w-full h-10 pl-9 pr-3 text-sm text-[#172033] bg-white border border-[#E2E8F0] rounded-md placeholder:text-[#94A3B8] hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#172033]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-[#E2E8F0] bg-white px-6 py-9 text-center text-sm text-[#64748B]">
          No questions matched &ldquo;{search}&rdquo;. Try another keyword.
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
          {filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? '' : item.id)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-[11px] font-medium text-[#4F46E5] mb-0.5">
                      {item.category}
                    </span>
                    <span className="text-sm font-medium text-[#172033]">{item.question}</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#2563EB]' : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 sm:px-5 pb-4 text-[13.5px] text-[#64748B] leading-relaxed">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface HistoryPageProps extends BackLinkProps {
  entries: QrHistoryEntry[];
  onLoadEntry: (entry: QrHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function HistoryPage({
  onNavigate,
  entries,
  onLoadEntry,
  onDeleteEntry,
  onClearAll,
  onNotify,
}: HistoryPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <div>
        <BackToGenerator onNavigate={onNavigate} />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#172033]">
          QR Code History
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          All entries below are stored exclusively in this browser&apos;s localStorage on your
          device. Nothing is uploaded or synced externally.
        </p>
      </div>

      <HistorySection
        entries={entries}
        onLoadEntry={onLoadEntry}
        onDeleteEntry={onDeleteEntry}
        onClearAll={onClearAll}
        onNotify={onNotify}
        showFilters
      />
    </div>
  );
}
