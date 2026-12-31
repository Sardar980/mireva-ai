import { useLanguage } from '@/contexts/LanguageContext';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  showCreator?: boolean;
}

export function BrandEmblemSvg({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MIRÉVA AI Couture Emblem"
    >
      <defs>
        <linearGradient id="mirevaGold" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4E0B0" />
          <stop offset="50%" stopColor="#D4AE60" />
          <stop offset="100%" stopColor="#A97F36" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B0B0D" stroke="url(#mirevaGold)" strokeWidth="1.6" />
      <rect x="6" y="6" width="52" height="52" rx="12.5" stroke="url(#mirevaGold)" strokeOpacity="0.4" strokeWidth="0.8" />
      {/* Couture Mirror Arch */}
      <path
        d="M22 48V24C22 18.477 26.477 14 32 14C37.523 14 42 18.477 42 24V48"
        stroke="url(#mirevaGold)"
        strokeWidth="1.4"
        strokeOpacity="0.7"
      />
      {/* Architectural M Monogram */}
      <path
        d="M15 45V21L32 39L49 21V45"
        stroke="url(#mirevaGold)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Couture Silhouette Diamond */}
      <path d="M32 18L35 24L32 31L29 24L32 18Z" fill="url(#mirevaGold)" fillOpacity="0.9" />
    </svg>
  );
}

export function BrandMark({
  size = 'md',
  showTagline = false,
  showCreator = false,
}: BrandMarkProps) {
  const { t } = useLanguage();
  const iconSize = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const titleSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="flex items-center gap-3">
      <div className={`${iconSize} shrink-0 overflow-hidden rounded-xl border border-[#D4AE60]/40 bg-[#0B0B0D] shadow-lg`}>
        <img
          src="/assets/brand/mireva-emblem.webp"
          alt="MIRÉVA AI Emblem"
          className="h-full w-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className={`font-editorial font-semibold tracking-[0.18em] text-[#FBF7F0] ${titleSize}`}>
            MIRÉVA
          </span>
          <span className="text-[10px] font-semibold tracking-[0.26em] text-[#D4AE60] uppercase">
            AI
          </span>
        </div>
        {showTagline && (
          <p className="truncate text-[11px] tracking-[0.06em] text-[#C8B9A3]">
            {t('tagline')}
          </p>
        )}
        {showCreator && (
          <p className="mt-0.5 text-[10px] tracking-[0.08em] text-[#9C9386]">
            {t('createdBy')} • {t('studioName')}
          </p>
        )}
      </div>
    </div>
  );
}
