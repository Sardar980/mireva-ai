import { useState } from 'react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Original',
  afterLabel = 'Generated Preview',
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#D4AE60]/25 bg-[#09090B] select-none">
      <div className="relative aspect-[3/4] w-full max-h-[520px]">
        <img
          src={afterUrl}
          alt={afterLabel}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="h-full w-full object-cover"
          />
        </div>
        <div
          className="absolute inset-y-0 w-0.5 bg-[#E2C37E] shadow-[0_0_12px_rgba(226,195,126,0.9)]"
          style={{ left: `${position}%` }}
        />
        <span className="absolute top-3 start-3 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-[#F5EFE6] backdrop-blur">
          {beforeLabel}
        </span>
        <span className="absolute top-3 end-3 rounded-full bg-[#D4AE60]/90 px-3 py-1 text-[11px] font-semibold text-[#0B0B0D]">
          {afterLabel}
        </span>
      </div>
      <div className="flex items-center gap-3 px-4 py-3 bg-[#111115] border-t border-white/[0.06]">
        <span className="text-[11px] text-[#9C9386]">{beforeLabel}</span>
        <input
          type="range"
          min={5}
          max={95}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="Compare before and after"
          className="flex-1 accent-[#D4AE60] cursor-pointer"
        />
        <span className="text-[11px] text-[#E2C37E]">{afterLabel}</span>
      </div>
    </div>
  );
}
