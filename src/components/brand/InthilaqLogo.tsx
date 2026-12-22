interface InthilaqLogoProps {
  compact?: boolean;
  variant?: 'light' | 'dark';
}

export function InthilaqLogo({ compact = false, variant = 'light' }: InthilaqLogoProps) {
  const isDark = variant === 'dark';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 border shadow-2xs ${
          isDark
            ? 'bg-[#03261C] border-[#A3E635]/40'
            : 'bg-[#053B2C] border-[#064E3B]'
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-[#A3E635]" aria-hidden="true" />
        <span className="font-display text-lg sm:text-xl font-black tracking-tight leading-none">
          <span className="text-white">in</span>
          <span className="text-[#A3E635]">thilaq</span>
        </span>
      </div>

      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={`text-[11px] font-extrabold uppercase tracking-wider ${
              isDark ? 'text-white' : 'text-[#053B2C]'
            }`}
          >
            MSF Omassery Panchayath
          </span>
          <span
            className={`text-[11px] font-semibold ${
              isDark ? 'text-[#BEF264]' : 'text-[#15803D]'
            }`}
          >
            Youth Campaign Portal
          </span>
        </div>
      )}
    </div>
  );
}
