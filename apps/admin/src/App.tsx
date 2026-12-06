import {AssignedCoursesPage,RequireCourseWorkspace} from './features/courses/AssignedCoursesPage';
import {StudentDocumentReviewPanel} from './features/integration/StudentDocumentReviewPanel';
import { CrossModuleIntegrityPage } from './pages/CrossModuleIntegrityPage';
import {MfaRequirementBanner} from './components/MfaRequirementBanner';
import { AccountSecurityPage } from './pages/AccountSecurityPage';
import { CourseProviderRegistryPage } from './pages/CourseProviderRegistryPage';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { adminApiClient } from './api/client';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ScholarshipListPage } from './pages/ScholarshipListPage';
import { ScholarshipDetailPage } from './pages/ScholarshipCatalogDetailPage';
import { ScholarshipRelationshipEditorPage } from './pages/ScholarshipRelationshipEditorPage';
import { CourseListPage } from './pages/CourseListPage';
import { CourseCatalogPage } from './features/courses/CourseCatalogPage';
import { CourseLearningPathsPage, CoursePaidPreparationPage } from './features/courses/CourseUtilityPages';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { NativeCourseEditorPage } from './features/courses/NativeCourseEditorPage';
import { CertificateAdminPage } from './pages/CertificateAdminPage';
import { CertificateDetailPage } from './pages/CertificateDetailPage';
import { CmsAdminPage } from './pages/CmsAdminPage';
import { StudentToolsAdminPage } from './pages/StudentToolsAdminPage';
import { ServicesAdminPage } from './pages/ServicesAdminPage';
import { FinanceAdminPage } from './pages/FinanceAdminPage';
import { FinanceRecordDetailPage } from './pages/FinanceRecordDetailPage';
import { FinanceInvoiceDetailPage } from './pages/FinanceInvoiceDetailPage';
import { CareerAdminPage } from './pages/CareerAdminPage';
import { InternationalTestsAdminPage } from './pages/InternationalTestsAdminPage';
import { InternationalTestDetailPage } from './pages/InternationalTestDetailPage';
import { AIGovernancePage } from './pages/AIGovernancePage';
import { AdminReviewQueuePage } from './pages/AdminReviewQueuePage';
import { AdminHealthReadinessPage } from './pages/AdminHealthReadinessPage';
import { NotificationOperationsPage } from './pages/NotificationOperationsPage';
import { ImportAdminPage } from './pages/ImportAdminPage';
import { ScholarshipImportCenterPage } from './pages/ScholarshipImportCenterPage';
import { DomainImportCenterPage } from './pages/DomainImportCenterPage';
import { UniversityAdminPage } from './pages/UniversityAdminPage';
import { UniversityRelationshipEditorPage } from './pages/UniversityRelationshipEditorPage';
import { MajorAdminPage } from './pages/MajorAdminPage';
import { MajorDetailPage } from './pages/MajorDetailPage';
import { SettingsAdminPage } from './pages/SettingsAdminPage';
import { StudyDestinationsAdminPage } from './pages/StudyDestinationsAdminPage';
import { StudyDestinationDetailPage } from './pages/StudyDestinationDetailPage';
import { ReferenceDataAdminPage } from './pages/ReferenceDataAdminPage';
import { AcademicTaxonomyAdminPage } from './pages/AcademicTaxonomyAdminPage';
import { AcademicTaxonomyDetailPage } from './pages/AcademicTaxonomyDetailPage';
import { AdminTranslationWorkspacePage } from './pages/AdminTranslationWorkspacePage';
import { AuthorizationAdminPage } from './pages/AuthorizationAdminPage';
import { StaffIdentityWorkspace } from './features/identity-authorization/StaffIdentityWorkspace';
import { AuditCenterPage } from './pages/AuditCenterPage';
import { AssetAdminPage } from './pages/AssetAdminPage';
import { StudentSupportAdminPage } from './pages/StudentSupportAdminPage';
import { AdminAuthorizationProvider, RequireAdminPermission } from './security/AdminAuthorizationContext';
import { I18nProvider, useTranslation } from './i18n/I18nProvider';
import { AdminNavigation } from './components/AdminNavigation';
import { Languages, LockKeyhole, ArrowLeftRight, Loader2 } from 'lucide-react';
import { firstAllowedAdminPath } from '@manaratak/shared';
import { AdminLoginPage, loginDestination } from './pages/AdminLoginPage';

function AdminLayout() {
  const isLoginRoute = /^\/admin\/login\/?$/.test(window.location.pathname);
  const localReadOnly = import.meta.env.VITE_LOCAL_ADMIN_READ_ONLY === 'true';
  const [adminAccess, setAdminAccess] = useState<'loading' | 'authorized' | 'student' | 'noAdmin' | 'unauthorized' | 'error'>('loading');
  const [adminPermissions, setAdminPermissions] = useState<string[]>([]);
  const { t, language, setLanguage } = useTranslation();

  const checkSession = () => {
    let active = true;
    adminApiClient.setAdminAuthStatus('LOADING');
    verifyAdminSession()
      .then((result) => {
        if (!active) return;
        if (result.kind === 'authorized') {
          adminApiClient.setAdminAuthStatus('AUTHORIZED');
          setAdminPermissions(result.permissions);
          setAdminAccess('authorized');
        } else {
          adminApiClient.setAdminAuthStatus('UNAUTHORIZED');
          setAdminPermissions([]);
          setAdminAccess(result.kind);
        }
      })
      .catch(() => {
        if (!active) return;
        adminApiClient.setAdminAuthStatus('UNAUTHORIZED');
        setAdminPermissions([]);
        setAdminAccess('error');
      });
    return () => {
      active = false;
    };
  };

  useEffect(() => {
    return checkSession();
  }, []);

  useEffect(() => {
    if (adminAccess === 'student') {
      if (isLoginRoute) return;
      const publicBase = (import.meta.env.VITE_PUBLIC_WEB_URL || '').replace(/\/$/, '');
      window.location.replace(`${publicBase}/student`);
    } else if ((adminAccess === 'unauthorized' || adminAccess === 'noAdmin') && !isLoginRoute) {
      const returnTo = window.location.pathname + window.location.search;
      window.location.replace(`/admin/login?returnTo=${encodeURIComponent(returnTo)}`);
    } else if (adminAccess === 'authorized' && isLoginRoute) {
      window.location.replace(loginDestination(adminPermissions));
    }
  }, [adminAccess, adminPermissions, isLoginRoute]);

  useEffect(() => {
    const onExpired = () => {
      setAdminPermissions([]);
      setAdminAccess('unauthorized');
    };
    window.addEventListener('manaratak-admin-session-expired', onExpired);
    return () => window.removeEventListener('manaratak-admin-session-expired', onExpired);
  }, []);

  useEffect(() => {
    const onPermissionChanged = () => {
      adminApiClient.abortAllPendingAdminRequests();
      setAdminAccess('loading');
      void checkSession();
    };
    window.addEventListener('manaratak-admin-permission-changed', onPermissionChanged);
    return () => window.removeEventListener('manaratak-admin-permission-changed', onPermissionChanged);
  }, []);

  const lockAdmin = async () => {
    try {
      await adminApiClient.request('/auth/logout', { method: 'POST' });
    } finally {
      adminApiClient.setAdminAuthStatus('UNAUTHORIZED');
      adminApiClient.abortAllPendingAdminRequests();
      adminApiClient.clearSecuritySession();
      clearAdminSession();
      setAdminPermissions([]);
      setAdminAccess('unauthorized');
    }
  };

  const adminBasename = (import.meta.env.BASE_URL || '/admin').replace(/\/+$/, '') || '/admin';

  if (isLoginRoute && adminAccess === 'authorized') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6" dir="rtl">
        <div className="mx-auto max-w-md rounded-3xl border border-[#DDEFF2] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0E7C86] mb-3">
            <Loader2 className="h-6 w-6 animate-spin text-[#0E7C86]" />
          </div>
          <div className="text-sm font-black text-[#142B5F]">جاري الانتقال إلى لوحة التحكم...</div>
        </div>
      </div>
    );
  }

  if (isLoginRoute || adminAccess === 'unauthorized' || adminAccess === 'noAdmin' || adminAccess === 'student') {
    const sessionArg = adminAccess === 'authorized'
      ? { kind: 'authorized' as const, permissions: adminPermissions }
      : adminAccess === 'loading'
        ? { kind: 'loading' as const }
        : { kind: adminAccess as 'unauthorized' | 'noAdmin' | 'student' | 'error' };
    return <AdminLoginPage session={sessionArg} verifySession={verifyAdminSession} />;
  }

  if (adminAccess === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6" dir="rtl">
        <div className="mx-auto max-w-md rounded-3xl border border-[#DDEFF2] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0E7C86] mb-3">
            <Loader2 className="h-6 w-6 animate-spin text-[#0E7C86]" />
          </div>
          <div className="text-sm font-black text-[#142B5F]">{t('loading')}</div>
          <p className="mt-1 text-xs text-slate-500">جاري التحقق من جلسة المسؤول وتجهيز الصلاحيات...</p>
        </div>
      </div>
    );
  }

  if (adminAccess === 'error') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6" dir="rtl">
        <div className="mx-auto max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <div className="text-sm font-black text-[#142B5F] mb-3">تعذر التحقق من جلسة المسؤول</div>
          <button
            type="button"
            onClick={checkSession}
            className="rounded-xl bg-[#0E7C86] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0c6b74] transition cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter basename={adminBasename}>
      <div className="min-h-screen bg-[#F6F8FA] text-[#142B5F] flex flex-col font-sans">
        {adminAccess === 'authorized' && (
          <header className="admin-shell-header sticky top-0 z-40 flex min-h-[73px] items-center justify-between gap-2 border-b border-[#142B5F]/10 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-[#F2CD78] shadow-sm overflow-hidden p-1 border border-[#D6A43B]/50 shrink-0">
                <img
                  src="/admin/brand/manaratak-logo.png"
                  alt="MANARATAK"
                  className="h-full w-full object-contain rounded-xl"
                  onError={(e) => {
                    e.currentTarget.classList.add('hidden');
                    const parent = e.currentTarget.parentElement;
                    if (parent && !parent.querySelector('.fallback-m')) {
                      const span = document.createElement('span');
                      span.className = 'fallback-m text-sm font-black text-[#F2CD78]';
                      span.textContent = 'M';
                      parent.appendChild(span);
                    }
                  }}
                />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-black tracking-tight text-[#142B5F] sm:text-lg">
                  {t('admin_title')}
                </h1>
                <p className="truncate text-[10px] font-bold text-[#0E7C86]">{t('admin_control_plane')}</p>
              </div>
            </div>
            {adminAccess === 'authorized' && (
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <a
                  href={(import.meta.env.VITE_PUBLIC_WEB_URL || '').replace(/\/$/, '') || '/'}
                  aria-label={language === 'ar' ? 'العودة للموقع الرئيسي' : 'Back to main site'}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#142B5F]/15 bg-[#F8FAFC] px-2.5 text-xs font-bold text-[#0E7C86] transition hover:border-[#0E7C86]/45 hover:bg-[#EDF8F9] shadow-xs sm:px-3.5"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {language === 'ar' ? 'العودة للموقع الرئيسي' : 'Back to main site'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')}
                  aria-label={t('admin_lang_switch')}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#142B5F]/15 bg-[#F8FAFC] px-2.5 text-xs font-bold text-[#142B5F] transition hover:border-[#D6A43B]/60 hover:bg-[#FBF9F4] shadow-xs sm:px-3.5"
                >
                  <Languages className="h-4 w-4 text-[#0E7C86]" />
                  <span className="hidden sm:inline">{t('admin_lang_switch')}</span>
                </button>
                {!localReadOnly && (
                  <button
                    type="button"
                    onClick={() => void lockAdmin()}
                    aria-label={t('lock')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200/90 bg-rose-50/90 px-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 shadow-xs sm:px-3.5"
                  >
                    <LockKeyhole className="h-4 w-4" />
                    <span className="hidden sm:inline">{t('lock')}</span>
                  </button>
                )}
              </div>
            )}
          </header>
        )}
        {localReadOnly && adminAccess === 'authorized' && (
          <div className="border-b border-[#D6A43B]/35 bg-[#F4D999]/18 px-6 py-3 text-center text-xs font-extrabold text-[#7A5A14]">
            {t('admin_local_readonly_notice')}
          </div>
        )}

        {adminAccess === 'authorized' ? (
          <AdminAuthorizationProvider permissions={adminPermissions}>
            <div className="flex flex-1 flex-col lg:flex-row">
            <AdminNavigation />
            <main className="admin-workspace admin-theme min-w-0 flex-1 p-4 sm:p-6">
                <AdminPermissionNotice />
                <MfaRequirementBanner/>
                <Routes>
                  <Route path="/" element={<Navigate to={firstAllowedAdminPath(adminPermissions) || '/dashboard'} replace />} />
                  <Route path="/dashboard" element={<RequireAdminPermission permission="admin:platform:manage"><AdminDashboardPage /></RequireAdminPermission>} />
                  <Route path="/review-queue" element={<RequireAdminPermission permission="admin:platform:manage"><AdminReviewQueuePage /></RequireAdminPermission>} />
                  <Route path="/imports" element={<RequireAdminPermission permission="admin:imports:manage"><ImportAdminPage /></RequireAdminPermission>} />
                  <Route path="/imports/scholarships" element={<RequireAdminPermission permission="admin:imports:manage"><ScholarshipImportCenterPage /></RequireAdminPermission>} />
                  <Route path="/imports/:domainKey" element={<RequireAdminPermission permission="admin:imports:manage"><DomainImportCenterPage /></RequireAdminPermission>} />
                  <Route path="/cross-module-integrity" element={<RequireAdminPermission permission="admin:platform:manage"><CrossModuleIntegrityPage /></RequireAdminPermission>} />
                  <Route path="/health-readiness" element={<RequireAdminPermission permission="admin:platform:manage"><AdminHealthReadinessPage /></RequireAdminPermission>} />
          <Route path="/notifications/*" element={<RequireAdminPermission permission="admin:platform:manage"><NotificationOperationsPage /></RequireAdminPermission>} />
                  <Route path="/scholarships" element={<RequireAdminPermission permission="admin:scholarships:manage"><ScholarshipListPage /></RequireAdminPermission>} />
                  <Route path="/scholarships/:id" element={<RequireAdminPermission permission="admin:scholarships:manage"><ScholarshipDetailPage /></RequireAdminPermission>} />
                  <Route path="/scholarships/:id/relationships" element={<RequireAdminPermission permission="admin:scholarships:manage"><ScholarshipRelationshipEditorPage /></RequireAdminPermission>} />
                  <Route path="/universities" element={<RequireAdminPermission permission="admin:universities:manage"><UniversityAdminPage /></RequireAdminPermission>} />
                  <Route path="/universities/:id" element={<RequireAdminPermission permission="admin:universities:manage"><UniversityRelationshipEditorPage /></RequireAdminPermission>} />
                  <Route path="/majors" element={<RequireAdminPermission permission="admin:majors:manage"><MajorAdminPage /></RequireAdminPermission>} />
                  <Route path="/majors/:id" element={<RequireAdminPermission permission="admin:majors:manage"><MajorDetailPage /></RequireAdminPermission>} />
                  <Route path="/translations" element={<RequireAdminPermission permission="admin:cms:manage"><AdminTranslationWorkspacePage /></RequireAdminPermission>} />
                  <Route path="/courses" element={<RequireAdminPermission permission="admin:courses:manage"><CourseListPage /></RequireAdminPermission>} />
                  <Route path="/courses/native" element={<RequireAdminPermission permission="admin:courses:manage"><CourseCatalogPage fixedScope="native" /></RequireAdminPermission>} />
                  <Route path="/courses/external" element={<RequireAdminPermission permission="admin:courses:manage"><CourseCatalogPage fixedScope="external" /></RequireAdminPermission>} />
                  <Route path="/courses/paid" element={<RequireAdminPermission permission="admin:courses:manage"><CoursePaidPreparationPage /></RequireAdminPermission>} />
                  <Route path="/courses/learning-paths" element={<RequireAdminPermission permission="admin:courses:manage"><CourseLearningPathsPage /></RequireAdminPermission>} />
                  <Route path="/courses/providers" element={<RequireAdminPermission permission="admin:courses:manage"><CourseProviderRegistryPage /></RequireAdminPermission>} />
                  <Route path="/courses/assigned" element={<RequireCourseWorkspace><AssignedCoursesPage /></RequireCourseWorkspace>} />
                  <Route path="/courses/:id/editor" element={<RequireCourseWorkspace><NativeCourseEditorPage /></RequireCourseWorkspace>} />
                  <Route path="/courses/:id" element={<RequireAdminPermission permission="admin:courses:manage"><CourseDetailPage /></RequireAdminPermission>} />
                  <Route path="/certificates" element={<RequireAdminPermission permission="admin:certificates:view"><CertificateAdminPage /></RequireAdminPermission>} />
                  <Route path="/certificates/templates/*" element={<RequireAdminPermission permission="admin:certificates:view"><CertificateAdminPage /></RequireAdminPermission>} />
                  <Route path="/certificates/issuers/*" element={<RequireAdminPermission permission="admin:certificates:view"><CertificateAdminPage /></RequireAdminPermission>} />
                  <Route path="/certificates/:id" element={<RequireAdminPermission permission="admin:certificates:view"><CertificateDetailPage /></RequireAdminPermission>} />
                  <Route path="/cms/*" element={<RequireAdminPermission permission="admin:cms:view"><CmsAdminPage /></RequireAdminPermission>} />
                  <Route path="/services" element={<RequireAdminPermission permission={['admin:services:manage','admin:services:requests:view','admin:services:operations:manage']}><ServicesAdminPage /></RequireAdminPermission>} />
                  <Route path="/services/requests/:requestReference" element={<RequireAdminPermission permission="admin:services:requests:view"><ServicesAdminPage /></RequireAdminPermission>} />
                  <Route path="/finance" element={<RequireAdminPermission permission="admin:finance:manage"><FinanceAdminPage /></RequireAdminPermission>} />
                  <Route path="/finance/records/:kind/:id" element={<RequireAdminPermission permission="admin:finance:manage"><FinanceRecordDetailPage /></RequireAdminPermission>} />
                  <Route path="/finance/invoices/:id" element={<RequireAdminPermission permission="admin:finance:manage"><FinanceInvoiceDetailPage /></RequireAdminPermission>} />
                  <Route path="/careers" element={<RequireAdminPermission permission="admin:careers:manage"><CareerAdminPage /></RequireAdminPermission>} />
                  <Route path="/international-tests" element={<RequireAdminPermission permission="admin:international-tests:manage"><InternationalTestsAdminPage /></RequireAdminPermission>} />
                  <Route path="/international-tests/:id" element={<RequireAdminPermission permission="admin:international-tests:manage"><InternationalTestDetailPage /></RequireAdminPermission>} />
                  <Route path="/ai" element={<RequireAdminPermission permission="admin:ai:view"><AIGovernancePage /></RequireAdminPermission>} />
                  <Route path="/ai/:section" element={<RequireAdminPermission permission="admin:ai:view"><AIGovernancePage /></RequireAdminPermission>} />
                  <Route path="/ai-governance" element={<Navigate to="/ai" replace />} />
                  <Route
                    path="/student-tools"
                    element={
                      <RequireAdminPermission permission="admin:student-tools:view">
                        <StudentToolsAdminPage />
                      </RequireAdminPermission>
                    }
                  />
                  <Route
                    path="/student-tools/:toolKey"
                    element={
                      <RequireAdminPermission permission="admin:student-tools:view">
                        <StudentToolsAdminPage />
                      </RequireAdminPermission>
                    }
                  />
                  <Route path="/study-destinations" element={<RequireAdminPermission permission="admin:study-destinations:read"><StudyDestinationsAdminPage /></RequireAdminPermission>} />
                  <Route path="/study-destinations/:countryIso2Code" element={<RequireAdminPermission permission="admin:study-destinations:read"><StudyDestinationDetailPage /></RequireAdminPermission>} />
                  <Route path="/identities" element={<RequireAdminPermission permission="admin:identities:manage"><StaffIdentityWorkspace /></RequireAdminPermission>} />
                  <Route path="/identities/:identityId" element={<RequireAdminPermission permission="admin:identities:manage"><StaffIdentityWorkspace /></RequireAdminPermission>} />
                  <Route path="/security" element={<AccountSecurityPage />} />
                  <Route path="/authorization" element={<RequireAdminPermission permission="admin:authorization:manage"><AuthorizationAdminPage /></RequireAdminPermission>} />
                  <Route path="/audit" element={<RequireAdminPermission permission={["admin:audit:manage", "admin:audit:cases:view", "admin:audit:alerts:manage", "admin:audit:retention:manage"]}><AuditCenterPage /></RequireAdminPermission>} />
                  <Route path="/assets" element={<RequireAdminPermission permission="admin:assets:manage"><AssetAdminPage /></RequireAdminPermission>} />
                  <Route path="/student-document-reviews" element={<RequireAdminPermission permission="admin:students:documents:review"><StudentDocumentReviewPanel/></RequireAdminPermission>}/>
                  <Route path="/students" element={<RequireAdminPermission permission={["admin:students:support", "admin:students:support:cases:view", "admin:students:support:settings", "admin:students:support:metrics"]}><StudentSupportAdminPage /></RequireAdminPermission>} />
                  <Route path="/students/support" element={<RequireAdminPermission permission={["admin:students:support", "admin:students:support:cases:view", "admin:students:support:settings", "admin:students:support:metrics"]}><StudentSupportAdminPage /></RequireAdminPermission>} />
                  <Route path="/settings" element={<RequireAdminPermission permission="admin:settings:manage"><SettingsAdminPage /></RequireAdminPermission>} />
                  <Route path="/settings/reference-data" element={<RequireAdminPermission permission="admin:reference-data:manage"><ReferenceDataAdminPage /></RequireAdminPermission>} />
                  <Route path="/reference-data" element={<RequireAdminPermission permission="admin:reference-data:manage"><ReferenceDataAdminPage /></RequireAdminPermission>} />
                  <Route path="/academic-taxonomy" element={<RequireAdminPermission permission="admin:academic-taxonomy:manage"><AcademicTaxonomyAdminPage /></RequireAdminPermission>} />
                  <Route path="/academic-taxonomy/:nodeId" element={<RequireAdminPermission permission="admin:academic-taxonomy:manage"><AcademicTaxonomyDetailPage /></RequireAdminPermission>} />
                  <Route path="*" element={<Navigate to={firstAllowedAdminPath(adminPermissions) || '/dashboard'} replace />} />
                </Routes>
              </main>
            </div>
          </AdminAuthorizationProvider>
        ) : (
          <main className="flex-1 p-6 flex items-center justify-center">
            {adminAccess === 'loading' ? (
              <div className="mx-auto mt-20 max-w-md rounded-3xl border border-[#DDEFF2] bg-white p-8 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0E7C86] mb-3">
                  <Loader2 className="h-6 w-6 animate-spin text-[#0E7C86]" />
                </div>
                <div className="text-sm font-black text-[#142B5F]">{t('loading')}</div>
                <p className="mt-1 text-xs text-slate-500">جاري التحقق من جلسة المسؤول وتجهيز الصلاحيات...</p>
              </div>
            ) : adminAccess === 'error' ? (
              <button type="button" onClick={checkSession} className="rounded-xl bg-white p-4 text-sm font-bold text-[#142B5F]">تعذر التحقق من الجلسة. أعد المحاولة.</button>
            ) : null}
          </main>
        )}
      </div>
    </BrowserRouter>
  );
}

function AdminPermissionNotice() {
  const location = useLocation();
  const deniedPermission = (location.state as { deniedPermission?: string } | null)?.deniedPermission;
  if (!deniedPermission) return null;
  return (
    <p
      role="status"
      className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-900"
    >
      لا تملك صلاحية هذا القسم. نُقلت إلى قسم متاح لحسابك.
    </p>
  );
}

function clearAdminSession() {
  try {
    sessionStorage.removeItem('manaratak_admin_bearer_token');
    sessionStorage.removeItem('manaratak_access_token');
    sessionStorage.removeItem('manaratak_refresh_token');
    sessionStorage.removeItem('manaratak_admin_bearer');
  } catch {}
  try {
    localStorage.removeItem('manaratak_admin_access');
    localStorage.removeItem('manaratak_admin_bearer');
    localStorage.removeItem('manaratak_admin_bearer_token');
    localStorage.removeItem('manaratak_access_token');
    localStorage.removeItem('manaratak_refresh_token');
    localStorage.removeItem('manaratak_admin_permissions');
  } catch {}
}

async function verifyAdminSession(): Promise<{ kind: 'authorized'; permissions: string[] } | { kind: 'student' | 'noAdmin' | 'unauthorized' | 'error' }> {
  try {
    const response = await adminApiClient.request<{
      data?: { effectivePermissions?: string[]; roles?: string[]; roleNames?: string[] };
    }>('/auth/me');
    const permissions = response.data?.effectivePermissions || [];
    if (firstAllowedAdminPath(permissions)) return { kind: 'authorized', permissions };
    const roles = response.data?.roles || [];
    const roleNames = response.data?.roleNames || [];
    return {
      kind:
        roles.includes('student') || roleNames.some((name) => /^(student|طالب)$/i.test(name.trim()))
          ? 'student'
          : 'noAdmin',
    };
  } catch (error) {
    return { kind: String(error).includes('[401]') ? 'unauthorized' : 'error' };
  }
}

interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class AdminErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[AdminErrorBoundary] Uncaught error in Admin component:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-[#142B5F]">
          <div className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-7 shadow-sm text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <span className="text-xl font-bold">!</span>
            </div>
            <h1 className="text-xl font-black text-slate-800">حدث خطأ أثناء تحميل لوحة الإدارة</h1>
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              {this.state.error?.message || 'تعذر عرض الصفحة المطلوبة بسبب خطأ غير متوقع.'}
            </p>
            <div className="mt-5 flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
                className="rounded-xl bg-[#0E7C86] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0c6b74] transition cursor-pointer"
              >
                إعادة المحاولة
              </button>
              <a
                href="/admin/login"
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                تسجيل الدخول
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AdminErrorBoundary>
      <I18nProvider>
        <AdminLayout />
      </I18nProvider>
    </AdminErrorBoundary>
  );
}
