import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminAuthorizationProvider } from '../security/AdminAuthorizationContext';
import {
  AdminCustomStudentNotificationModal,
  AdminRequestOneUploadDeliveryPanel,
  AdminRequestUnifiedChatPanel,
} from './ServiceRequestV9BridgePanels';

describe('Admin V9 Service Request Bridge Panels', () => {
  it('renders unified permanent student conversation panel inside request details', () => {
    const html = renderToStaticMarkup(
      <AdminAuthorizationProvider permissions={['admin:students:support:cases:notes']}>
        <AdminRequestUnifiedChatPanel
          requestId="req-1"
          requestPublicId="MN-501"
          studentDisplayName="أحمد العلي"
        />
      </AdminAuthorizationProvider>,
    );
    expect(html).toContain('أحمد العلي');
    expect(html).toContain('#MN-501');
    expect(html).toContain('رسائل هذا الطلب فقط');
    expect(html).toContain('ملاحظة داخلية');
    expect(html).toContain('إرسال للمحادثة الموحدة');
  });

  it('renders 1-upload -> 3-mode file delivery panel inside request details', () => {
    const html = renderToStaticMarkup(
      <AdminRequestOneUploadDeliveryPanel
        requestId="req-1"
        requestPublicId="MN-501"
      />,
    );
    expect(html).toContain('1. إرسال في المحادثة فقط');
    expect(html).toContain('2. تسليم رسمي داخل الطلب فقط');
    expect(html).toContain('3. تسليم رسمي + إرسال للمحادثة');
    expect(html).toContain('تنفيذ التسليم');
  });

  it('renders V6.0 custom student notification modal with auto-bound recipient and optional unified chat checkbox', () => {
    const html = renderToStaticMarkup(
      <AdminCustomStudentNotificationModal
        open={true}
        onClose={() => {}}
        requestId="req-1"
        requestPublicId="MN-501"
        serviceTitle="التقديم على منحة CSC"
        studentDisplayName="أحمد العلي"
      />,
    );
    expect(html).toContain('إنشاء إشعار مخصص للطالب');
    expect(html).toContain('أحمد العلي');
    expect(html).toContain('#MN-501');
    expect(html).toContain('إظهار في «إشعاراتي» للطالب (أساسي)');
    expect(html).toContain('إرسال أيضًا إلى محادثة الطالب الموحدة (اختياري)');
  });
});
