interface MenuslipLogoProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'light' | 'dark';
  showWordmark?: boolean;
}

const SIZE_MAP = {
  sm: { icon: 20, text: 'text-[14px]', gap: 'gap-1.5' },
  md: { icon: 24, text: 'text-[18px]', gap: 'gap-2' },
  lg: { icon: 30, text: 'text-[22px]', gap: 'gap-2.5' },
} as const;

export function MenuslipLogo({
  size = 'md',
  tone = 'light',
  showWordmark = true,
}: MenuslipLogoProps) {
  const cfg = SIZE_MAP[size];
  const fill = tone === 'dark' ? '#2997FF' : '#0071E3';
  const wordmarkColor = tone === 'dark' ? 'text-white' : 'text-[#1D1D1F]';

  return (
    <span className={`inline-flex items-center ${cfg.gap} whitespace-nowrap shrink-0`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="26" height="26" rx="7" fill={fill} />
        <path
          d="M7.5 9.2H20.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M7.5 14H13.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M7.5 18.8H12"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M15.6 16.9L17.6 18.9L21.2 14.4"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`sa-display font-semibold tracking-[-0.02em] ${cfg.text} ${wordmarkColor}`}
        >
          Menuslip
        </span>
      )}
    </span>
  );
}
