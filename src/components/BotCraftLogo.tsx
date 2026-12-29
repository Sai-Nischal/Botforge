interface BotCraftLogoProps {
  className?: string;
}

export function BotCraftLogo({ className = 'w-9 h-9 shrink-0' }: BotCraftLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
    >
      <rect x="9" y="9" width="106" height="106" rx="24" fill="#0078BF" opacity="0.35" />
      <rect x="6" y="6" width="108" height="108" rx="26" fill="#1C1C5E" stroke="#1C1C5E" strokeWidth="3" />
      <line x1="60" y1="24" x2="60" y2="36" stroke="#FDFBF6" strokeWidth="5" strokeLinecap="round" />
      <circle cx="60" cy="22" r="5" fill="#E63E85" />
      <rect x="19" y="51" width="9" height="22" rx="4.5" fill="#0078BF" />
      <rect x="92" y="51" width="9" height="22" rx="4.5" fill="#0078BF" />
      <path
        d="M44 36 H76 C85.94 36 94 44.06 94 54 V70 C94 79.94 85.94 88 76 88 H52 L39 97 C37 98.4 34.5 97 34.5 94.5 V85.2 C29.4 81.9 26 76.3 26 70 V54 C26 44.06 34.06 36 44 36 Z"
        fill="#FDFBF6"
      />
      <rect x="35" y="49" width="50" height="24" rx="12" fill="#1C1C5E" />
      <rect x="44.5" y="55" width="8.5" height="12" rx="4.25" fill="#FFE800" />
      <rect x="67" y="55" width="8.5" height="12" rx="4.25" fill="#FFE800" />
    </svg>
  );
}
