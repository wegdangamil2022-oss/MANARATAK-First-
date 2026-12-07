import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CertificateRenderInput } from '@manaratak/domain';
import { OFFICIAL_HTML_CERTIFICATE_DESIGN } from '@manaratak/shared';
import { OfficialHtmlCertificateRenderer } from '../../src/certificates/OfficialHtmlCertificateRenderer';

describe('OfficialHtmlCertificateRenderer', () => {
  it('loads the clean extracted HTML template from assets/certificate and binds CertificateRenderInput', async () => {
    const templatePath = resolve(
      process.cwd(),
      'assets/certificate/manaratak_certificate_template.html',
    );
    expect(existsSync(templatePath)).toBe(true);

    const renderer = new OfficialHtmlCertificateRenderer({
      templatePath,
      defaultAssetBaseUrl: '/assets/certificate/',
    });

    const renderInput = {
      certificate: {
        id: 'cert-1',
        publicId: 'pub-1',
        serialNumber: 'MNR-CRS-2026-777',
        recipientDisplayName: 'عبدالله صالح',
        achievementDisplayName: 'دورة مهارات الكتابة الأكاديمية',
        issuedAt: new Date('2026-12-07T00:00:00Z'),
        issuerName: 'MANARATAK',
        verificationUrl: 'https://manaratak.org/certificates/verify?code=VERIFY777',
        metadata: {
          signedEnvelope: {
            recipient: {
              displayNames: {
                ar: 'عبدالله صالح',
                en: 'Abdullah Saleh',
              },
            },
            achievement: {
              displayNames: {
                ar: 'دورة مهارات الكتابة الأكاديمية',
                en: 'Academic Writing Skills',
              },
            },
          },
        },
      },
      templateVersion: {
        id: 'tv-1',
        versionNumber: '1.0.0',
        language: 'BILINGUAL',
        layout: 'LANDSCAPE',
        titleAr: 'شهادة إتمام',
        titleEn: 'Certificate of Completion',
        bodyAr:
          'وتُمنح هذه الشهادة تقديراً لإتمام الدورة بنجاح، والجهود المبذولة في تطوير المعارف والمهارات والالتزام بالتعلّم والنمو الأكاديمي.',
        bodyEn:
          'This certificate is awarded in recognition of the successful completion of the course and the demonstrated commitment to continuous learning and academic growth.',
        signatoryNameAr: 'إدارة منصة منارتك',
        signatoryNameEn: 'MANARATAK Administration',
        metadata: { designId: OFFICIAL_HTML_CERTIFICATE_DESIGN },
      },
    } as unknown as CertificateRenderInput;

    const html = await renderer.renderFromCertificateInput(renderInput);

    expect(html).toContain('عبدالله صالح');
    expect(html).toContain('Abdullah Saleh');
    expect(html).toContain('دورة مهارات الكتابة الأكاديمية');
    expect(html).toContain('Academic Writing Skills');
    expect(html).toContain('MNR-CRS-2026-777');
    expect(html).toContain('2026-12-07');
    expect(html).toContain('/assets/certificate/logo-emblem.svg');
    expect(html).toContain('/assets/certificate/watermark.svg');
    expect(html).toContain('aria-label="QR code"');
    expect(html).not.toContain(';base64,');
  });
});
