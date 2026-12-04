import {
  Activity,
  Database,
  Award,
  BookOpen,
  Bot,
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  ClipboardCheck,
  FileText,
  GraduationCap,
  HeartPulse,
  Languages,
  LayoutDashboard,
  MapPinned,
  Bell,
  Settings,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wrench,
  Users,
  ScrollText,
  Images,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from '../i18n/I18nProvider';
import { useAdminAuthorization } from '../security/AdminAuthorizationContext';
import { grantsAdminSection } from '@manaratak/shared';

interface NavigationItem {
  to: string;
  labelKey: Parameters<ReturnType<typeof useTranslation>['t']>[0];
  icon: typeof LayoutDashboard;
  requiredPermission?: string;
}

interface NavigationGroup {
  labelKey: Parameters<ReturnType<typeof useTranslation>['t']>[0];
  items: NavigationItem[];
}

export const adminNavigationGroups: NavigationGroup[] = [
  {
    labelKey: 'admin_nav_group_overview',
    items: [
      {
        to: '/dashboard',
        labelKey: 'admin_nav_dashboard',
        icon: LayoutDashboard,
        requiredPermission: 'admin:platform:manage',
      },
      {
        to: '/review-queue',
        labelKey: 'admin_nav_review',
        icon: ClipboardCheck,
        requiredPermission: 'admin:platform:manage',
      },
    ],
  },
  {
    labelKey: 'admin_nav_group_academic',
    items: [
      {
        to: '/scholarships',
        labelKey: 'admin_nav_scholarships',
        icon: Sparkles,
        requiredPermission: 'admin:scholarships:manage',
      },
      {
        to: '/universities',
        labelKey: 'admin_nav_universities',
        icon: Building2,
        requiredPermission: 'admin:universities:manage',
      },
      {
        to: '/majors',
        labelKey: 'admin_nav_majors',
        icon: GraduationCap,
        requiredPermission: 'admin:majors:manage',
      },
      {
        to: '/international-tests',
        labelKey: 'admin_nav_tests',
        icon: FileText,
        requiredPermission: 'admin:international-tests:manage',
      },
      {
        to: '/courses/assigned',
        labelKey: 'admin_nav_assigned_courses',
        icon: BookOpen,
        requiredPermission: 'admin:courses:workspace',
      },
      {
        to: '/courses',
        labelKey: 'admin_nav_courses',
        icon: BookOpen,
        requiredPermission: 'admin:courses:manage',
      },
      {
        to: '/study-destinations',
        labelKey: 'admin_nav_study_destinations',
        icon: MapPinned,
        requiredPermission: 'admin:study-destinations:read',
      },
    ],
  },
  {
    labelKey: 'admin_nav_group_localization',
    items: [
      {
        to: '/translations',
        labelKey: 'admin_nav_translations',
        icon: Languages,
        requiredPermission: 'admin:cms:manage',
      },
      {
        to: '/cms',
        labelKey: 'admin_nav_cms',
        icon: FileText,
        requiredPermission: 'admin:cms:view',
      },
    ],
  },
  {
    labelKey: 'admin_nav_group_operations',
    items: [
      {
        to: '/imports',
        labelKey: 'admin_nav_imports',
        icon: UploadCloud,
        requiredPermission: 'admin:imports:manage',
      },
      {
        to: '/certificates',
        labelKey: 'admin_nav_certificates',
        icon: Award,
        requiredPermission: 'admin:certificates:view',
      },
      {
        to: '/notifications',
        labelKey: 'admin_nav_notifications',
        icon: Bell,
        requiredPermission: 'admin:platform:manage',
      },
      {
        to: '/health-readiness',
        labelKey: 'admin_nav_health',
        icon: HeartPulse,
        requiredPermission: 'admin:platform:manage',
      },
    ],
  },
  {
    labelKey: 'admin_nav_group_platform',
    items: [
      {
        to: '/services',
        labelKey: 'admin_nav_services',
        icon: Wrench,
        requiredPermission: 'admin:services:manage',
      },
      {
        to: '/finance',
        labelKey: 'admin_nav_finance',
        icon: CircleDollarSign,
        requiredPermission: 'admin:finance:manage',
      },
      {
        to: '/careers',
        labelKey: 'admin_nav_careers',
        icon: BriefcaseBusiness,
        requiredPermission: 'admin:careers:manage',
      },
      { to: '/ai', labelKey: 'admin_nav_ai', icon: Bot, requiredPermission: 'admin:ai:view' },
      {
        to: '/student-tools',
        labelKey: 'admin_nav_tools',
        icon: Activity,
        requiredPermission: 'admin:student-tools:view',
      },
    ],
  },
  {
    labelKey: 'admin_nav_group_governance',
    items: [
      {
        to: '/academic-taxonomy',
        labelKey: 'admin_nav_academic_taxonomy',
        icon: ShieldCheck,
        requiredPermission: 'admin:academic-taxonomy:manage',
      },
      {
        to: '/identities',
        labelKey: 'admin_nav_identities',
        icon: Users,
        requiredPermission: 'admin:identities:manage',
      },
      {
        to: '/authorization',
        labelKey: 'admin_nav_authorization',
        icon: Users,
        requiredPermission: 'admin:authorization:manage',
      },
      {
        to: '/audit',
        labelKey: 'admin_nav_audit',
        icon: ScrollText,
        requiredPermission: 'admin:audit:manage',
      },
      {
        to: '/assets',
        labelKey: 'admin_nav_assets',
        icon: Images,
        requiredPermission: 'admin:assets:manage',
      },
      {
        to: '/students',
        labelKey: 'admin_nav_students',
        icon: Users,
        requiredPermission: 'admin:students:support',
      },
      {
        to: '/settings/reference-data',
        labelKey: 'admin_nav_reference_data',
        icon: Database,
        requiredPermission: 'admin:reference-data:manage',
      },
      {
        to: '/settings',
        labelKey: 'admin_nav_settings',
        icon: Settings,
        requiredPermission: 'admin:settings:manage',
      },
      { to: '/security', labelKey: 'mfa_title', icon: ShieldCheck },
    ],
  },
];

function itemClass(active: boolean) {
  return [
    "group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 font-['Cairo',sans-serif] text-[12px] font-extrabold transition",
    active
      ? 'bg-[#142B5F] text-[#F0CE7E] shadow-sm'
      : 'text-[#203442]/68 hover:bg-[#FAF7F0] hover:text-[#0E7C86]',
  ].join(' ');
}

export function AdminNavigation() {
  const { t } = useTranslation();
  const { hasPermission, permissions } = useAdminAuthorization();

  const allItems = adminNavigationGroups.flatMap((group) =>
    group.items.filter(
      (item) =>
        (item.to === '/services'
          ? [
              'admin:services:manage',
              'admin:services:requests:view',
              'admin:services:operations:manage',
            ].some(hasPermission)
          : !item.requiredPermission ||
            grantsAdminSection(permissions, item.to, item.requiredPermission)) &&
        (item.to !== '/courses/assigned' || !hasPermission('admin:courses:manage')),
    ),
  );

  return (
    <>
      {/* Mobile Horizontal Swipeable Navigation Bar */}
      <div className="block lg:hidden w-full bg-white/95 backdrop-blur sticky top-[73px] z-30 border-b border-[#DDEFF2] shadow-xs">
        <nav
          aria-label={t('admin_navigation')}
          className="admin-global-navigation flex flex-row items-center gap-2 overflow-x-auto no-scrollbar px-4 py-2.5 touch-pan-x snap-x scroll-smooth"
        >
          {allItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={`mobile-${item.to}`}
                to={item.to}
                end={item.to === '/dashboard' || item.to === '/imports' || item.to === '/settings'}
                className={({ isActive }) =>
                  `snap-start shrink-0 inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2 font-['Cairo',sans-serif] text-[12px] font-bold transition whitespace-nowrap border ${
                    isActive
                      ? 'bg-[#142B5F] text-[#F0CE7E] border-[#142B5F] shadow-sm'
                      : 'bg-[#FAF7F0] text-[#203442]/75 border-[#DDEFF2] hover:bg-[#DDEFF2]/40 hover:text-[#0E7C86]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#F0CE7E]' : 'text-[#0E7C86]'}`}
                    />
                    <span>{t(item.labelKey)}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Desktop Vertical Sidebar Navigation */}
      <aside className="admin-sidebar-shell hidden lg:block w-[274px] shrink-0 min-h-[calc(100vh-73px)]">
        <div className="sticky top-[73px] max-h-[calc(100vh-73px)] overflow-y-auto p-4">
          <div className="mb-4 rounded-2xl border border-[#D6A43B]/30 bg-[#FBF9F4] p-3.5 shadow-[0_2px_10px_rgba(20,43,95,0.03)]">
            <div className="flex items-center gap-2.5 text-xs font-black text-[#142B5F]">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#142B5F] text-[#F2CD78] shadow-xs shrink-0">
                <Languages className="h-3.5 w-3.5" />
              </span>
              {t('admin_bilingual_control')}
            </div>
            <p className="mt-1.5 text-[10.5px] font-semibold leading-5 text-[#5C707C]">
              {t('admin_bilingual_control_help')}
            </p>
          </div>

          <nav aria-label={t('admin_navigation')} className="admin-global-navigation space-y-5">
            {adminNavigationGroups.map((group) => (
              <section key={group.labelKey}>
                <h2 className="mb-2 flex items-center gap-2 px-3 text-[10.5px] font-black tracking-[0.08em] text-[#5C707C]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D6A43B]" aria-hidden="true" />
                  <span>{t(group.labelKey)}</span>
                </h2>
                <div className="space-y-1">
                  {group.items
                    .filter(
                      (item) =>
                        (item.to === '/services'
                          ? [
                              'admin:services:manage',
                              'admin:services:requests:view',
                              'admin:services:operations:manage',
                            ].some(hasPermission)
                          : !item.requiredPermission ||
                            grantsAdminSection(permissions, item.to, item.requiredPermission)) &&
                        (item.to !== '/courses/assigned' || !hasPermission('admin:courses:manage')),
                    )
                    .map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={
                            item.to === '/dashboard' ||
                            item.to === '/imports' ||
                            item.to === '/settings'
                          }
                          className={({ isActive }) => itemClass(isActive)}
                        >
                          <Icon className="h-4 w-4 shrink-0 text-[#0E7C86] transition group-hover:text-[#21A7B4]" />
                          <span>{t(item.labelKey)}</span>
                        </NavLink>
                      );
                    })}
                </div>
              </section>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}
