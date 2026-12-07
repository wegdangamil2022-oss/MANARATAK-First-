import { describe, expect, it } from 'vitest';
import { createQrMatrix } from '../../src/qr/qrCode';
import {
  OFFICIAL_HTML_CERTIFICATE_DESIGN,
  formatCertificateIssueDate,
  populateOfficialCertificateTemplate,
  renderOfficialCertificateHtml,
} from '../../src/certificates/officialHtmlCertificateTemplate';

describe('official HTML certificate template', () => {
  it('binds student name, course name, issue date, certificate number, and QR without Base64 bloat', () => {
    const html = renderOfficialCertificateHtml({
      studentNameAr: 'أحمد محمد علي',
      studentNameEn: 'Ahmed Mohammed Ali',
      courseNameAr: 'إدارة المشاريع الاحترافية',
      courseNameEn: 'Professional Project Management',
      issueDate: new Date('2026-12-07T00:00:00Z'),
      certificateNumber: 'MNR-CRS-2026-0042',
      verificationUrl: 'https://manaratak.org/certificates/verify?code=MNR0042',
      assetBaseUrl: '/assets/certificate/',
    });

    expect(html).toContain(`data-design-id="${OFFICIAL_HTML_CERTIFICATE_DESIGN}"`);
    expect(html).toContain('أحمد محمد علي');
    expect(html).toContain('Ahmed Mohammed Ali');
    expect(html).toContain('إدارة المشاريع الاحترافية');
    expect(html).toContain('Professional Project Management');
    expect(html).toContain('2026-12-07');
    expect(html).toContain('MNR-CRS-2026-0042');
    expect(html).toContain('src="/assets/certificate/logo-emblem.svg"');
    expect(html).toContain('src="/assets/certificate/watermark.svg"');
    expect(html).toContain('url(/assets/certificate/ibm-plex-sans-arabic-700-arabic.woff2)');
    expect(html).toContain('aria-label="QR code"');
    expect(html).not.toContain(';base64,');
  });

  it('escapes HTML payloads and rejects unsafe signature URLs', () => {
    const html = renderOfficialCertificateHtml({
      studentName: '<script>alert(1)</script>',
      courseName: 'Course & "Quotes"',
      certificateNumber: 'MNR-XSS-1',
      issueDate: '2026-12-07',
      signatureUrl: 'javascript:alert(1)',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Course &amp; &quot;Quotes&quot;');
    expect(html).not.toContain('javascript:');
  });

  it('populates a clean template HTML string via data-cert-field attributes and rewrites relative asset paths', () => {
    const blank = renderOfficialCertificateHtml({ assetBaseUrl: './' });
    const populated = populateOfficialCertificateTemplate(blank, {
      studentName: 'سارة خالد',
      courseName: 'تحليل البيانات',
      certificateNumber: 'MNR-2026-999',
      issueDate: '2026-11-15T10:30:00Z',
      assetBaseUrl: '/admin/assets/certificate/',
    });

    expect(populated).toContain('سارة خالد');
    expect(populated).toContain('تحليل البيانات');
    expect(populated).toContain('MNR-2026-999');
    expect(populated).toContain('2026-11-15');
    expect(populated).toContain('/admin/assets/certificate/logo-emblem.svg');
    expect(populated).toContain('/admin/assets/certificate/alexandria-300-arabic.woff2');
    expect(populated).not.toContain('./logo-emblem.svg');
  });

  it('formats dates consistently', () => {
    expect(formatCertificateIssueDate(new Date('2026-12-07T12:00:00Z'))).toBe('2026-12-07');
    expect(formatCertificateIssueDate('2026-12-07T08:15:00.000Z')).toBe('2026-12-07');
    expect(formatCertificateIssueDate('07/12/2026')).toBe('07/12/2026');
    expect(formatCertificateIssueDate(null)).toBe('');
  });

  it('supports both standard and longer production verification URLs up to 106 bytes in QR generation', () => {
    const standardUrl = 'https://manaratak.org/certificates/verify?code=MNR-1234567890ABCDEF12';
    const longUrl = 'https://manaratak-production.up.railway.app/certificates/verify?code=MNR-1234567890ABCDEF12';
    expect(createQrMatrix(standardUrl).length).toBe(33);
    expect(createQrMatrix(longUrl).length).toBe(37);
    const html = renderOfficialCertificateHtml({
      studentName: 'سارة',
      courseName: 'الدورة',
      certificateNumber: 'MNR-LONG-QR',
      verificationUrl: longUrl,
    });
    expect(html).toContain('aria-label="QR code"');
  });
});
