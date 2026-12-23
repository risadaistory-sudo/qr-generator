import { QrFinderStyle, QrModuleStyle } from '../types/qr';

/**
 * Four genuinely distinct SVG icons for the four QR module styles:
 * - square: sharp classic square grid
 * - rounded: soft rounded-square blocks
 * - dots: circular dot matrix
 * - modern: geometric rotated diamond/octagon pattern
 */
export function ModuleStyleIcon({
  style,
  className = 'w-5 h-5 shrink-0',
}: {
  style: QrModuleStyle;
  className?: string;
}) {
  if (style === 'square') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <rect x="2.5" y="2.5" width="5" height="5" />
        <rect x="9.5" y="2.5" width="5" height="5" />
        <rect x="16.5" y="2.5" width="5" height="5" />
        <rect x="2.5" y="9.5" width="5" height="5" />
        <rect x="9.5" y="9.5" width="5" height="5" opacity="0.3" />
        <rect x="16.5" y="9.5" width="5" height="5" />
        <rect x="2.5" y="16.5" width="5" height="5" />
        <rect x="9.5" y="16.5" width="5" height="5" />
        <rect x="16.5" y="16.5" width="5" height="5" />
      </svg>
    );
  }

  if (style === 'rounded') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <rect x="2.5" y="2.5" width="5" height="5" rx="1.8" />
        <rect x="9.5" y="2.5" width="5" height="5" rx="1.8" />
        <rect x="16.5" y="2.5" width="5" height="5" rx="1.8" />
        <rect x="2.5" y="9.5" width="5" height="5" rx="1.8" />
        <rect x="16.5" y="9.5" width="5" height="5" rx="1.8" />
        <rect x="2.5" y="16.5" width="5" height="5" rx="1.8" />
        <rect x="9.5" y="16.5" width="5" height="5" rx="1.8" />
        <rect x="16.5" y="16.5" width="5" height="5" rx="1.8" />
      </svg>
    );
  }

  if (style === 'dots') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="5" r="2.4" />
        <circle cx="12" cy="5" r="2.4" />
        <circle cx="19" cy="5" r="2.4" />
        <circle cx="5" cy="12" r="2.4" />
        <circle cx="12" cy="12" r="1.4" opacity="0.35" />
        <circle cx="19" cy="12" r="2.4" />
        <circle cx="5" cy="19" r="2.4" />
        <circle cx="12" cy="19" r="2.4" />
        <circle cx="19" cy="19" r="2.4" />
      </svg>
    );
  }

  // Modern Custom: distinct geometric diamond / chamfered-star pattern
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <polygon points="5.5,2 9,5.5 5.5,9 2,5.5" />
      <polygon points="18.5,2 22,5.5 18.5,9 15,5.5" />
      <polygon points="12,8.3 15.7,12 12,15.7 8.3,12" />
      <polygon points="5.5,15 9,18.5 5.5,22 2,18.5" />
      <polygon points="18.5,15 22,18.5 18.5,22 15,18.5" />
    </svg>
  );
}

/** Crisp SVG preview icon for each finder eye shape. */
export function FinderStyleIcon({
  style,
  className = 'w-4 h-4 shrink-0',
}: {
  style: QrFinderStyle;
  className?: string;
}) {
  if (style === 'auto') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="2.5" y="2.5" width="15" height="15" rx="3" strokeDasharray="3 2" />
        <rect x="7" y="7" width="6" height="6" rx="1.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (style === 'square') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
        <path d="M2 2h16v16H2V2zm2.8 2.8v10.4h10.4V4.8H4.8z" fillRule="evenodd" />
        <rect x="7" y="7" width="6" height="6" />
      </svg>
    );
  }
  if (style === 'rounded') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
        <path
          d="M5.5 2h9A3.5 3.5 0 0118 5.5v9a3.5 3.5 0 01-3.5 3.5h-9A3.5 3.5 0 012 14.5v-9A3.5 3.5 0 015.5 2zm.5 2.8A1.2 1.2 0 004.8 6v8a1.2 1.2 0 001.2 1.2h8a1.2 1.2 0 001.2-1.2V6a1.2 1.2 0 00-1.2-1.2H6z"
          fillRule="evenodd"
        />
        <rect x="7" y="7" width="6" height="6" rx="1.5" />
      </svg>
    );
  }
  if (style === 'circle') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
        <path
          d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 2.8a5.2 5.2 0 110 10.4 5.2 5.2 0 010-10.4z"
          fillRule="evenodd"
        />
        <circle cx="10" cy="10" r="3.1" />
      </svg>
    );
  }
  // Leaf: rounded TL & BR, sharp TR & BL
  return (
    <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
      <path
        d="M7 2h11v11a5 5 0 01-5 5H2V7a5 5 0 015-5zm.8 2.8A3 3 0 004.8 7.8v7.4h7.4a3 3 0 003-3V4.8H7.8z"
        fillRule="evenodd"
      />
      <path d="M9.4 7H13v3.6A2.4 2.4 0 0110.6 13H7V9.4A2.4 2.4 0 019.4 7z" />
    </svg>
  );
}
