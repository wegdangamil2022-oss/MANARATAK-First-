import React from 'react';

interface CatalogLoadingStateProps {
  label?: string;
  count?: number;
  variant?: 'cards' | 'compact';
  className?: string;
}

/**
 * Refined mobile-first loading skeleton matching MANARATAK card proportions.
 * Keeps copy subtle and compact without oversized empty boxes or technical notices.
 */
export const CatalogLoadingState: React.FC<CatalogLoadingStateProps> = ({
  label = 'جارٍ تجهيز المحتوى...',
  count = 4,
  variant = 'cards',
  className = '',
}) => {
  if (variant === 'compact') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-center py-4 font-['Cairo',sans-serif] ${className}`}
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-white/95 dark:bg-[#10264A]/95 border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 px-3.5 py-1.5 shadow-2xs">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-[#0E7C86] border-t-transparent dark:border-[#38C6D4] dark:border-t-transparent animate-spin" />
          <span className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#DDEFF2]">
            {label}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full space-y-2.5 sm:space-y-3 font-['Cairo',sans-serif] ${className}`}
    >
      {/* Sleek compact status pill */}
      <div className="flex items-center justify-center pt-0.5">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/95 dark:bg-[#10264A]/95 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 px-3.5 py-1.5 shadow-[0_2px_10px_rgba(20,43,95,0.05)]">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0E7C86]/75 dark:bg-[#38C6D4]/75 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0E7C86] dark:bg-[#38C6D4]" />
          </span>
          <span className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#E2ECF4]">
            {label}
          </span>
        </div>
      </div>

      {/* Responsive skeleton cards mirroring real catalog cards */}
      <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 w-full">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F]/25 dark:border-r-[#DFC276]/35 bg-white dark:bg-[#10264A] p-3 sm:p-3.5 space-y-2.5 shadow-[0_4px_14px_rgba(20,43,95,0.03)] animate-pulse"
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9.5 h-9.5 sm:w-10.5 sm:h-10.5 rounded-full bg-[#E6EEF3] dark:bg-white/10 shrink-0" />
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="h-3 w-3/4 rounded-full bg-[#DCE6EE] dark:bg-white/12" />
                  <div className="h-2.5 w-1/2 rounded-full bg-[#E9F0F5] dark:bg-white/8" />
                </div>
              </div>
              <div className="w-7.5 h-7.5 rounded-full bg-[#EEF3F7] dark:bg-white/8 shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#142B5F]/6 dark:border-white/6">
              <div className="h-7 rounded-lg bg-[#F1F5F8] dark:bg-[#0B1529]/70" />
              <div className="h-7 rounded-lg bg-[#F1F5F8] dark:bg-[#0B1529]/70" />
              <div className="h-7 rounded-lg bg-[#F1F5F8] dark:bg-[#0B1529]/70" />
              <div className="h-7 rounded-lg bg-[#142B5F]/15 dark:bg-[#162A52]/80" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
