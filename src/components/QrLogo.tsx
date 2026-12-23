interface QrLogoProps {
  className?: string;
}

export function QrLogo({ className = 'w-7 h-7' }: QrLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" fill="#2563EB" />
      <rect x="6" y="6" width="8" height="8" rx="1" fill="#FFFFFF" />
      <rect x="8" y="8" width="4" height="4" rx="0.5" fill="#172033" />
      <rect x="18" y="6" width="8" height="8" rx="1" fill="#FFFFFF" />
      <rect x="20" y="8" width="4" height="4" rx="0.5" fill="#4F46E5" />
      <rect x="6" y="18" width="8" height="8" rx="1" fill="#FFFFFF" />
      <rect x="8" y="20" width="4" height="4" rx="0.5" fill="#172033" />
      <rect x="18" y="18" width="3.5" height="3.5" rx="0.5" fill="#FFFFFF" />
      <rect x="22.5" y="18" width="3.5" height="3.5" rx="0.5" fill="#C7D2FE" />
      <rect x="18" y="22.5" width="3.5" height="3.5" rx="0.5" fill="#C7D2FE" />
      <rect x="22.5" y="22.5" width="3.5" height="3.5" rx="0.5" fill="#FFFFFF" />
    </svg>
  );
}
