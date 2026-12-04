import { describe, it, expect } from 'vitest';
import {
  sanitizeAttachmentFilename,
  validateAttachmentUpload,
  SUPPORT_ATTACHMENT_MAX_BYTES,
} from './supportAttachments.js';

describe('supportAttachments validation', () => {
  it('accepts valid PDF, PNG, JPEG, WEBP, and DOCX magic bytes', () => {
    const pdf = Buffer.from('%PDF-1.7\n%test', 'ascii');
    const pdfResult = validateAttachmentUpload(pdf, 'application/pdf', 'Admission Letter.pdf');
    expect(pdfResult.mimeType).toBe('application/pdf');
    expect(pdfResult.filename).toBe('Admission Letter.pdf');
    expect(pdfResult.byteSize).toBe(pdf.length);
    expect(pdfResult.sha256).toHaveLength(64);

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validateAttachmentUpload(png, 'image/png', 'passport.png').mimeType).toBe('image/png');

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    expect(validateAttachmentUpload(jpeg, 'image/jpeg', 'photo.jpg').mimeType).toBe('image/jpeg');

    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBPdata', 'binary');
    expect(validateAttachmentUpload(webp, 'image/webp', 'scan.webp').mimeType).toBe('image/webp');

    const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    expect(
      validateAttachmentUpload(
        docx,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'cv.docx',
      ).mimeType,
    ).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  });

  it('rejects spoofed signatures and disallowed MIME types (HTML/SVG/JS)', () => {
    const html = Buffer.from('<script>alert(1)</script>', 'utf8');
    expect(() => validateAttachmentUpload(html, 'text/html', 'xss.html')).toThrow(
      'SUPPORT_ATTACHMENT_TYPE_UNSUPPORTED',
    );
    expect(() => validateAttachmentUpload(html, 'image/svg+xml', 'xss.svg')).toThrow(
      'SUPPORT_ATTACHMENT_TYPE_UNSUPPORTED',
    );
    expect(() => validateAttachmentUpload(html, 'application/pdf', 'fake.pdf')).toThrow(
      'SUPPORT_ATTACHMENT_SIGNATURE_INVALID',
    );
  });

  it('rejects empty and oversized files and sanitizes dangerous filenames', () => {
    expect(() => validateAttachmentUpload(Buffer.alloc(0), 'application/pdf', 'empty.pdf')).toThrow(
      'SUPPORT_ATTACHMENT_SIZE_INVALID',
    );
    const oversized = Buffer.alloc(SUPPORT_ATTACHMENT_MAX_BYTES + 1);
    oversized.write('%PDF-', 0, 'ascii');
    expect(() => validateAttachmentUpload(oversized, 'application/pdf', 'huge.pdf')).toThrow(
      'SUPPORT_ATTACHMENT_SIZE_INVALID',
    );
    expect(sanitizeAttachmentFilename('../../etc/passwd<>"\u0000.pdf')).toBe('.._.._etc_passwd.pdf');
    expect(sanitizeAttachmentFilename('كشف الدرجات.pdf')).toBe('كشف الدرجات.pdf');
  });
});
