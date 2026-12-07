import { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, Download } from 'lucide-react';
import {
  renderOfficialCertificateHtml,
  type OfficialCertificateInput,
} from '@manaratak/shared';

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

  const resolvedAssetBase =
    assetBaseUrl ??
    `${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}assets/certificate/`;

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

  const handlePrint = () => {
    iframeRef.current?.contentWindow?.focus();
    iframeRef.current?.contentWindow?.print();
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${data.certificateNumber || 'manaratak-certificate'}.html`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const ar = locale === 'ar';

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        ref={containerRef}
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
          sandbox="allow-same-origin allow-modals"
          style={{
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B5F] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ar ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E7C86]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#142B5F] hover:bg-[#F6F8FA] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
            <span>{ar ? 'تنزيل القالب HTML' : 'Download HTML'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
