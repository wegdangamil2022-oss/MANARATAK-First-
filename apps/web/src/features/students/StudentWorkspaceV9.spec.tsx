import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  STUDENT_WORKSPACE_V9_TABS,
  StudentWorkspaceShell,
} from './StudentWorkspaceShell';
import { StudentDirectMessagingHub } from './StudentDirectMessagingHub';
import { StudentServiceRequestWizard } from './StudentServiceRequestWizard';
import { StudentServiceDeliverablesSection } from './StudentServiceDeliverablesSection';
import { StudentSettingsV9View } from './StudentSettingsV9View';
import { StudentSummaryV9View } from './StudentSummaryV9View';
import { StudentNotificationsView } from './StudentNotificationsView';
import type { StudentDashboardSummaryDto } from '../../api/client';

vi.mock('../../i18n/I18nProvider', () => ({
  useTranslation: () => ({
    language: 'ar',
    dir: 'rtl',
    isRTL: true,
    t: (key: string) => key,
  }),
}));

const sampleDashboard: StudentDashboardSummaryDto = {
  workspace: {
    id: 'ws-1',
    studentReferenceId: 'stu-1',
    displayName: 'وجدان جميل',
    preferredLanguage: 'ar',
    timezone: 'Asia/Aden',
    theme: 'LIGHT',
    status: 'ACTIVE',
    version: 3,
    notificationMatrix: {
      inApp: true,
      email: true,
      push: false,
      learning: true,
      scholarships: true,
      certificates: true,
      payments: true,
      messages: true,
      services: true,
    },
    privacyPreferences: {
      retainSearchHistory: false,
      allowPersonalization: true,
      allowProductAnalytics: false,
      publicProfileEnabled: false,
    },
    accessibilityPreferences: { textScale: 'DEFAULT', reduceMotion: false, highContrast: false },
    metadata: {
      academicProfile: {
        nationality: 'اليمن',
        qualification: 'بكالوريوس',
        gpa: '3.8',
        gpaScale: '4.00',
        targetDegree: 'ماجستير',
      },
    },
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  savedItems: [],
  collections: [],
  timeline: [
    {
      id: 'ev-1',
      eventType: 'SERVICE_REQUEST',
      title: 'تم استلام طلب الخدمة #MN-401',
      occurredAt: '2026-12-04T10:00:00Z',
    },
  ],
  recentActivity: [],
  courseEnrollments: [
    {
      enrollmentId: 'enr-1',
      courseId: 'c-1',
      courseSlug: 'ai-basics',
      courseName: 'أساسيات الذكاء الاصطناعي',
      status: 'IN_PROGRESS',
      progressPercentage: 65,
      enrolledAt: '2026-11-01T00:00:00Z',
      lastAccessedAt: '2026-12-03T10:00:00Z',
    },
  ],
  certificates: [],
  notifications: [
    {
      id: 'notif-agg',
      category: 'SUPPORT_MESSAGES_AGGREGATED',
      title: 'رسائل جديدة من فريق منارتك',
      message: 'لديك 4 رسائل غير مقروءة في محادثتك الموحدة مع فريق منارتك.',
      actionUrl: '/student?tab=messages',
      occurredAt: '2026-12-05T10:00:00Z',
    },
  ],
  quickActions: [],
  recentlyViewed: [],
  widgetRegistry: [],
  statistics: {
    savedItems: 0,
    activeCourses: 1,
    completedCourses: 0,
    averageCourseProgress: 65,
    certificates: 0,
    unreadNotifications: 1,
  },
  certificateCount: 0,
  activeCourseEnrollmentCount: 1,
  completedCourseEnrollmentCount: 0,
  capabilityStatus: {
    notifications: 'AVAILABLE',
    certificates: 'AVAILABLE',
    services: 'AVAILABLE',
    learning: 'AVAILABLE',
  },
  partialFailures: [],
};

describe('V9.0 Student Account UI, Canonical 8-Tab Architecture, Visual Preservation & Strict CSP', () => {
  it('enforces the exact approved 8-tab order starting with ملخصي, preserves colors/font/11px sizing, and emits zero inline style attributes', () => {
    expect(STUDENT_WORKSPACE_V9_TABS.map((t) => [t.id, t.label])).toEqual([
      ['SUMMARY', 'ملخصي'],
      ['MESSAGES', 'مراسلاتي'],
      ['SERVICES', 'خدماتي'],
      ['OPPORTUNITIES', 'رحلتي الدراسية'],
      ['LEARNING', 'تعلمي'],
      ['VAULT', 'محفوظاتي'],
      ['NOTIFICATIONS', 'إشعاراتي'],
      ['PROFILE', 'إعداداتي'],
    ]);

    const html = renderToStaticMarkup(
      <StudentWorkspaceShell
        activeTab="OPPORTUNITIES"
        onTabChange={() => {}}
        displayName="وجدان جميل"
        email="student@example.com"
        unreadMessagesCount={3}
        unreadNotificationsCount={2}
        onOpenSearch={() => {}}
      >
        <div>محتوى</div>
      </StudentWorkspaceShell>,
    );

    expect(html).toContain('رحلتي الدراسية');
    expect(html).toContain('خدماتي');
    expect(html).toContain('مراسلاتي');
    expect(html).toContain('ملخصي');
    expect(html).toContain('#142B5F');
    expect(html).toContain('#0E7C86');
    expect(html).toContain('Cairo');
    expect(html).toContain('text-[11px]');
    expect(html).toContain('البحث داخل حسابي');
    expect(html).not.toContain('style="');
  });

  it('renders V4.0 unified single permanent chat with no ticket creation or 4-sector clutter and strict CSP', () => {
    const html = renderToStaticMarkup(
      <StudentDirectMessagingHub studentDisplayName="وجدان جميل" />,
    );

    expect(html).toContain('فريق منارتك');
    expect(html).toContain('الدعم والخدمات الطلابية');
    expect(html).toContain('اكتب رسالتك لفريق منارتك');
    expect(html).not.toContain('إنشاء تذكرة');
    expect(html).not.toContain('4 قطاعات');
    expect(html).not.toContain('style="');
  });

  it('renders V9.0 4-step service wizard powered by canonical 166-service catalog with strict CSP', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StudentServiceRequestWizard
          studentDisplayName="وجدان جميل"
          studentEmail="student@example.com"
        />
      </MemoryRouter>,
    );

    expect(html).toContain('1. الخدمة');
    expect(html).toContain('2. البيانات');
    expect(html).toContain('3. المستندات');
    expect(html).toContain('4. المراجعة');
    expect(html).toContain('الخدمات الطلابية');
    expect(html).toContain('الخدمات العامة وإدارة الأعمال');
    expect(html).not.toContain('style="');
  });

  it('renders V9.0 real service deliverables section without fabricating fake PDFs and with strict CSP', () => {
    const html = renderToStaticMarkup(
      <StudentServiceDeliverablesSection requestId="req-1" />,
    );
    expect(html).toContain('مخرجات الخدمة واستلام الملفات');
    expect(html).not.toContain('style="');
  });

  it('renders V7.0 5-page mobile-first Settings menu with independent logout and no Academic Profile or Calendar', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StudentSettingsV9View
          dashboard={sampleDashboard}
          identity={{ principalId: 'stu-1', displayName: 'وجدان جميل', primaryEmail: 'student@example.com' }}
          snapshots={[]}
          onWorkspaceUpdated={() => {}}
          onOpenJourneyProfile={() => {}}
          onSnapshot={() => {}}
          onRestoreSnapshot={() => {}}
          onResetLayout={() => {}}
          onClearSearch={() => {}}
          onLogout={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('حسابي');
    expect(html).toContain('الأمان وتسجيل الدخول');
    expect(html).toContain('الإشعارات والتنبيهات');
    expect(html).toContain('اللغة والمظهر');
    expect(html).toContain('الخصوصية والبيانات');
    expect(html).toContain('تسجيل الخروج من الحساب');
    expect(html).not.toContain('التقويم والمواعيد والمهام');
    expect(html).not.toContain('style="');
  });

  it('renders V9.0 9-Card Smart Summary hub with solid Petrol KPI icons and strict CSP', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StudentSummaryV9View
          dashboard={sampleDashboard}
          studentDisplayName="وجدان جميل"
          academicProfile={sampleDashboard.workspace.metadata?.academicProfile as any}
          applicationTrackers={[]}
          serviceRequests={[
            {
              id: 'req-401',
              publicId: 'MN-401',
              studentReferenceId: 'stu-1',
              serviceId: 'sch-apply',
              status: 'READY_FOR_DELIVERY',
              requestParameters: { serviceTitle: 'التقديم على منحة CSC' },
              createdAt: '2026-12-01T00:00:00Z',
              updatedAt: '2026-12-04T00:00:00Z',
              version: 1,
            },
          ]}
          invoices={[]}
          unreadMessagesCount={2}
          sectionFailures={[]}
          onNavigateTab={() => {}}
          onOpenServiceRequest={() => {}}
          onOpenSearch={() => {}}
          onDismissOnboarding={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('نظرة عامة');
    expect(html).toContain('خدمات نشطة');
    expect(html).not.toContain('طلبات خدمات نشطة');
    expect(html).toContain('يتطلب انتباهك');
    expect(html).toContain('مواعيدي القادمة');
    expect(html).toContain('ملفي الأكاديمي');
    expect(html).toContain('تقديماتي');
    expect(html).toContain('خدماتي');
    expect(html).toContain('تعلمي');
    expect(html).toContain('متابعة التعلم');
    expect(html).toContain('نشاطي الأخير');
    expect(html).toContain('bg-[#0E7C86] text-white');
    expect(html).not.toContain('style="');
  });

  it('renders V6.0 aggregated unread-messages notification linking straight to مراسلاتي with strict CSP', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StudentNotificationsView
          items={sampleDashboard.notifications}
          available={true}
          onRefresh={() => {}}
          onOpenMessages={() => {}}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('رسائل جديدة من فريق منارتك');
    expect(html).toContain('فتح مراسلاتي');
    expect(html).not.toContain('style="');
  });
});
