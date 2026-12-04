import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { Home, Search, Heart, Megaphone, Bell } from 'lucide-react';

export type TabType = 'home' | 'search' | 'favorites' | 'ai-tools' | 'channels' | 'tracker' | 'auth' | 'account' | 'more' | 'notifications' | 'reports';

interface BottomNavBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  favoritesCount: number;
  unreadNotificationsCount: number;
  isNotificationsOpen?: boolean;
  isChannelsOpen?: boolean;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  favoritesCount,
  unreadNotificationsCount,
  isNotificationsOpen = false,
  isChannelsOpen = false,
}) => {
  const { t: publicT, isRTL } = usePublicTemplateTranslation();

  const badgeBoxClass = (isActive: boolean) =>
    `relative inline-flex h-[26px] w-[26px] items-center justify-center rounded-lg border transition-all duration-200 ${
      isActive
        ? 'bg-gradient-to-br from-[#142B5F] via-[#133A6A] to-[#0E7C86] border-[#DFC276] text-[#DFC276] dark:bg-gradient-to-br dark:from-[#0E7C86] dark:to-[#142B5F] dark:border-[#DFC276] dark:text-[#DFC276] scale-105 shadow-[0_3px_10px_rgba(14,124,134,0.28)] dark:shadow-[0_2px_12px_rgba(223,194,118,0.32)]'
        : 'bg-[#142B5F] border-[#DFC276]/75 text-[#DFC276] dark:bg-[#142B5F] dark:border-[#DFC276]/75 dark:text-[#DFC276] shadow-2xs dark:shadow-[0_2px_8px_rgba(223,194,118,0.18)]'
    }`;

  const tabs = [
    {
      id: 'home' as TabType,
      label: publicT('public_home'),
      icon: (isActive: boolean) => (
        <span className={badgeBoxClass(isActive)}>
          <Home className="w-[15px] h-[15px] stroke-[2.2]" />
        </span>
      ),
    },
    {
      id: 'search' as TabType,
      label: publicT('public_search'),
      icon: (isActive: boolean) => (
        <span className={badgeBoxClass(isActive)}>
          <Search className="w-[15px] h-[15px] stroke-[2.2]" />
        </span>
      ),
    },
    {
      id: 'favorites' as TabType,
      label: publicT('public_favorites'),
      icon: (isActive: boolean) => (
        <span className={badgeBoxClass(isActive)}>
          <Heart
            className={`w-[15px] h-[15px] stroke-[2.2] ${isActive ? 'fill-[#DFC276]' : ''}`}
          />
          {favoritesCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-1 bg-[#0E7C86] text-white font-bold text-[8.5px] rounded-full ring-[1.5px] ring-white dark:ring-[#10264A] flex items-center justify-center shadow-xs">
              {favoritesCount}
            </span>
          )}
        </span>
      ),
    },
    {
      id: 'channels' as TabType,
      label: isRTL ? 'قنواتي' : 'My Channels',
      icon: (isActive: boolean) => (
        <span className={badgeBoxClass(isActive)}>
          <Megaphone className="w-[15px] h-[15px] stroke-[2.2]" />
        </span>
      ),
    },
    {
      id: 'notifications' as TabType,
      label: publicT('public_notifications'),
      icon: (isActive: boolean) => (
        <span className={badgeBoxClass(isActive)}>
          <Bell className="w-[15px] h-[15px] stroke-[2.2]" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-1 bg-[#0E7C86] text-white font-bold text-[8.5px] rounded-full ring-[1.5px] ring-white dark:ring-[#10264A] flex items-center justify-center shadow-xs">
              {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
            </span>
          )}
        </span>
      ),
    },
  ];

  return (
    <nav
      id="manaratak-bottom-nav"
      className="w-full select-none fixed bottom-0 left-0 right-0 z-30 bg-[#FFFFFF] dark:bg-[#10264A] border-t border-[#142B5F]/10 dark:border-[#DFC276]/28 shadow-[0_-4px_18px_rgba(20,43,95,0.06)] dark:shadow-[0_-6px_22px_rgba(0,0,0,0.35)] py-0 pb-[env(safe-area-inset-bottom,0px)] transition-colors mn-panel dark:mn-panel "
    >
      <div className="max-w-md mx-auto flex items-center justify-around w-full h-[58px] sm:h-[64px] px-[var(--mn-container-mobile)]">
        {tabs.map((tab) => {
          const isActive =
            tab.id === 'notifications'
              ? activeTab === 'notifications' || isNotificationsOpen
              : tab.id === 'channels'
                ? activeTab === 'channels' || isChannelsOpen
                : activeTab === tab.id;

          return (
            <button
              key={tab.id}
              id={`tab-nav-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center h-[58px] min-h-[58px] sm:h-[64px] py-0.5 px-1 rounded-xl transition-all duration-150 active:scale-90 relative cursor-pointer ${
                isActive
                  ? 'text-[#142B5F] dark:text-[#DFC276] font-bold'
                  : 'text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {/* Icon */}
              <div className="relative mb-0.5 flex items-center justify-center">
                {tab.icon(isActive)}
              </div>

              {/* Label */}
              <span
                className={`text-[10px] sm:text-[11px] leading-tight font-['Cairo',sans-serif] ${
                  isActive
                    ? 'text-[#142B5F] dark:text-[#DFC276] font-bold'
                    : 'text-[#5C707C] dark:text-[#9BB4C7] font-semibold'
                }`}
              >
                {tab.label}
              </span>

              {/* Active Tab Indicator */}
              {isActive && (
                <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-[#0E7C86] dark:bg-[#DFC276]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
