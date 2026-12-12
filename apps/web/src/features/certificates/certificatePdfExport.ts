import {
  createQrMatrix,
  formatCertificateIssueDate,
  normalizeCertificateAssetBaseUrl,
  officialHtmlCertificateDefaults,
  resolveBilingualStudentName,
  type OfficialCertificateInput,
} from '@manaratak/shared';

const CERT_WIDTH = 1404;
const CERT_HEIGHT = 993;
const PREVIEW_SCALE = 1.5; // 2106x1489px crisp responsive preview
const EXPORT_SCALE = 2; // 2808x1986px (~240 DPI on A4 Landscape)
const A4_LANDSCAPE_WIDTH_PT = 841.89;
const A4_LANDSCAPE_HEIGHT_PT = 595.28;

export function resolveCertificateAssetBaseUrl(assetBaseUrl?: string): string {
  if (assetBaseUrl) return normalizeCertificateAssetBaseUrl(assetBaseUrl);
  const basePath = `${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}assets/certificate/`;
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return `${window.location.origin}${basePath}`;
  }
  return basePath;
}

const ARABIC_UNICODE_RANGE =
  'U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC';
const LATIN_UNICODE_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122';

let loadedFontsBase: string | null = null;
let loadedFontsPromise: Promise<void> | null = null;
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function ensureCertificateFonts(assetBaseUrl: string): Promise<void> {
  if (loadedFontsPromise && loadedFontsBase === assetBaseUrl) {
    return loadedFontsPromise;
  }
  loadedFontsBase = assetBaseUrl;
  loadedFontsPromise = (async () => {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
      return;
    }
    const specs: Array<{ family: string; file: string; weight: string; unicodeRange: string }> = [
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-400-arabic.woff2', weight: '400', unicodeRange: ARABIC_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-400-latin.woff2', weight: '400', unicodeRange: LATIN_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-500-arabic.woff2', weight: '500', unicodeRange: ARABIC_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-500-latin.woff2', weight: '500', unicodeRange: LATIN_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-600-arabic.woff2', weight: '600', unicodeRange: ARABIC_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-600-latin.woff2', weight: '600', unicodeRange: LATIN_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-700-arabic.woff2', weight: '700', unicodeRange: ARABIC_UNICODE_RANGE },
      { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic-700-latin.woff2', weight: '700', unicodeRange: LATIN_UNICODE_RANGE },
      { family: 'Plus Jakarta Sans', file: 'plus-jakarta-sans-600-latin.woff2', weight: '500 800', unicodeRange: LATIN_UNICODE_RANGE },
      { family: 'Alexandria', file: 'alexandria-300-arabic.woff2', weight: '300 700', unicodeRange: ARABIC_UNICODE_RANGE },
      { family: 'Alexandria', file: 'alexandria-300-latin.woff2', weight: '300 700', unicodeRange: LATIN_UNICODE_RANGE },
    ];

    await Promise.all(
      specs.map(async (spec) => {
        try {
          const face = new FontFace(spec.family, `url(${assetBaseUrl}${spec.file}) format('woff2')`, {
            style: 'normal',
            weight: spec.weight,
            unicodeRange: spec.unicodeRange,
          });
          const loaded = await face.load();
          document.fonts.add(loaded);
        } catch {
          // Non-blocking fallback if an individual font face fails
        }
      }),
    );

    await Promise.allSettled([
      document.fonts.load('700 46px "Alexandria"'),
      document.fonts.load('700 28px "Alexandria"'),
      document.fonts.load('700 18.5px "Alexandria"'),
      document.fonts.load('600 22px "IBM Plex Sans Arabic"'),
      document.fonts.load('500 17.5px "IBM Plex Sans Arabic"'),
      document.fonts.load('700 13px "IBM Plex Sans Arabic"'),
      document.fonts.load('800 29px "Plus Jakarta Sans"'),
      document.fonts.load('700 20.5px "Plus Jakarta Sans"'),
      document.fonts.load('600 18px "Plus Jakarta Sans"'),
      document.fonts.load('500 15.5px "Plus Jakarta Sans"'),
    ]);
    await document.fonts.ready;
  })();
  return loadedFontsPromise;
}

function loadImageElement(src: string, crossOrigin?: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') await img.decode();
      } catch {
        // decode() may reject on certain SVGs even after onload succeeds
      }
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const cached = imageCache.get(url);
  if (cached) return cached;
  const promise = (async () => {
    try {
      if (typeof fetch === 'function' && !url.startsWith('data:') && !url.startsWith('blob:')) {
        const sameOrigin =
          typeof window !== 'undefined' &&
          (url.startsWith('/') || url.startsWith('./') || url.startsWith(window.location.origin));
        const response = await fetch(url, {
          credentials: sameOrigin ? 'same-origin' : 'omit',
          mode: sameOrigin ? 'same-origin' : 'cors',
        });
        if (response.ok) {
          const contentType = response.headers.get('content-type') || '';
          const isSvg = /\.svg(?:$|[?#])/i.test(url) || contentType.includes('image/svg+xml');
          if (isSvg) {
            const svgText = await response.text();
            if (svgText.includes('<svg')) {
              const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
              const svgImg = await loadImageElement(svgDataUrl);
              if (svgImg) return svgImg;
            }
          } else {
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const blobImg = await loadImageElement(objectUrl);
            if (blobImg) return blobImg;
            URL.revokeObjectURL(objectUrl);
          }
        }
      }
    } catch {
      // Fallback to direct Image loading
    }

    const direct = await loadImageElement(url, 'anonymous');
    if (direct) return direct;
    imageCache.delete(url);
    return null;
  })();
  imageCache.set(url, promise);
  return promise;
}

function computeAdaptiveSize(value: string, threshold: number, minPx: number, maxPx: number): number {
  const len = Array.from(value.trim()).length;
  if (len <= threshold) return maxPx;
  return Math.max(minPx, Math.round(maxPx * (threshold / len)));
}

function fillPolygon(ctx: CanvasRenderingContext2D, points: Array<[number, number]>, color: string) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, tracking: number): number {
  if (!text) return 0;
  const chars = Array.from(text);
  let width = 0;
  for (let i = 0; i < chars.length; i += 1) {
    width += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) width += tracking;
  }
  return width;
}

function drawCenteredTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  tracking: number,
): number {
  const totalWidth = measureTrackedText(ctx, text, tracking);
  const chars = Array.from(text);
  ctx.save();
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let x = cx - totalWidth / 2;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], x, y);
    x += ctx.measureText(chars[i]).width + tracking;
  }
  ctx.restore();
  return totalWidth;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        const tail = words.slice(i).join(' ');
        if (ctx.measureText(tail).width <= maxWidth * 1.15) {
          lines.push(tail);
          return lines;
        }
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawFittedSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxWidth: number,
  fontWeight: number,
  initialSize: number,
  minSize: number,
  fontFamily: string,
  color: string,
  dir: 'rtl' | 'ltr',
): number {
  let size = initialSize;
  ctx.save();
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  let measured = ctx.measureText(text).width;
  while (measured > maxWidth && size > minSize) {
    size -= 0.5;
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    measured = ctx.measureText(text).width;
  }
  ctx.fillText(text, cx, y);
  ctx.restore();
  return measured;
}

function buildSinglePageA4LandscapePdf(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number,
): Uint8Array {
  const encoder = new TextEncoder();
  const contentStream = `q\n${A4_LANDSCAPE_WIDTH_PT.toFixed(2)} 0 0 ${A4_LANDSCAPE_HEIGHT_PT.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);

  const chunks: Uint8Array[] = [];
  let offset = 0;
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.byteLength;
  };
  const pushText = (text: string) => pushBytes(encoder.encode(text));

  const offsets: number[] = [0]; // object 0 free entry

  // Header with binary marker comment
  pushText('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // 1: Catalog (Single full-bleed A4 Landscape page, fit window, no print shrinkage)
  offsets.push(offset);
  pushText(
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R /PageLayout /SinglePage /PageMode /UseNone /OpenAction [3 0 R /Fit] /ViewerPreferences << /FitWindow true /CenterWindow true /PrintScaling /None >> >>\nendobj\n',
  );

  // 2: Pages
  offsets.push(offset);
  pushText('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page (Exact A4 Landscape: 841.89 x 595.28 pt = 297 x 210 mm)
  const box = `[0 0 ${A4_LANDSCAPE_WIDTH_PT.toFixed(2)} ${A4_LANDSCAPE_HEIGHT_PT.toFixed(2)}]`;
  offsets.push(offset);
  pushText(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox ${box} /CropBox ${box} /TrimBox ${box} /BleedBox ${box} /ArtBox ${box} /Rotate 0 /Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: Image XObject (JPEG)
  offsets.push(offset);
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushText('\nendstream\nendobj\n');

  // 5: Page Content Stream
  offsets.push(offset);
  pushText(`5 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
  pushBytes(contentBytes);
  pushText('endstream\nendobj\n');

  // Xref table
  const xrefOffset = offset;
  pushText(`xref\n0 ${offsets.length}\n`);
  pushText('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushText(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  const output = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return output;
}

export async function renderOfficialCertificateCanvas(
  input: OfficialCertificateInput,
  scale = EXPORT_SCALE,
): Promise<HTMLCanvasElement> {
  const assetBaseUrl = resolveCertificateAssetBaseUrl(input.assetBaseUrl);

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

  const primaryCourse = input.courseName?.trim() || '';
  const fields = {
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
    studentNameAr: bilingualStudent.ar,
    studentNameEn: bilingualStudent.en,
    courseNameAr: input.courseNameAr?.trim() || primaryCourse,
    courseNameEn: input.courseNameEn?.trim() || primaryCourse,
    certificateNumber: input.certificateNumber?.trim() || '',
    issueDate: formatCertificateIssueDate(input.issueDate),
    verificationUrl: input.verificationUrl?.trim() || '',
    signatureUrl:
      input.signatureUrl === undefined
        ? `${assetBaseUrl}signature-official.png`
        : input.signatureUrl || '',
  };

  await ensureCertificateFonts(assetBaseUrl);

  const [logoImg, watermarkImg, signatureImg] = await Promise.all([
    loadImage(`${assetBaseUrl}logo-emblem.svg`),
    loadImage(`${assetBaseUrl}watermark.svg`),
    fields.signatureUrl ? loadImage(fields.signatureUrl) : Promise.resolve(null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(CERT_WIDTH * scale);
  canvas.height = Math.round(CERT_HEIGHT * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_2D_UNAVAILABLE');

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Pure crisp white certificate surface (no yellow tint)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

  // 2. Architectural Corner Ribbons (exact polygons from official template)
  fillPolygon(ctx, [[0, 0], [185, 0], [0, 136]], '#142B5F');
  fillPolygon(ctx, [[0, 136], [185, 0], [218, 0], [0, 160]], '#E5A429');
  fillPolygon(ctx, [[0, 160], [218, 0], [252, 0], [0, 185]], '#0E7C86');

  fillPolygon(ctx, [[1404, 993], [1219, 993], [1404, 857]], '#142B5F');
  fillPolygon(ctx, [[1404, 857], [1219, 993], [1186, 993], [1404, 833]], '#E5A429');
  fillPolygon(ctx, [[1404, 833], [1186, 993], [1152, 993], [1404, 808]], '#0E7C86');

  fillPolygon(ctx, [[1404, 0], [1326, 0], [1404, 58]], '#142B5F');
  fillPolygon(ctx, [[1326, 0], [1308, 0], [1404, 71], [1404, 58]], '#E5A429');
  fillPolygon(ctx, [[0, 993], [78, 993], [0, 935]], '#142B5F');
  fillPolygon(ctx, [[78, 993], [96, 993], [0, 922], [0, 935]], '#E5A429');

  // 3. Outer Navy Frame & Inner Gold Frame
  ctx.strokeStyle = '#142B5F';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(37.25, 37.25, CERT_WIDTH - 74.5, CERT_HEIGHT - 74.5);

  ctx.strokeStyle = '#E5A429';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(48.125, 48.125, CERT_WIDTH - 96.25, CERT_HEIGHT - 96.25);

  // Clip inner frame for watermark
  ctx.save();
  ctx.beginPath();
  ctx.rect(48.75, 48.75, CERT_WIDTH - 97.5, CERT_HEIGHT - 97.5);
  ctx.clip();

  // 4. Subtle Centered Watermark
  if (watermarkImg) {
    ctx.save();
    ctx.globalAlpha = 0.036;
    const wmSize = 470;
    const aspect = watermarkImg.naturalWidth && watermarkImg.naturalHeight
      ? watermarkImg.naturalWidth / watermarkImg.naturalHeight
      : 1;
    const wmW = aspect >= 1 ? wmSize : wmSize * aspect;
    const wmH = aspect >= 1 ? wmSize / aspect : wmSize;
    const wmX = CERT_WIDTH / 2 - wmW / 2;
    const wmY = 48.75 + (CERT_HEIGHT - 97.5) * 0.52 - wmH / 2;
    ctx.drawImage(watermarkImg, wmX, wmY, wmW, wmH);
    ctx.restore();
  }

  // 5. Header Zone (Emblem + Arabic Title + English Subtitle with Gold Rules)
  const centerX = CERT_WIDTH / 2;
  if (logoImg) {
    const logoH = 112;
    const ratio = logoImg.naturalWidth && logoImg.naturalHeight
      ? logoImg.naturalWidth / logoImg.naturalHeight
      : 696 / 734;
    const logoW = logoH * ratio;
    ctx.drawImage(logoImg, centerX - logoW / 2, 83, logoW, logoH);
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#142B5F';
  ctx.font = '700 46px "Alexandria", sans-serif';
  ctx.fillText(fields.titleAr, centerX, 236);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#0E7C86';
  ctx.font = '700 16.5px "Plus Jakarta Sans", sans-serif';
  const titleEnUpper = fields.titleEn.toUpperCase();
  const titleEnWidth = drawCenteredTrackedText(ctx, titleEnUpper, centerX, 281, 5.5);
  const lineGap = 18;
  const lineLen = 96;
  const leftLineStart = centerX - titleEnWidth / 2 - lineGap - lineLen;
  const leftGrad = ctx.createLinearGradient(leftLineStart, 281, leftLineStart + lineLen, 281);
  leftGrad.addColorStop(0, 'rgba(229, 164, 41, 0)');
  leftGrad.addColorStop(1, '#E5A429');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(leftLineStart, 280.1, lineLen, 1.8);

  const rightLineStart = centerX + titleEnWidth / 2 + lineGap;
  const rightGrad = ctx.createLinearGradient(rightLineStart, 281, rightLineStart + lineLen, 281);
  rightGrad.addColorStop(0, '#E5A429');
  rightGrad.addColorStop(1, 'rgba(229, 164, 41, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(rightLineStart, 280.1, lineLen, 1.8);
  ctx.restore();

  // 6. Body Zone — 5-Row Synchronized Bilingual Grid
  const contentLeft = 106.75;
  const contentRight = CERT_WIDTH - 106.75;
  const enCenterX = (contentLeft + (centerX - 22)) / 2; // ~393.4
  const arCenterX = (centerX + 22 + contentRight) / 2; // ~1010.6

  // Center vertical golden axis + diamond
  ctx.save();
  const axisTop = 326;
  const axisBottom = 724;
  const axisMidY = (axisTop + axisBottom) / 2;
  ctx.globalAlpha = 0.72;
  const topAxisGrad = ctx.createLinearGradient(centerX, axisTop, centerX, axisMidY - 12);
  topAxisGrad.addColorStop(0, 'rgba(229, 164, 41, 0)');
  topAxisGrad.addColorStop(0.85, '#E5A429');
  topAxisGrad.addColorStop(1, '#E5A429');
  ctx.fillStyle = topAxisGrad;
  ctx.fillRect(centerX - 0.75, axisTop, 1.5, axisMidY - 12 - axisTop);

  const botAxisGrad = ctx.createLinearGradient(centerX, axisMidY + 12, centerX, axisBottom);
  botAxisGrad.addColorStop(0, '#E5A429');
  botAxisGrad.addColorStop(0.15, '#E5A429');
  botAxisGrad.addColorStop(1, 'rgba(229, 164, 41, 0)');
  ctx.fillStyle = botAxisGrad;
  ctx.fillRect(centerX - 0.75, axisMidY + 12, 1.5, axisBottom - (axisMidY + 12));

  ctx.globalAlpha = 1;
  ctx.translate(centerX, axisMidY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#E5A429';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // Row 1: Lead statements
  drawFittedSingleLine(
    ctx,
    fields.leadEn,
    enCenterX,
    358,
    530,
    600,
    18,
    14,
    '"Plus Jakarta Sans", sans-serif',
    '#2C3E50',
    'ltr',
  );
  drawFittedSingleLine(
    ctx,
    fields.leadAr,
    arCenterX,
    358,
    530,
    600,
    22,
    16,
    '"IBM Plex Sans Arabic", sans-serif',
    '#2C3E50',
    'rtl',
  );

  // Row 2: Student Names + Golden Underlines
  const nameEnSize = computeAdaptiveSize(fields.studentNameEn, 28, 18, 29);
  const nameArSize = computeAdaptiveSize(fields.studentNameAr, 28, 20, 28);
  const nameEnW = fields.studentNameEn
    ? drawFittedSingleLine(
        ctx,
        fields.studentNameEn,
        enCenterX,
        426,
        525,
        800,
        nameEnSize,
        16,
        '"Plus Jakarta Sans", sans-serif',
        '#142B5F',
        'ltr',
      )
    : 0;
  const nameArW = fields.studentNameAr
    ? drawFittedSingleLine(
        ctx,
        fields.studentNameAr,
        arCenterX,
        426,
        525,
        700,
        nameArSize,
        16,
        '"Alexandria", sans-serif',
        '#142B5F',
        'rtl',
      )
    : 0;

  ctx.fillStyle = 'rgba(229, 164, 41, 0.6)';
  const enRuleW = Math.min(525, Math.max(420, nameEnW + 24));
  const arRuleW = Math.min(525, Math.max(420, nameArW + 24));
  ctx.fillRect(enCenterX - enRuleW / 2, 456, enRuleW, 1.6);
  ctx.fillRect(arCenterX - arRuleW / 2, 456, arRuleW, 1.6);

  // Row 3: Completion phrases
  drawFittedSingleLine(
    ctx,
    fields.subEn,
    enCenterX,
    497,
    530,
    600,
    18,
    14,
    '"Plus Jakarta Sans", sans-serif',
    '#2C3E50',
    'ltr',
  );
  drawFittedSingleLine(
    ctx,
    fields.subAr,
    arCenterX,
    497,
    530,
    600,
    21.5,
    16,
    '"IBM Plex Sans Arabic", sans-serif',
    '#2C3E50',
    'rtl',
  );

  // Row 4: Course Titles (supports multi-line wrap cleanly)
  const courseEnSize = computeAdaptiveSize(fields.courseNameEn, 46, 15, 20.5);
  const courseArSize = computeAdaptiveSize(fields.courseNameAr, 46, 14.5, 18.5);
  if (fields.courseNameEn) {
    ctx.save();
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0E7C86';
    ctx.font = `700 ${courseEnSize}px "Plus Jakarta Sans", sans-serif`;
    const lines = wrapTextLines(ctx, fields.courseNameEn, 520, 2);
    const lh = courseEnSize * 1.38;
    const startY = 550 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, idx) => ctx.fillText(line, enCenterX, startY + idx * lh));
    ctx.restore();
  }
  if (fields.courseNameAr) {
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0E7C86';
    ctx.font = `700 ${courseArSize}px "Alexandria", sans-serif`;
    const lines = wrapTextLines(ctx, fields.courseNameAr, 520, 2);
    const lh = courseArSize * 1.42;
    const startY = 550 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, idx) => ctx.fillText(line, arCenterX, startY + idx * lh));
    ctx.restore();
  }

  // Row 5: Recognition Statements
  ctx.save();
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#3D5166';
  ctx.font = '500 15.5px "Plus Jakarta Sans", sans-serif';
  const bodyEnLines = wrapTextLines(ctx, fields.bodyEn, 510, 4);
  bodyEnLines.forEach((line, idx) => ctx.fillText(line, enCenterX, 608 + idx * 26));
  ctx.restore();

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#3D5166';
  ctx.font = '500 17.5px "IBM Plex Sans Arabic", sans-serif';
  const bodyArLines = wrapTextLines(ctx, fields.bodyAr, 500, 4);
  bodyArLines.forEach((line, idx) => ctx.fillText(line, arCenterX, 606 + idx * 30));
  ctx.restore();

  // 7. Footer Zone — Executive 4-Block Verification Bar
  const footerTopY = 758;
  ctx.fillStyle = 'rgba(20, 43, 95, 0.12)';
  ctx.fillRect(contentLeft, footerTopY, contentRight - contentLeft, 1);

  const col1Cx = 191.75; // QR
  const col2Cx = 453.4;  // Certificate No.
  const col3Cx = 806.6;  // Issue Date
  const col4Cx = 1118.25; // Signature

  // Col 1: QR Box
  const qrSize = 92;
  const qrX = col1Cx - qrSize / 2;
  const qrY = footerTopY + 18;
  drawRoundedRectPath(ctx, qrX, qrY, qrSize, qrSize, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E5A429';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (fields.verificationUrl) {
    try {
      const matrix = createQrMatrix(fields.verificationUrl);
      const quiet = 2;
      const totalModules = matrix.length + quiet * 2;
      const innerPad = 5;
      const innerSize = qrSize - innerPad * 2;
      const cell = innerSize / totalModules;
      ctx.fillStyle = '#142B5F';
      for (let r = 0; r < matrix.length; r += 1) {
        for (let c = 0; c < matrix[r].length; c += 1) {
          if (matrix[r][c]) {
            ctx.fillRect(
              qrX + innerPad + (c + quiet) * cell,
              qrY + innerPad + (r + quiet) * cell,
              cell + 0.15,
              cell + 0.15,
            );
          }
        }
      }
    } catch {
      // Ignore invalid QR input
    }
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#142B5F';
  ctx.font = '700 11px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('تحقق من الشهادة', col1Cx, qrY + qrSize + 14);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#5A6C7A';
  ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
  drawCenteredTrackedText(ctx, 'Verify Certificate', col1Cx, qrY + qrSize + 30, 0.4);
  ctx.restore();

  const metaLineY = 858;
  const lblArY = 877;
  const lblEnY = 896;

  // Col 2: Certificate Number
  const serialW = fields.certificateNumber
    ? drawFittedSingleLine(
        ctx,
        fields.certificateNumber,
        col2Cx,
        metaLineY - 18,
        305,
        700,
        computeAdaptiveSize(fields.certificateNumber, 22, 13.5, 17),
        12,
        '"Plus Jakarta Sans", sans-serif',
        '#142B5F',
        'ltr',
      )
    : 0;
  const col2LineW = Math.min(305, Math.max(190, serialW + 20));
  ctx.fillStyle = 'rgba(20, 43, 95, 0.35)';
  ctx.fillRect(col2Cx - col2LineW / 2, metaLineY, col2LineW, 1.4);

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0E7C86';
  ctx.font = '700 13px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('رقم الشهادة', col2Cx, lblArY);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#5A6C7A';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  drawCenteredTrackedText(ctx, 'CERTIFICATE NO.', col2Cx, lblEnY, 0.6);
  ctx.restore();

  // Col 3: Issue Date
  if (fields.issueDate) {
    drawFittedSingleLine(
      ctx,
      fields.issueDate,
      col3Cx,
      metaLineY - 18,
      260,
      700,
      17,
      13,
      '"Plus Jakarta Sans", sans-serif',
      '#142B5F',
      'ltr',
    );
  }
  ctx.fillStyle = 'rgba(20, 43, 95, 0.35)';
  ctx.fillRect(col3Cx - 95, metaLineY, 190, 1.4);

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0E7C86';
  ctx.font = '700 13px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('تاريخ الإصدار', col3Cx, lblArY);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#5A6C7A';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  drawCenteredTrackedText(ctx, 'ISSUE DATE', col3Cx, lblEnY, 0.6);
  ctx.restore();

  // Col 4: Official Signature
  if (signatureImg && signatureImg.naturalWidth > 0 && signatureImg.naturalHeight > 0) {
    const scale = Math.min(196 / signatureImg.naturalWidth, 68 / signatureImg.naturalHeight, 1);
    const sigW = signatureImg.naturalWidth * scale;
    const sigH = signatureImg.naturalHeight * scale;
    ctx.drawImage(signatureImg, col4Cx - sigW / 2, metaLineY - sigH + 4, sigW, sigH);
  }
  ctx.fillStyle = 'rgba(20, 43, 95, 0.35)';
  ctx.fillRect(col4Cx - 110, metaLineY, 220, 1.4);

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0E7C86';
  ctx.font = '700 13px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(fields.signatoryNameAr, col4Cx, lblArY);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#5A6C7A';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  drawCenteredTrackedText(ctx, fields.signatoryNameEn.toUpperCase(), col4Cx, lblEnY, 0.6);
  ctx.restore();

  ctx.restore(); // inner frame clip
  return canvas;
}

export async function renderOfficialCertificatePreviewBlob(
  input: OfficialCertificateInput,
  scale = PREVIEW_SCALE,
): Promise<Blob> {
  const canvas = await renderOfficialCertificateCanvas(input, scale);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('CERTIFICATE_PREVIEW_IMAGE_ENCODING_FAILED'));
      },
      'image/png',
    );
  });
}

export async function generateOfficialCertificatePdfBlob(
  input: OfficialCertificateInput,
): Promise<Blob> {
  const canvas = await renderOfficialCertificateCanvas(input, EXPORT_SCALE);

  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('CERTIFICATE_PDF_IMAGE_ENCODING_FAILED'));
      },
      'image/jpeg',
      0.96,
    );
  });

  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBytes = buildSinglePageA4LandscapePdf(jpegBytes, canvas.width, canvas.height);
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

export async function downloadOfficialCertificatePdf(
  input: OfficialCertificateInput,
): Promise<void> {
  const pdfBlob = await generateOfficialCertificatePdfBlob(input);
  const url = URL.createObjectURL(pdfBlob);
  const safeBase = (input.certificateNumber || 'manaratak-certificate')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-');
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeBase || 'manaratak-certificate'}.pdf`;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
