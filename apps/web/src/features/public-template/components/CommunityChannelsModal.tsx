import React, { useState } from 'react';
import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import {
  ArrowUpLeft,
  Award,
  BookOpen,
  Compass,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  COMMUNITY_CHANNELS,
  type ChannelAvatarCode,
  type ChannelCategoryFilter,
  type ChannelCategorySection,
  type CommunityChannelItem,
  getGroupedCommunityChannels,
} from '../communityChannelsData';

interface CommunityChannelsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SECTION_ICONS: Record<
  Exclude<ChannelCategoryFilter, 'all'>,
  React.ComponentType<{ className?: string }>
> = {
  'whatsapp-channels': Award,
  'telegram-channels': BookOpen,
  'telegram-groups': Users,
  'whatsapp-groups': GraduationCap,
};

function WhatsAppBrandIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="none"
    >
      <circle cx="12" cy="12" r="11" fill="#25D366" />
      <path
        d="M12.04 5.5a6.48 6.48 0 0 0-5.54 9.86L5.6 18.5l3.24-.85a6.47 6.47 0 0 0 3.2.84h.01a6.49 6.49 0 0 0 0-12.99Zm3.81 9.25c-.16.45-.94.86-1.31.92-.34.05-.77.08-1.25-.08-.29-.09-.66-.22-1.14-.43-2.01-.87-3.32-2.9-3.42-3.03-.1-.14-.82-1.08-.82-2.07 0-.98.52-1.47.7-1.67.18-.2.4-.25.53-.25.13 0 .27 0 .38.01.12.01.29-.05.45.34.17.4.57 1.38.62 1.48.05.1.08.22.02.35-.07.14-.1.22-.2.34-.1.12-.21.26-.3.35-.1.1-.2.21-.09.41.12.2.52.86 1.12 1.39.77.68 1.41.9 1.61 1 .2.1.32.08.44-.05.12-.14.5-.58.64-.78.13-.2.27-.17.45-.1.19.07 1.18.55 1.38.65.2.1.33.15.38.23.05.09.05.5-.11.95Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function TelegramBrandIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="none"
    >
      <circle cx="12" cy="12" r="11" fill="#229ED9" />
      <path
        d="M17.42 7.36 15.5 16.5c-.14.64-.52.8-1.05.5l-2.9-2.14-1.4 1.35c-.15.15-.28.28-.58.28l.21-2.96 5.38-4.86c.23-.21-.05-.33-.36-.12L8.14 12.74l-2.87-.9c-.62-.2-.64-.62.13-.92l11.2-4.32c.52-.19.97.12.82.76Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

const FILTERS: Array<{
  id: ChannelCategoryFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isBrandIcon?: boolean;
}> = [
  { id: 'all', label: 'الكل', icon: Compass },
  { id: 'whatsapp-channels', label: 'قنوات واتساب', icon: WhatsAppBrandIcon, isBrandIcon: true },
  { id: 'telegram-channels', label: 'قنوات تليجرام', icon: TelegramBrandIcon, isBrandIcon: true },
  { id: 'telegram-groups', label: 'قروبات تليجرام', icon: TelegramBrandIcon, isBrandIcon: true },
  { id: 'whatsapp-groups', label: 'قروبات واتساب', icon: WhatsAppBrandIcon, isBrandIcon: true },
];

function ChannelCircularAvatar({ code, title }: { code: ChannelAvatarCode; title: string }) {
  const renderGraphic = () => {
    switch (code) {
      case 'official':
      case 'postgrad':
        return (
          <img
            src="/brand/manaratak-logo.png?v=20261130a"
            alt={title}
            draggable={false}
            className="w-full h-full rounded-full object-cover scale-[1.08]"
          />
        );
      case 'cn':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="100" fill="#DE2910" />
            <polygon
              points="32,22 35.8,33.5 48,33.5 38.2,40.6 41.8,52 32,44.8 22.2,52 25.8,40.6 16,33.5 28.2,33.5"
              fill="#FFDE00"
            />
            <circle cx="56" cy="19" r="3.6" fill="#FFDE00" />
            <circle cx="64" cy="28" r="3.6" fill="#FFDE00" />
            <circle cx="64" cy="41" r="3.6" fill="#FFDE00" />
            <circle cx="56" cy="50" r="3.6" fill="#FFDE00" />
          </svg>
        );
      case 'eu':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="100" fill="#003399" />
            {Array.from({ length: 12 }).map((_, idx) => {
              const angle = (idx * 30 * Math.PI) / 180;
              const cx = 50 + 27 * Math.cos(angle);
              const cy = 50 + 27 * Math.sin(angle);
              return <circle key={idx} cx={cx} cy={cy} r="3.8" fill="#FFCC00" />;
            })}
          </svg>
        );
      case 'tr':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="100" fill="#E30A17" />
            <circle cx="43" cy="50" r="22" fill="#FFFFFF" />
            <circle cx="49" cy="50" r="17.5" fill="#E30A17" />
            <polygon
              points="69,50 56,54.5 60.5,41.5 60.5,58.5 56,45.5"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'ru':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="33.4" y="0" fill="#FFFFFF" />
            <rect width="100" height="33.4" y="33.3" fill="#0039A6" />
            <rect width="100" height="33.4" y="66.6" fill="#D52B1E" />
          </svg>
        );
      case 'sa':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="100" fill="#006C35" />
            <rect x="20" y="32" width="60" height="5" rx="2.5" fill="#FFFFFF" />
            <rect x="25" y="42" width="50" height="4.5" rx="2.2" fill="#FFFFFF" opacity="0.92" />
            <rect x="24" y="59" width="52" height="4.5" rx="2.2" fill="#FFFFFF" />
            <circle cx="26" cy="61.2" r="3.6" fill="#FFFFFF" />
          </svg>
        );
      case 'iq':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="33.4" y="0" fill="#CE1126" />
            <rect width="100" height="33.4" y="33.3" fill="#FFFFFF" />
            <rect width="100" height="33.4" y="66.6" fill="#000000" />
            <rect x="22" y="45" width="24" height="9" rx="2" fill="#007A3D" />
            <rect x="52" y="45" width="26" height="9" rx="2" fill="#007A3D" />
          </svg>
        );
      case 'id':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="50" y="0" fill="#CE1126" />
            <rect width="100" height="50" y="50" fill="#FFFFFF" />
          </svg>
        );
      case 'ye':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
            <rect width="100" height="33.4" y="0" fill="#CE1126" />
            <rect width="100" height="33.4" y="33.3" fill="#FFFFFF" />
            <rect width="100" height="33.4" y="66.6" fill="#000000" />
          </svg>
        );
    }
  };

  return (
    <span
      aria-hidden="true"
      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-[#DFC276]/75 overflow-hidden shrink-0 shadow-2xs bg-[#142B5F] flex items-center justify-center"
    >
      {renderGraphic()}
    </span>
  );
}

export const CommunityChannelsPage: React.FC = () => {
  const { dir: publicDir } = usePublicTemplateTranslation();
  const [filter, setFilter] = useState<ChannelCategoryFilter>('all');

  const groupedSections = getGroupedCommunityChannels(filter, COMMUNITY_CHANNELS);

  const renderSectionTable = (section: ChannelCategorySection, items: CommunityChannelItem[]) => {
    const SectionIcon = SECTION_ICONS[section.id] || BookOpen;

    return (
      <section
        key={section.id}
        data-testid={`channels-section-${section.id}`}
        className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl px-2.5 py-2.5 sm:p-3 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 shadow-[0_1px_8px_rgba(20,43,95,0.035)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.22)] overflow-hidden font-['Cairo',sans-serif] mn-panel"
      >
        {/* الخط العلوي الرفيع */}
        <div className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/28 dark:via-[#DFC276]/40 to-transparent z-10" />

        {/* مربع عنوان القسم الفرعي بمقاس متوازن موحّد مع بقية أقسام المنصة */}
        <div className="relative overflow-hidden flex items-center justify-start gap-2 px-2.5 py-2 mb-2 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/12 dark:border-[#7EAEE5]/22">
          {/* خط جانبي أيمن نيلي → بترولي فقط */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 bottom-1.5 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)]"
          />

          <div className="flex items-center gap-2 min-w-0 relative z-10 pr-1">
            <span
              aria-hidden="true"
              className="relative overflow-hidden w-6.5 h-6.5 sm:w-7 sm:h-7 rounded-lg bg-[#142B5F] border border-[#DFC276]/80 text-[#DFC276] flex items-center justify-center shrink-0 shadow-2xs"
            >
              <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#DFC276] rounded-bl-[3px]" />
              <SectionIcon className="h-3.5 w-3.5 relative z-10 text-[#DFC276]" />
            </span>

            <div className="inline-flex flex-col items-start min-w-0 translate-y-[1.5px]">
              <div className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                <h2 className="text-[11.5px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-none truncate">
                  {section.title}
                </h2>
                {section.platform === 'whatsapp' ? (
                  <WhatsAppBrandIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : (
                  <TelegramBrandIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </div>
              {/* الخط السفلي تحت اسم القسم باللون النيلي البترولي */}
              <span
                aria-hidden="true"
                className="mt-1 h-[1.75px] w-full rounded-full bg-[linear-gradient(270deg,#142B5F_0%,#0E7C86_100%)] dark:bg-[linear-gradient(270deg,#38C6D4_0%,#0E7C86_100%)]"
              />
            </div>
          </div>
        </div>

        {/* جدول القنوات النظيف بقياسات متناسقة مع بقية الأقسام */}
        <div className="w-full overflow-hidden rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 bg-[#F6F8FA]/60">
          <table className="w-full text-start border-collapse table-fixed font-['Cairo',sans-serif]">
            <tbody className="divide-y divide-[#142B5F]/8 dark:divide-white/10">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#10264A] dark:even:bg-[#0D1E3B] hover:bg-[#DDEFF2]/30 dark:hover:bg-[#152E56] transition-colors group"
                >
                  <td className="py-2 sm:py-2.5 pr-2.5 pl-2 text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] align-middle w-[85%] sm:w-[89%]">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 min-w-0 cursor-pointer"
                    >
                      <ChannelCircularAvatar code={item.avatarCode} title={item.title} />
                      <span className="leading-snug truncate group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors">
                        {item.title}
                      </span>
                    </a>
                  </td>

                  <td className="py-1.5 px-2 sm:px-2.5 text-left align-middle w-[15%] sm:w-[11%]">
                    <div className="flex items-center justify-end">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`فتح ${item.title}`}
                        title={item.title}
                        className="w-6.5 h-6.5 sm:w-7 sm:h-7 rounded-full bg-[#142B5F] hover:bg-[#0E7C86] border border-[#DFC276]/80 text-[#DFC276] hover:text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-all cursor-pointer"
                      >
                        <ArrowUpLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 stroke-[2.25]" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div
      id="mn-channels-page"
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] pb-24 font-['Cairo',sans-serif] mn-panel"
      dir={publicDir}
    >
      {/* الهيرو العلوي بمقاس هادئ وموحّد مع بقية أقسام المنصة */}
      <section className="relative overflow-hidden mn-search-hero bg-[linear-gradient(270deg,#142B5F_0%,#142B5F_42%,#0D5C6E_76%,#0E7C86_100%)] text-white mn-inverse">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute top-3 left-5 grid grid-cols-5 gap-1.5 opacity-22">
            {Array.from({ length: 15 }).map((_, idx) => (
              <span key={idx} className="w-1 h-1 rounded-full bg-[#DFC276]" />
            ))}
          </div>
          <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full border border-[#DFC276]/22" />
          <div className="absolute -top-6 -left-6 w-64 h-64 rounded-full border border-[#DFC276]/12" />
          <svg
            viewBox="0 0 500 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full opacity-22"
          >
            <path
              d="M -30,28 Q 140,-10 290,34 T 540,18"
              stroke="#DFC276"
              strokeWidth="1.35"
              fill="none"
            />
            <path
              d="M -20,76 Q 180,30 350,68 T 550,42"
              stroke="#DFC276"
              strokeWidth="1"
              fill="none"
            />
            <circle cx="45" cy="22" r="1.5" fill="#DFC276" />
            <circle cx="445" cy="24" r="1.5" fill="#DFC276" />
          </svg>
        </div>

        <div className="relative z-10 max-w-5xl mx-auto mn-inline-gutter py-4 sm:py-5.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span
              aria-hidden="true"
              className="relative overflow-hidden flex h-10 w-10 sm:h-10.5 sm:w-10.5 shrink-0 items-center justify-center rounded-xl bg-[#142B5F] border-[1.5px] border-[#DFC276] text-[#DFC276] shadow-[0_0_10px_rgba(223,194,118,0.24)]"
            >
              <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-xs" />
              <ShieldCheck className="h-5 w-5 relative z-10 text-[#DFC276]" />
            </span>

            <div className="min-w-0 flex-1">
              <h1 className="text-[15.5px] sm:text-[19px] md:text-[22px] font-extrabold text-white leading-tight">
                دليل قنوات ومجتمعات منارتك
              </h1>
              <p className="text-[10.5px] sm:text-[12px] font-semibold text-[#DDEFF2] mt-0.5 leading-snug">
                انضم إلى قنواتنا وقروباتنا التعليمية لمتابعة أحدث المنح والفرص
              </p>
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45"
        />
      </section>

      {/* شريط التصفية النظيف بمقاس موحّد مع الإشعارات والمفضلة */}
      <div className="bg-white dark:bg-[#10264A] border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/20 shadow-[0_1px_6px_rgba(20,43,95,0.03)]">
        <div className="max-w-5xl mx-auto mn-inline-gutter py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth pb-0.5">
            {FILTERS.map((item) => {
              const Icon = item.icon;
              const isSelected = filter === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setFilter(item.id)}
                  aria-pressed={isSelected}
                  className={`min-h-0! h-[31px]! sm:h-[33px]! inline-flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1 text-[10.5px] sm:text-[11px] font-bold leading-none transition cursor-pointer border ${
                    isSelected
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent dark:border-[#38C6D4]/35 shadow-2xs mn-inverse'
                      : 'bg-[#F6F8FA] dark:bg-[#0B1529] text-[#5C707C] dark:text-[#DCE7F0] border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      item.isBrandIcon
                        ? ''
                        : isSelected
                          ? 'text-[#DFC276]'
                          : 'text-[#0E7C86] dark:text-[#38C6D4]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* جداول القنوات والقروبات بتناسق هادئ ومريح */}
      <div className="max-w-5xl mx-auto mn-inline-gutter py-3 space-y-2.5">
        {groupedSections.map(({ section, items }) => renderSectionTable(section, items))}
      </div>
    </div>
  );
};

export const CommunityChannelsModal: React.FC<CommunityChannelsModalProps> = ({ isOpen }) => {
  if (!isOpen) return null;
  return <CommunityChannelsPage />;
};
