import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type { OfficialCertificateInput } from '@manaratak/shared';
import {
  downloadOfficialCertificatePdf,
  renderOfficialCertificatePreviewBlob,
  resolveCertificateAssetBaseUrl,
} from './certificatePdfExport';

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
  const [previewUrl, setPreviewUrl] = useState('');
  const [rendering, setRendering] = useState(true);
  const [renderFailed, setRenderFailed] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const previewUrlRef = useRef('');

  const resolvedAssetBase = resolveCertificateAssetBaseUrl(assetBaseUrl);

  const certificateInput = useMemo<OfficialCertificateInput>(
    () => ({
      studentName: data.studentName,
      studentNameAr: data.studentNameAr,
      studentNameEn: data.studentNameEn,
      courseName: data.courseName,
      courseNameAr: data.courseNameAr,
      courseNameEn: data.courseNameEn,
      issueDate: data.issueDate,
      certificateNumber: data.certificateNumber,
      verificationUrl: data.verificationUrl,
      titleAr: data.titleAr,
      titleEn: data.titleEn,
      leadAr: data.leadAr,
      leadEn: data.leadEn,
      subAr: data.subAr,
      subEn: data.subEn,
      bodyAr: data.bodyAr,
      bodyEn: data.bodyEn,
      signatoryNameAr: data.signatoryNameAr,
      signatoryNameEn: data.signatoryNameEn,
      signatureUrl: data.signatureUrl,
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
    let active = true;
    setRendering(true);
    setRenderFailed(false);

    void renderOfficialCertificatePreviewBlob(certificateInput)
      .then((blob) => {
        if (!active) return;
        const nextUrl = URL.createObjectURL(blob);
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = nextUrl;
        setPreviewUrl(nextUrl);
      })
      .catch(() => {
        if (!active) return;
        setRenderFailed(true);
      })
      .finally(() => {
        if (active) setRendering(false);
      });

    return () => {
      active = false;
    };
  }, [certificateInput]);

  useEffect(
    () => () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = '';
      }
    },
    [],
  );

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setDownloadError('');
    try {
      await downloadOfficialCertificatePdf(certificateInput);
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
  const altText = data.certificateNumber
    ? `${ar ? 'شهادة منارتك الرسمية' : 'Official Manaratak Certificate'} ${data.certificateNumber}`
    : ar
      ? 'شهادة منارتك الرسمية'
      : 'Official Manaratak Certificate';

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        dir="ltr"
        className="relative w-full aspect-[1404/993] overflow-hidden rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-white shadow-[0_3px_14px_rgba(20,43,95,0.08)]"
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={altText}
            className="block h-full w-full object-contain select-none"
          />
        ) : rendering ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F6F8FA] dark:bg-[#0B1529]/80 text-[#142B5F] dark:text-[#CBD5E1]">
            <Loader2 className="h-5 w-5 animate-spin text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
            <span className="text-[11px] font-bold">
              {ar ? 'جارٍ تجهيز معاينة الشهادة الرسمية…' : 'Rendering official certificate preview…'}
            </span>
          </div>
        ) : renderFailed ? (
          <div
            dir={ar ? 'rtl' : 'ltr'}
            className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#F6F8FA] dark:bg-[#0B1529]/80 p-4 text-center"
          >
            <p className="text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
              {ar ? 'تعذر عرض المعاينة المرئية حالياً' : 'Visual preview is currently unavailable'}
            </p>
            <p className="text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
              {ar
                ? 'يمكنك تنزيل الشهادة مباشرة بصيغة PDF الرسمية بالضغط على الزر أدناه.'
                : 'You can still download the official A4 PDF using the button below.'}
            </p>
          </div>
        ) : null}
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
