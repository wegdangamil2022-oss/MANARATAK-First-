import { createQrMatrix, qrMatrixToSvg } from '../qr/qrCode';
import { resolveBilingualStudentName } from './bilingualName';

/** Design identity for the official A4 Landscape bilingual HTML certificate template. */
export const OFFICIAL_HTML_CERTIFICATE_DESIGN = 'manaratak-official-html-2026-v1';

export const officialHtmlCertificateDefaults = {
  titleAr: 'شهادة إتمام',
  titleEn: 'Certificate of Completion',
  leadAr: 'تشهد منصة منارتك التعليمية بأن',
  leadEn: 'MANARATAK Educational Platform hereby certifies that',
  subAr: 'قد أتمّ بنجاح متطلبات دورة',
  subEn: 'has successfully completed the course',
  bodyAr:
    'وتُمنح هذه الشهادة تقديراً لإتمام الدورة بنجاح، والجهود المبذولة في تطوير المعارف والمهارات والالتزام بالتعلّم والنمو الأكاديمي.',
  bodyEn:
    'This certificate is awarded in recognition of the successful completion of the course and the demonstrated commitment to continuous learning and academic growth.',
  signatoryNameAr: 'إدارة منصة منارتك',
  signatoryNameEn: 'MANARATAK Administration',
} as const;

export interface OfficialCertificateInput {
  /** Primary student full name (used for both sides unless language-specific overrides are provided). */
  studentName?: string | null;
  studentNameAr?: string | null;
  studentNameEn?: string | null;
  /** Primary course or program name (used for both sides unless language-specific overrides are provided). */
  courseName?: string | null;
  courseNameAr?: string | null;
  courseNameEn?: string | null;
  /** Issue date as ISO string, formatted string, or Date instance. */
  issueDate?: string | Date | null;
  /** Certificate serial / reference number. */
  certificateNumber?: string | null;
  /** Public verification URL encoded into the inline QR code. */
  verificationUrl?: string | null;
  titleAr?: string | null;
  titleEn?: string | null;
  leadAr?: string | null;
  leadEn?: string | null;
  subAr?: string | null;
  subEn?: string | null;
  bodyAr?: string | null;
  bodyEn?: string | null;
  signatoryNameAr?: string | null;
  signatoryNameEn?: string | null;
  /** Optional signature image URL (safe http/https/relative/data-image URL only). */
  signatureUrl?: string | null;
  /**
   * Base path for the extracted fonts and SVG emblems (e.g. './', '/assets/certificate/',
   * or '/admin/assets/certificate/'). Defaults to './'.
   */
  assetBaseUrl?: string;
}

const CERTIFICATE_ASSET_FILES = [
  'ibm-plex-sans-arabic-400-arabic.woff2',
  'ibm-plex-sans-arabic-400-latin.woff2',
  'ibm-plex-sans-arabic-500-arabic.woff2',
  'ibm-plex-sans-arabic-500-latin.woff2',
  'ibm-plex-sans-arabic-600-arabic.woff2',
  'ibm-plex-sans-arabic-600-latin.woff2',
  'ibm-plex-sans-arabic-700-arabic.woff2',
  'ibm-plex-sans-arabic-700-latin.woff2',
  'plus-jakarta-sans-600-latin.woff2',
  'alexandria-300-arabic.woff2',
  'alexandria-300-latin.woff2',
  'watermark.svg',
  'logo-emblem.svg',
  'signature-official.png',
] as const;

const ARABIC_UNICODE_RANGE =
  'U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC, U+102E0-102FB, U+10E60-10E7E, U+10EC2-10EC7, U+10EC9-10EEE, U+10EF0-10EFF, U+1EE00-1EE03, U+1EE05-1EE1F, U+1EE21-1EE22, U+1EE24, U+1EE27, U+1EE29-1EE32, U+1EE34-1EE37, U+1EE39, U+1EE3B, U+1EE42, U+1EE47, U+1EE49, U+1EE4B, U+1EE4D-1EE4F, U+1EE51-1EE52, U+1EE54, U+1EE57, U+1EE59, U+1EE5B, U+1EE5D, U+1EE5F, U+1EE61-1EE62, U+1EE64, U+1EE67-1EE6A, U+1EE6C-1EE72, U+1EE74-1EE77, U+1EE79-1EE7C, U+1EE7E, U+1EE80-1EE89, U+1EE8B-1EE9B, U+1EEA1-1EEA3, U+1EEA5-1EEA9, U+1EEAB-1EEBB, U+1EEF0-1EEF1';
const LATIN_UNICODE_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

export function escapeCertificateHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
}

export function normalizeCertificateAssetBaseUrl(baseUrl?: string): string {
  const trimmed = (baseUrl ?? './').trim();
  if (!trimmed) return './';
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

export function formatCertificateIssueDate(value?: string | Date | null): string {
  if (!value) return '';
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : '';
  }
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (Number.isFinite(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  }
  return trimmed;
}

function sanitizeImageUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    /^data:image\/(png|jpeg|svg\+xml|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

function buildQrMarkup(verificationUrl?: string | null): string {
  const value = verificationUrl?.trim();
  if (!value) return '';
  try {
    const matrix = createQrMatrix(value);
    return qrMatrixToSvg(matrix, {
      moduleSize: 2,
      quietZone: 2,
      foreground: '#142B5F',
      background: '#FFFFFF',
    });
  } catch {
    return '';
  }
}

function buildSignatureMarkup(signatureUrl: string | null | undefined, assetBaseUrl: string): string {
  // Default to the official transparent signature when signatureUrl is omitted (undefined).
  // Passing null or '' explicitly hides the signature; passing an unsafe URL is rejected.
  const candidate = signatureUrl === undefined ? `${assetBaseUrl}signature-official.png` : signatureUrl;
  const safeUrl = sanitizeImageUrl(candidate);
  if (!safeUrl) return '';
  return `<img src="${escapeCertificateHtml(safeUrl)}" alt="توقيع إدارة منصة منارتك"/>`;
}

function computeAdaptiveStyle(value: string, threshold: number, minPx: number, maxPx: number): string {
  const len = Array.from(value.trim()).length;
  if (len <= threshold) return '';
  const scaled = Math.max(minPx, Math.round(maxPx * (threshold / len)));
  return ` style="font-size:${scaled}px"`;
}

function resolveFields(input: OfficialCertificateInput) {
  const hasAnyStudent = Boolean(
    input.studentName?.trim() || input.studentNameAr?.trim() || input.studentNameEn?.trim(),
  );
  const bilingualStudent = hasAnyStudent
    ? resolveBilingualStudentName({
        primaryName: input.studentName,
        nameAr: input.studentNameAr,
        nameEn: input.studentNameEn,
      })
    : { ar: '', en: '' };
  const studentNameAr = bilingualStudent.ar;
  const studentNameEn = bilingualStudent.en;

  const primaryCourse = input.courseName?.trim() || '';
  const courseNameAr = input.courseNameAr?.trim() || primaryCourse;
  const courseNameEn = input.courseNameEn?.trim() || primaryCourse;

  const certificateNumber = input.certificateNumber?.trim() || '';
  const issueDate = formatCertificateIssueDate(input.issueDate);

  const assetBaseUrl = normalizeCertificateAssetBaseUrl(input.assetBaseUrl);

  return {
    titleAr: input.titleAr?.trim() || officialHtmlCertificateDefaults.titleAr,
    titleEn: input.titleEn?.trim() || officialHtmlCertificateDefaults.titleEn,
    leadAr: input.leadAr?.trim() || officialHtmlCertificateDefaults.leadAr,
    leadEn: input.leadEn?.trim() || officialHtmlCertificateDefaults.leadEn,
    subAr: input.subAr?.trim() || officialHtmlCertificateDefaults.subAr,
    subEn: input.subEn?.trim() || officialHtmlCertificateDefaults.subEn,
    bodyAr: input.bodyAr?.trim() || officialHtmlCertificateDefaults.bodyAr,
    bodyEn: input.bodyEn?.trim() || officialHtmlCertificateDefaults.bodyEn,
    signatoryNameAr: input.signatoryNameAr?.trim() || officialHtmlCertificateDefaults.signatoryNameAr,
    signatoryNameEn: input.signatoryNameEn?.trim() || officialHtmlCertificateDefaults.signatoryNameEn,
    studentNameAr,
    studentNameEn,
    courseNameAr,
    courseNameEn,
    certificateNumber,
    issueDate,
    qrMarkup: buildQrMarkup(input.verificationUrl),
    signatureMarkup: buildSignatureMarkup(input.signatureUrl, assetBaseUrl),
    assetBaseUrl,
  };
}

/**
 * Hydrates an existing clean HTML certificate template file (containing `data-cert-field` slots
 * and `./` relative asset references) with safely escaped dynamic certificate values.
 */
export function populateOfficialCertificateTemplate(
  templateHtml: string,
  input: OfficialCertificateInput,
): string {
  const fields = resolveFields(input);

  const textFields: Record<string, string> = {
    titleAr: fields.titleAr,
    titleEn: fields.titleEn,
    leadAr: fields.leadAr,
    leadEn: fields.leadEn,
    subAr: fields.subAr,
    subEn: fields.subEn,
    bodyAr: fields.bodyAr,
    bodyEn: fields.bodyEn,
    signatoryNameAr: fields.signatoryNameAr,
    signatoryNameEn: fields.signatoryNameEn,
    studentNameAr: fields.studentNameAr,
    studentNameEn: fields.studentNameEn,
    courseNameAr: fields.courseNameAr,
    courseNameEn: fields.courseNameEn,
    certificateNumber: fields.certificateNumber,
    issueDate: fields.issueDate,
  };

  let html = templateHtml;

  if (fields.assetBaseUrl !== './') {
    for (const filename of CERTIFICATE_ASSET_FILES) {
      html = html.split(`./${filename}`).join(`${fields.assetBaseUrl}${filename}`);
    }
  }

  for (const [key, rawValue] of Object.entries(textFields)) {
    const escaped = rawValue ? escapeCertificateHtml(rawValue) : '&nbsp;';
    const fieldRe = new RegExp(
      `(<[a-z0-9]+\\b[^>]*\\bdata-cert-field="${key}"[^>]*>)([\\s\\S]*?)(<\\/[a-z0-9]+>)`,
      'i',
    );
    html = html.replace(fieldRe, (_match, openTag: string, _inner: string, closeTag: string) => {
      return `${openTag}${escaped}${closeTag}`;
    });
  }

  html = html.replace(
    /(<[a-z0-9]+\b[^>]*\bdata-cert-field="qrBox"[^>]*>)([\s\S]*?)(<\/[a-z0-9]+>)/i,
    `$1${fields.qrMarkup}$3`,
  );

  html = html.replace(
    /(<[a-z0-9]+\b[^>]*\bdata-cert-field="signatureSpace"[^>]*>)([\s\S]*?)(<\/[a-z0-9]+>)/i,
    `$1${fields.signatureMarkup}$3`,
  );

  return html;
}

/**
 * Isomorphic renderer for the official MANARATAK A4 Landscape HTML certificate template.
 * References standalone extracted fonts and SVGs under `assetBaseUrl` (zero Base64 bloat).
 */
export function renderOfficialCertificateHtml(input: OfficialCertificateInput): string {
  const f = resolveFields(input);
  const base = escapeCertificateHtml(f.assetBaseUrl);

  const studentArStyle = computeAdaptiveStyle(f.studentNameAr, 28, 20, 28);
  const studentEnStyle = computeAdaptiveStyle(f.studentNameEn, 28, 18, 29);
  const courseArStyle = computeAdaptiveStyle(f.courseNameAr, 46, 14.5, 18.5);
  const courseEnStyle = computeAdaptiveStyle(f.courseNameEn, 46, 15, 20.5);
  const serialStyle = computeAdaptiveStyle(f.certificateNumber, 22, 13.5, 17);

  const pageTitle = f.certificateNumber
    ? `${escapeCertificateHtml(f.titleAr)} — ${escapeCertificateHtml(f.certificateNumber)}`
    : `${escapeCertificateHtml(f.titleAr)} — منصة منارتك التعليمية (A4 Landscape)`;

  return `<!doctype html>
<html lang="ar">
<head>
<meta charset="utf-8"/>
<title>${pageTitle}</title>
<style>
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 400;
  src: url(${base}ibm-plex-sans-arabic-400-arabic.woff2) format('woff2');
  unicode-range: ${ARABIC_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 400;
  src: url(${base}ibm-plex-sans-arabic-400-latin.woff2) format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 500;
  src: url(${base}ibm-plex-sans-arabic-500-arabic.woff2) format('woff2');
  unicode-range: ${ARABIC_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 500;
  src: url(${base}ibm-plex-sans-arabic-500-latin.woff2) format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 600;
  src: url(${base}ibm-plex-sans-arabic-600-arabic.woff2) format('woff2');
  unicode-range: ${ARABIC_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 600;
  src: url(${base}ibm-plex-sans-arabic-600-latin.woff2) format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 700;
  src: url(${base}ibm-plex-sans-arabic-700-arabic.woff2) format('woff2');
  unicode-range: ${ARABIC_UNICODE_RANGE};
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 700;
  src: url(${base}ibm-plex-sans-arabic-700-latin.woff2) format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: normal;
  font-weight: 500 800;
  src: url(${base}plus-jakarta-sans-600-latin.woff2) format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}
@font-face {
  font-family: 'Alexandria';
  font-style: normal;
  font-weight: 300 700;
  src: url(${base}alexandria-300-arabic.woff2) format('woff2');
  unicode-range: ${ARABIC_UNICODE_RANGE};
}
@font-face {
  font-family: 'Alexandria';
  font-style: normal;
  font-weight: 300 700;
  src: url(${base}alexandria-300-latin.woff2) format('woff2');
  unicode-range: ${LATIN_UNICODE_RANGE};
}

  @page { size: A4 landscape; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 1404px;
    height: 993px;
    background: #FFFFFF;
    overflow: hidden;
    font-family: 'IBM Plex Sans Arabic', sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  .cert {
    width: 1404px;
    height: 993px;
    position: relative;
    background: #FFFFFF;
    padding: 36px;
    display: flex;
  }

  .corner-svg {
    position: absolute;
    inset: 0;
    width: 1404px;
    height: 993px;
    pointer-events: none;
    z-index: 1;
  }

  .frame-outer {
    position: relative;
    z-index: 2;
    flex: 1;
    border: 2.5px solid #142B5F;
    padding: 9px;
    display: flex;
  }
  .frame-inner {
    flex: 1;
    border: 1.25px solid #E5A429;
    padding: 34px 58px 30px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
    overflow: hidden;
  }

  .watermark {
    position: absolute;
    left: 50%;
    top: 52%;
    transform: translate(-50%, -50%);
    width: 470px;
    height: 470px;
    opacity: 0.036;
    pointer-events: none;
    z-index: 0;
  }

  .header {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
  }
  .logo-emblem {
    height: 112px;
    width: auto;
    display: block;
    object-fit: contain;
    margin-bottom: 4px;
  }
  .title-ar {
    font-family: 'Alexandria', sans-serif;
    font-weight: 700;
    font-size: 46px;
    line-height: 1.15;
    color: #142B5F;
    letter-spacing: 0.5px;
  }
  .title-en-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 18px;
    margin-top: 2px;
  }
  .title-line {
    width: 96px;
    height: 1.8px;
    background: linear-gradient(90deg, transparent, #E5A429);
  }
  .title-line.right {
    background: linear-gradient(270deg, transparent, #E5A429);
  }
  .title-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 700;
    font-size: 16.5px;
    letter-spacing: 5.5px;
    color: #0E7C86;
    text-transform: uppercase;
  }

  .body-grid {
    position: relative;
    z-index: 2;
    display: grid;
    grid-template-columns: 1fr 44px 1fr;
    grid-template-rows: auto auto auto auto auto;
    align-items: center;
    row-gap: 14px;
    margin: 10px 0 6px;
  }

  .center-axis {
    grid-column: 2;
    grid-row: 1 / 6;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-height: 320px;
    gap: 10px;
  }
  .axis-line {
    width: 1.5px;
    flex: 1;
    background: linear-gradient(180deg, transparent, #E5A429 45%, #E5A429 55%, transparent);
    opacity: 0.72;
  }
  .axis-diamond {
    width: 10px;
    height: 10px;
    background: #E5A429;
    transform: rotate(45deg);
    flex-shrink: 0;
  }

  .cell {
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 0 18px;
  }
  .cell-en { grid-column: 1; direction: ltr; }
  .cell-ar { grid-column: 3; direction: rtl; }

  .r1 { grid-row: 1; }
  .r2 { grid-row: 2; }
  .r3 { grid-row: 3; }
  .r4 { grid-row: 4; }
  .r5 { grid-row: 5; align-items: flex-start; padding-top: 4px; }

  .lead-ar {
    font-family: 'IBM Plex Sans Arabic', sans-serif;
    font-weight: 600;
    font-size: 22px;
    color: #2C3E50;
  }
  .lead-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 600;
    font-size: 18px;
    color: #2C3E50;
  }

  .student-name-ar {
    font-family: 'Alexandria', sans-serif;
    font-weight: 700;
    font-size: 28px;
    line-height: 1.25;
    color: #142B5F;
    height: 60px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 12px;
    min-width: 420px;
    border-bottom: 1.6px solid rgba(229, 164, 41, 0.6);
  }
  .student-name-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 800;
    font-size: 29px;
    line-height: 1.2;
    color: #142B5F;
    letter-spacing: 0.3px;
    height: 60px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 12px;
    min-width: 420px;
    border-bottom: 1.6px solid rgba(229, 164, 41, 0.6);
  }

  .sub-ar {
    font-family: 'IBM Plex Sans Arabic', sans-serif;
    font-weight: 600;
    font-size: 21.5px;
    color: #2C3E50;
    padding-top: 4px;
  }
  .sub-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 600;
    font-size: 18px;
    color: #2C3E50;
    padding-top: 4px;
  }

  .course-ar {
    font-family: 'Alexandria', sans-serif;
    font-weight: 700;
    font-size: 18.5px;
    line-height: 1.42;
    color: #0E7C86;
    min-height: 36px;
  }
  .course-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 700;
    font-size: 20.5px;
    line-height: 1.38;
    color: #0E7C86;
    min-height: 36px;
  }

  .desc-ar {
    font-family: 'IBM Plex Sans Arabic', sans-serif;
    font-weight: 500;
    font-size: 17.5px;
    line-height: 1.72;
    color: #3D5166;
    max-width: 500px;
  }
  .desc-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 500;
    font-size: 15.5px;
    line-height: 1.68;
    color: #3D5166;
    max-width: 510px;
  }

  .footer {
    position: relative;
    z-index: 2;
    display: grid;
    grid-template-columns: 150px 1fr 1fr 250px;
    align-items: end;
    gap: 20px;
    padding: 18px 54px 0 10px;
    border-top: 1px solid rgba(20, 43, 95, 0.12);
  }

  .qr-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .qr-box {
    width: 92px;
    height: 92px;
    padding: 4px;
    background: #FFFFFF;
    border: 1.5px solid #E5A429;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .qr-box svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .qr-label-ar {
    font-family: 'IBM Plex Sans Arabic', sans-serif;
    font-weight: 700;
    font-size: 11px;
    color: #142B5F;
    line-height: 1.2;
  }
  .qr-label-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 600;
    font-size: 9.5px;
    color: #5A6C7A;
    letter-spacing: 0.4px;
  }

  .meta-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding-bottom: 6px;
  }
  .meta-val {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 700;
    font-size: 17px;
    color: #142B5F;
    letter-spacing: 0.6px;
    white-space: nowrap;
    padding-bottom: 8px;
    min-width: 190px;
    border-bottom: 1.4px solid rgba(20, 43, 95, 0.35);
    margin-bottom: 8px;
  }
  .meta-lbl-ar {
    font-family: 'IBM Plex Sans Arabic', sans-serif;
    font-weight: 700;
    font-size: 13px;
    color: #0E7C86;
  }
  .meta-lbl-en {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 600;
    font-size: 11px;
    color: #5A6C7A;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .sig-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding-bottom: 6px;
  }
  .sig-space {
    height: 52px;
    width: 220px;
    border-bottom: 1.4px solid rgba(20, 43, 95, 0.35);
    margin-bottom: 8px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 2px;
    position: relative;
  }
  .sig-space img {
    max-height: 68px;
    max-width: 196px;
    width: auto;
    height: auto;
    object-fit: contain;
    margin-bottom: -6px;
    pointer-events: none;
  }
</style>
</head>
<body>
  <div class="cert" data-design-id="${OFFICIAL_HTML_CERTIFICATE_DESIGN}">
    <svg class="corner-svg" viewBox="0 0 1404 993" xmlns="http://www.w3.org/2000/svg">
      <polygon points="0,0 185,0 0,136" fill="#142B5F"/>
      <polygon points="0,136 185,0 218,0 0,160" fill="#E5A429"/>
      <polygon points="0,160 218,0 252,0 0,185" fill="#0E7C86"/>
      <polygon points="1404,993 1219,993 1404,857" fill="#142B5F"/>
      <polygon points="1404,857 1219,993 1186,993 1404,833" fill="#E5A429"/>
      <polygon points="1404,833 1186,993 1152,993 1404,808" fill="#0E7C86"/>
      <polygon points="1404,0 1326,0 1404,58" fill="#142B5F"/>
      <polygon points="1326,0 1308,0 1404,71 1404,58" fill="#E5A429"/>
      <polygon points="0,993 78,993 0,935" fill="#142B5F"/>
      <polygon points="78,993 96,993 0,922 0,935" fill="#E5A429"/>
    </svg>

    <div class="frame-outer">
      <div class="frame-inner">
        <img class="watermark" src="${base}watermark.svg" alt=""/>

        <header class="header">
          <img class="logo-emblem" src="${base}logo-emblem.svg" alt="Manaratak Official Emblem"/>
          <h1 class="title-ar" data-cert-field="titleAr">${escapeCertificateHtml(f.titleAr)}</h1>
          <div class="title-en-row">
            <span class="title-line"></span>
            <span class="title-en" data-cert-field="titleEn">${escapeCertificateHtml(f.titleEn)}</span>
            <span class="title-line right"></span>
          </div>
        </header>

        <main class="body-grid">
          <div class="center-axis">
            <div class="axis-line"></div>
            <div class="axis-diamond"></div>
            <div class="axis-line"></div>
          </div>

          <div class="cell cell-en r1"><div class="lead-en" data-cert-field="leadEn">${escapeCertificateHtml(f.leadEn)}</div></div>
          <div class="cell cell-ar r1"><div class="lead-ar" data-cert-field="leadAr">${escapeCertificateHtml(f.leadAr)}</div></div>

          <div class="cell cell-en r2"><div class="student-name-en" data-cert-field="studentNameEn"${studentEnStyle}>${f.studentNameEn ? escapeCertificateHtml(f.studentNameEn) : '&nbsp;'}</div></div>
          <div class="cell cell-ar r2"><div class="student-name-ar" data-cert-field="studentNameAr"${studentArStyle}>${f.studentNameAr ? escapeCertificateHtml(f.studentNameAr) : '&nbsp;'}</div></div>

          <div class="cell cell-en r3"><div class="sub-en" data-cert-field="subEn">${escapeCertificateHtml(f.subEn)}</div></div>
          <div class="cell cell-ar r3"><div class="sub-ar" data-cert-field="subAr">${escapeCertificateHtml(f.subAr)}</div></div>

          <div class="cell cell-en r4"><div class="course-en" data-cert-field="courseNameEn"${courseEnStyle}>${f.courseNameEn ? escapeCertificateHtml(f.courseNameEn) : '&nbsp;'}</div></div>
          <div class="cell cell-ar r4"><div class="course-ar" data-cert-field="courseNameAr"${courseArStyle}>${f.courseNameAr ? escapeCertificateHtml(f.courseNameAr) : '&nbsp;'}</div></div>

          <div class="cell cell-en r5"><p class="desc-en" data-cert-field="bodyEn">${escapeCertificateHtml(f.bodyEn)}</p></div>
          <div class="cell cell-ar r5"><p class="desc-ar" data-cert-field="bodyAr">${escapeCertificateHtml(f.bodyAr)}</p></div>
        </main>

        <footer class="footer">
          <div class="qr-block">
            <div class="qr-box" data-cert-field="qrBox">${f.qrMarkup}</div>
            <span class="qr-label-ar">تحقق من الشهادة</span>
            <span class="qr-label-en">Verify Certificate</span>
          </div>

          <div class="meta-block">
            <div class="meta-val" data-cert-field="certificateNumber" dir="ltr"${serialStyle}>${f.certificateNumber ? escapeCertificateHtml(f.certificateNumber) : '&nbsp;'}</div>
            <span class="meta-lbl-ar">رقم الشهادة</span>
            <span class="meta-lbl-en">Certificate No.</span>
          </div>

          <div class="meta-block">
            <div class="meta-val" data-cert-field="issueDate" dir="ltr">${f.issueDate ? escapeCertificateHtml(f.issueDate) : '&nbsp;'}</div>
            <span class="meta-lbl-ar">تاريخ الإصدار</span>
            <span class="meta-lbl-en">Issue Date</span>
          </div>

          <div class="sig-block">
            <div class="sig-space" data-cert-field="signatureSpace">${f.signatureMarkup}</div>
            <span class="meta-lbl-ar" data-cert-field="signatoryNameAr">${escapeCertificateHtml(f.signatoryNameAr)}</span>
            <span class="meta-lbl-en" data-cert-field="signatoryNameEn">${escapeCertificateHtml(f.signatoryNameEn)}</span>
          </div>
        </footer>
      </div>
    </div>
  </div>
</body>
</html>`;
}
