import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { useOverlayDialog } from '../useOverlayDialog';
import {
  X,
  User,
  MessageSquare,
  Bell,
  Heart,
  GraduationCap,
  Award,
  FileText,
  Landmark,
  Layers,
  Globe,
  ShieldCheck,
  BookOpen,
  Sparkles,
  BriefcaseBusiness,
  Moon,
  Sun,
  Languages,
  ChevronLeft,
  ChevronRight,
  Settings2,
} from 'lucide-react';
import { Language, UserProfile } from '../types';

interface NavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile?: UserProfile | null;
  language: Language;
  onToggleLanguage: () => void;
  onNavigate: (tab: any) => void;
  isPhoneFrame?: boolean;
  onTogglePhoneFrame?: () => void;
  unreadCount: number;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  isOpen,
  onClose,
  userProfile,
  language,
  onToggleLanguage,
  onNavigate,
  unreadCount = 0,
  isDarkMode = false,
  onToggleDarkMode,
}) => {
  const { t: publicT } = usePublicTemplateTranslation();

  useOverlayDialog(isOpen, onClose, 'mn-navigation-dialog');
  if (!isOpen) return null;

  const isAr = language === 'ar';
  const activeProfile: UserProfile | null = userProfile?.name?.trim() ? userProfile : null;

  const studentName = (activeProfile?.name || '').trim();
  const isLatinName =
    /[A-Za-z]/.test(studentName) && !/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(studentName);

  const menuGroups: Array<{
    groupKey: string;
    groupLabel: string;
    items: Array<{
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badgeCount?: number;
    }>;
  }> = [
    {
      groupKey: 'personal',
      groupLabel: isAr ? 'حسابي وتفاعلي' : 'My Space',
      items: [
        {
          id: 'account',
          label: isAr ? 'حسابي' : 'My Account',
          icon: User,
        },
        {
          id: 'chat',
          label: isAr ? 'دردشتي' : 'My Chats',
          icon: MessageSquare,
        },
        {
          id: 'notifications',
          label: isAr ? 'إشعاراتي' : 'My Notifications',
          icon: Bell,
          badgeCount: unreadCount,
        },
        {
          id: 'favorites',
          label: isAr ? 'مفضلتي' : 'My Favorites',
          icon: Heart,
        },
      ],
    },
    {
      groupKey: 'directories',
      groupLabel: isAr ? 'الأقسام والأدلة' : 'Directories & Opportunities',
      items: [
        {
          id: 'scholarships',
          label: isAr ? 'المنح الدراسية' : 'Scholarships',
          icon: GraduationCap,
        },
        {
          id: 'courses',
          label: isAr ? 'الدورات التدريبية' : 'Training Courses',
          icon: Award,
        },
        {
          id: 'exams',
          label: isAr ? 'الاختبارات العالمية' : 'International Exams',
          icon: FileText,
        },
        {
          id: 'universities',
          label: isAr ? 'دليل الجامعات' : 'Universities Directory',
          icon: Landmark,
        },
        {
          id: 'majors',
          label: isAr ? 'دليل التخصصات' : 'Majors Directory',
          icon: Layers,
        },
        {
          id: 'countries',
          label: isAr ? 'الوجهات الدراسية' : 'Study Destinations',
          icon: Globe,
        },
        {
          id: 'services',
          label: isAr ? 'الخدمات' : 'Services',
          icon: ShieldCheck,
        },
        {
          id: 'articles',
          label: isAr ? 'المقالات' : 'Articles & Guides',
          icon: BookOpen,
        },
        {
          id: 'ai-tools',
          label: isAr ? 'الأدوات' : 'Tools',
          icon: Sparkles,
        },
        {
          id: 'jobs',
          label: isAr ? 'الوظائف' : 'Jobs & Internships',
          icon: BriefcaseBusiness,
        },
      ],
    },
  ];

  return (
    <div
      role="presentation"
      tabIndex={-1}
      onKeyDown={function (event) {
        if (event.key === 'Escape') onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[80] flex justify-end font-['Cairo',sans-serif]"
    >
      <div
        id="mn-navigation-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={publicT('public_main_menu')}
        tabIndex={-1}
        className="bg-[var(--mn-surface)] dark:bg-[var(--mn-surface)] max-w-[308px] w-full h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 text-start border-l border-[var(--mn-border)] dark:border-[var(--mn-border)] mn-panel dark:mn-panel font-['Cairo',sans-serif]"
      >
        {/* Compact Official Navy-to-Petrol Identity Header (Zero Wasted Space for Close Button) */}
        <div className="relative overflow-hidden bg-gradient-to-bl from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 py-3 text-white mn-inverse">
          {/* Subtle Ambient Highlights */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#DFC276]/14 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-[#38C6D4]/18 blur-2xl"
          />

          {activeProfile ? (
            <div className="relative z-10 rounded-2xl bg-[#0B1E3D]/45 backdrop-blur-xs border border-[#38C6D4]/30 p-2.5 shadow-md">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('account');
                    onClose();
                  }}
                  dir={isLatinName ? 'ltr' : 'rtl'}
                  className="flex flex-1 items-center gap-2.5 min-w-0 text-start cursor-pointer group/profile"
                >
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-full border-2 border-[#38C6D4] bg-[#142B5F] flex items-center justify-center shadow-sm group-hover/profile:scale-[1.03] transition-transform">
                      <User className="w-5.5 h-5.5 text-[#38C6D4]" strokeWidth={1.9} />
                    </div>
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#10B981] border-2 border-[#142B5F]" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="inline-block text-[9.5px] font-bold text-[#DDEFF2] mb-0.5">
                      {isAr ? 'حساب الطالب المعتمد' : 'Verified Student Account'}
                    </span>
                    <h3
                      dir={isLatinName ? 'ltr' : 'rtl'}
                      className="text-[13.5px] font-bold text-[#DFC276] leading-tight truncate group-hover/profile:text-[#EBD69C] transition-colors"
                    >
                      {activeProfile.name}
                    </h3>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('account');
                      onClose();
                    }}
                    title={publicT('public_my_account_and_student_workspace')}
                    aria-label={publicT('public_my_account_and_student_workspace')}
                    className="h-7.5 w-7.5 rounded-lg bg-[#0E7C86]/35 hover:bg-[#0E7C86]/60 border border-[#38C6D4]/45 text-[#DFC276] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={publicT('public_close_menu')}
                    onClick={onClose}
                    className="h-7.5 w-7.5 rounded-lg bg-white/10 hover:bg-[#DFC276] text-white hover:text-[#142B5F] border border-white/25 hover:border-[#DFC276] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('account');
                    onClose();
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-gradient-to-l from-[#C6A44E] to-[#DFC276] hover:from-[#DFC276] hover:to-[#EBD69C] text-[#142B5F] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs mn-gold"
                >
                  <span>
                    {isAr ? 'فتح حسابي ومساحة الطالب' : 'Open My Student Account'}
                  </span>
                  {isAr ? (
                    <ChevronLeft className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="relative z-10 rounded-2xl bg-[#0B1E3D]/45 backdrop-blur-xs border border-[#38C6D4]/30 p-2.5 shadow-md">
              <div className="flex items-start gap-2.5">
                <div className="w-11 h-11 rounded-full border-2 border-[#38C6D4] bg-gradient-to-br from-[#142B5F] to-[#0E7C86] shrink-0 flex items-center justify-center shadow-sm mt-0.5">
                  <User className="w-5.5 h-5.5 text-[#DFC276]" strokeWidth={1.9} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-bold text-[#DFC276] leading-tight truncate">
                        {publicT('public_new_visitor')}
                      </h3>
                      <p className="text-[9.5px] font-semibold text-[#DDEFF2]/90 truncate">
                        {isAr ? 'احفظ فرصك وتابع طلباتك بسهولة' : 'Save & track your opportunities'}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={publicT('public_close_menu')}
                      onClick={onClose}
                      className="h-7.5 w-7.5 shrink-0 rounded-lg bg-white/10 hover:bg-[#DFC276] text-white hover:text-[#142B5F] border border-white/25 hover:border-[#DFC276] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('auth');
                      onClose();
                    }}
                    className="w-full py-1.5 px-3 bg-gradient-to-l from-[#C6A44E] to-[#DFC276] hover:from-[#DFC276] hover:to-[#EBD69C] text-[#142B5F] text-[11px] font-bold rounded-xl transition-all cursor-pointer shadow-2xs mn-gold"
                  >
                    {publicT('public_sign_in_create_account')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Official Logo Gold Baseline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2.5px] bg-gradient-to-r from-[#C99E3D] via-[#DFC276] to-[#C99E3D]"
          />
        </div>

        {/* Ordered Menu Items List (1 -> 16 Exact Sequence) */}
        <div className="p-2.5 overflow-y-auto flex-1 space-y-2.5 bg-[var(--mn-page)] dark:bg-[var(--mn-surface)]">
          {menuGroups.map((group) => (
            <div key={group.groupKey} className="space-y-1.5">
              <div className="px-1.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86] dark:bg-[#DFC276]" />
                <span className="text-[10.5px] font-bold text-[var(--mn-text-muted)]">
                  {group.groupLabel}
                </span>
              </div>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className="w-full text-start px-2 py-1.5 rounded-xl bg-[var(--mn-surface)] dark:bg-[var(--mn-surface-elevated)] border border-[var(--mn-border)] hover:border-[#0E7C86]/50 dark:hover:border-[#DFC276]/60 text-xs font-bold text-[var(--mn-heading)] dark:text-[var(--mn-text)] flex items-center justify-between transition-all active:scale-[0.985] cursor-pointer group shadow-2xs mn-panel"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-[#142B5F] dark:bg-[#10264A] border border-[#DFC276]/50 flex items-center justify-center shrink-0 shadow-2xs group-hover:bg-[#DFC276] transition-colors">
                          <ItemIcon className="w-4 h-4 text-[#DFC276] group-hover:text-[#142B5F] transition-colors" />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.badgeCount !== undefined && item.badgeCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#0E7C86] dark:bg-[#DFC276] text-white dark:text-[#142B5F] text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                            {item.badgeCount > 99 ? '99+' : item.badgeCount}
                          </span>
                        )}
                        <span className="w-6 h-6 rounded-lg bg-[var(--mn-page)] dark:bg-[var(--mn-surface)] border border-[var(--mn-border)] flex items-center justify-center shrink-0 text-[#0E7C86] dark:text-[#DFC276] group-hover:border-[#DFC276]/60 transition-colors">
                          {isAr ? (
                            <ChevronLeft className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Settings Group: 15. المظهر | 16. اللغة العربية */}
          <div className="pt-1.5 border-t border-[var(--mn-border)] dark:border-[var(--mn-border)] space-y-1">
            {onToggleDarkMode && (
              <div className="px-2 py-1.5 rounded-xl bg-[var(--mn-surface)] dark:bg-[var(--mn-surface-elevated)] border border-[var(--mn-border)] dark:border-[var(--mn-border)] text-xs flex items-center justify-between shadow-2xs mn-panel dark:mn-panel">
                <div className="flex items-center gap-2.5 text-[var(--mn-heading)] dark:text-[var(--mn-text)] font-bold">
                  <span className="w-8 h-8 rounded-xl bg-[#142B5F] dark:bg-[#10264A] border border-[#DFC276]/50 flex items-center justify-center shrink-0">
                    {isDarkMode ? (
                      <Sun className="w-4 h-4 text-[#DFC276]" />
                    ) : (
                      <Moon className="w-4 h-4 text-[#DFC276]" />
                    )}
                  </span>
                  <span>{isAr ? 'المظهر' : 'Appearance'}</span>
                </div>
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  aria-label={
                    isDarkMode
                      ? publicT('public_switch_to_light_mode')
                      : publicT('public_switch_to_dark_mode')
                  }
                  className="min-h-7.5 px-3 py-1 bg-[var(--mn-page)] dark:bg-[var(--mn-surface)] border border-[#DFC276]/45 rounded-xl text-[11px] font-bold text-[var(--mn-heading)] dark:text-[#DFC276] cursor-pointer flex items-center gap-1 mn-panel dark:mn-panel"
                >
                  {isDarkMode ? publicT('public_dark') : publicT('public_light')}
                </button>
              </div>
            )}

            <div className="px-2 py-1.5 rounded-xl bg-[var(--mn-surface)] dark:bg-[var(--mn-surface-elevated)] border border-[var(--mn-border)] dark:border-[var(--mn-border)] text-xs flex items-center justify-between shadow-2xs mn-panel dark:mn-panel">
              <div className="flex items-center gap-2.5 text-[var(--mn-heading)] dark:text-[var(--mn-text)] font-bold">
                <span className="w-8 h-8 rounded-xl bg-[#142B5F] dark:bg-[#10264A] border border-[#DFC276]/50 flex items-center justify-center shrink-0">
                  <Languages className="w-4 h-4 text-[#DFC276]" />
                </span>
                <span>{isAr ? 'اللغة العربية' : 'Language'}</span>
              </div>
              <button
                type="button"
                onClick={onToggleLanguage}
                aria-label={publicT('public_change_interface_language')}
                className="min-h-7.5 px-3 py-1 bg-[var(--mn-page)] dark:bg-[var(--mn-surface)] border border-[#DFC276]/45 rounded-xl text-[11px] font-bold text-[var(--mn-heading)] dark:text-[#DFC276] cursor-pointer mn-panel dark:mn-panel"
              >
                {isAr ? publicT('public_arabic') : 'English'}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-3 py-2.5 bg-[var(--mn-surface)] dark:bg-[var(--mn-surface)] border-t border-[var(--mn-border)] dark:border-[var(--mn-border)] text-center text-[10px] font-bold text-[var(--mn-text-muted)] dark:text-[var(--mn-text-muted)] mn-panel dark:mn-panel">
          {publicT('public_manaratak_educational_opportunities_platform_mobile_design')}
        </div>
      </div>
    </div>
  );
};
