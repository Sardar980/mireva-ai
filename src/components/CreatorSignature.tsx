export function CreatorSignature() {
  return (
    <div
      className="relative mt-8 pt-10 pb-6 border-t border-[#D4AE60]/15 flex flex-col items-center justify-center text-center overflow-hidden"
      aria-label="Designed and Created by Sardar Mobeen — Mobeen Digital Solutions"
    >
      {/* Subtle ambient champagne lighting beneath the signature */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto h-32 w-80 sm:w-[460px] rounded-full bg-[#D4AE60]/[0.07] blur-3xl"
      />

      {/* Top Couture Ornamental Filigree Rule */}
      <div className="relative z-10 flex items-center justify-center gap-3 w-full max-w-md mb-5">
        <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#D4AE60]/45 to-[#E2C37E]/80" />
        <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AE60]/70" />
        <svg
          viewBox="0 0 28 16"
          className="h-3.5 w-7 text-[#E2C37E]"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M14 1L20 8L14 15L8 8L14 1Z"
            stroke="currentColor"
            strokeWidth="1.2"
            fill="rgba(212,174,96,0.22)"
          />
          <path d="M1 8H6M22 8H27" stroke="currentColor" strokeWidth="1" strokeOpacity="0.65" />
        </svg>
        <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AE60]/70" />
        <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#D4AE60]/45 to-[#E2C37E]/80" />
      </div>

      {/* Sculpted 3D Metallic Designer Signature */}
      <div className="relative z-10 space-y-2 px-4">
        <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.42em] text-[#B9A88E]">
          DESIGNED &amp; CREATED BY
        </p>

        <h3 className="couture-signature-name font-editorial text-2xl sm:text-4xl font-bold uppercase tracking-[0.26em] leading-tight">
          SARDAR MOBEEN
        </h3>

        <p className="couture-signature-house text-[11px] sm:text-xs font-semibold uppercase tracking-[0.34em]">
          MOBEEN DIGITAL SOLUTIONS
        </p>
      </div>

      {/* Bottom Couture Ornamental Rule */}
      <div className="relative z-10 flex items-center justify-center gap-2.5 w-full max-w-xs mt-5">
        <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#D4AE60]/55" />
        <span className="h-1 w-1 rounded-full bg-[#E2C37E]" />
        <span className="h-1.5 w-1.5 rotate-45 border border-[#D4AE60]/75 bg-[#D4AE60]/25" />
        <span className="h-1 w-1 rounded-full bg-[#E2C37E]" />
        <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#D4AE60]/55" />
      </div>
    </div>
  );
}
