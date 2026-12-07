import { useEffect, useMemo, useRef, useState } from 'react';
import {
  renderOfficialCertificateHtml,
  type OfficialCertificateInput,
} from '@manaratak/shared';

const CERT_WIDTH = 1404;
const CERT_HEIGHT = 993;

export function OfficialHtmlCertificatePreview({
  input,
}: {
  input: OfficialCertificateInput;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [scale, setScale] = useState(0.5);

  const assetBaseUrl =
    input.assetBaseUrl ??
    `${(import.meta.env.BASE_URL || '/admin/').replace(/\/?$/, '/')}assets/certificate/`;

  const html = useMemo(
    () =>
      renderOfficialCertificateHtml({
        ...input,
        assetBaseUrl,
      }),
    [input, assetBaseUrl],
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
    anchor.download = `${input.certificateNumber || 'manaratak-certificate'}.html`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
        style={{ height: `${Math.round(CERT_HEIGHT * scale)}px` }}
      >
        <iframe
          ref={iframeRef}
          title={input.certificateNumber || 'معاينة شهادة منارتك الرسمية'}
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
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={handlePrint}
          className="rounded border px-3 py-1 font-semibold hover:bg-slate-50"
        >
          طباعة / حفظ PDF
        </button>
        <button
          type="button"
          onClick={handleDownloadHtml}
          className="underline"
        >
          تنزيل الشهادة (HTML)
        </button>
      </div>
    </div>
  );
}
