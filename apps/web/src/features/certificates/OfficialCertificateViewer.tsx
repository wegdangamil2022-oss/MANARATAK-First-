import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  renderOfficialCertificateHtml,
  type OfficialCertificateInput,
} from '@manaratak/shared';
import { downloadOfficialCertificatePdf } from './certificatePdfExport';

const CERT_WIDTH = 1404;
const CERT_HEIGHT = 993;

export interface OfficialCertificateViewerProps extends OfficialCertificateInput {
  locale?: 'ar' | 'en';
  showActions?: boolean;
  className?: string;
}

export function OfficialCertificateViewer({
  locale = 'ar',
  showActions = true,
  className = '',
  assetBaseUrl,
  ...data
}: OfficialCertificateViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [scale, setScale] = useState(0.5);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const basePath = `${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}assets/certificate/`;
  const resolvedAssetBase =
    assetBaseUrl ??
    (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? `${window.location.origin}${basePath}`
      : basePath);

  const html = useMemo(
    () =>
      renderOfficialCertificateHtml({
        ...data,
        assetBaseUrl: resolvedAssetBase,
      }),
    [
      data.studentName,
      data.studentNameAr,
      data.studentNameEn,
      data.courseName,
      data.courseNameAr,
      data.courseNameEn,
      data.issueDate,
      data.certificateNumber,
      data.verificationUrl,
      data.titleAr,
      data.titleEn,
      data.leadAr,
      data.leadEn,
      data.subAr,
      data.subEn,
      data.bodyAr,
      data.bodyEn,
      data.signatoryNameAr,
      data.signatoryNameEn,
      data.signatureUrl,
      resolvedAssetBase,
    ],
  );

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const update = () => {
      const width = node.clientWidth;
      if (width > 0) setScale(width / CERT_WIDTH);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setDownloadError('');
    try {
      await downloadOfficialCertificatePdf({
        ...data,
        assetBaseUrl: resolvedAssetBase,
      });
    } catch {
      setDownloadError(
        locale === 'ar'
          ? 'تعذر تجهيز ملف الشهادة PDF حالياً. حاول مرة أخرى.'
          : 'Unable to generate certificate PDF right now. Please try again.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const ar = locale === 'ar';

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        ref={containerRef}
        dir="ltr"
        className="relative w-full overflow-hidden rounded-xl border border-[#142B5F]/15 bg-white shadow-md"
        style={{ height: `${Math.round(CERT_HEIGHT * scale)}px` }}
      >
        <iframe
          ref={iframeRef}
          title={
            data.certificateNumber
              ? `${ar ? 'شهادة' : 'Certificate'} ${data.certificateNumber}`
              : ar
                ? 'شهادة منارتك الرسمية'
                : 'Official Manaratak Certificate'
          }
          srcDoc={html}
          sandbox="allow-same-origin"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: `${CERT_WIDTH}px`,
            height: `${CERT_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            border: 0,
            display: 'block',
          }}
        />
      </div>

      {showActions && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#142B5F] hover:bg-[#1a3778] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              {downloadingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#DFC276]" aria-hidden="true" />
              )}
              <span>
                {downloadingPdf
                  ? ar
                    ? 'جارٍ تنزيل الشهادة PDF…'
                    : 'Downloading PDF…'
                  : ar
                    ? 'تنزيل الشهادة PDF'
                    : 'Download Certificate PDF'}
              </span>
            </button>
          </div>
          {downloadError && (
            <p role="alert" className="text-[11px] font-bold text-rose-600 dark:text-rose-300">
              {downloadError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
