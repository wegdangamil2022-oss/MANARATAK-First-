import '../public-template/template.css';
import { certificateCopy, certificateStatusCopy } from '@manaratak/shared';
import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileBadge2,
  Hash,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { ApiClient, CertificateVerificationDto } from '../../api/client';
import { Seo } from '../../components/Seo';
import { useTranslation } from '../../i18n/I18nProvider';
import { BottomNavBar } from '../public-template/components/BottomNavBar';
import { Header } from '../public-template/components/Header';
import { NavigationDrawer } from '../public-template/components/NavigationDrawer';
import { readStored, writeStored } from '../public-template/storage';
import { OfficialCertificateViewer } from './OfficialCertificateViewer';

const SECTION_CARD_CLASS =
  "relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden font-['Cairo',sans-serif]";

export function CertificateVerificationPage() {
  const { t, language, dir } = useTranslation();
  const isAr = language !== 'en';
  const locale = isAr ? 'ar' : 'en';
  const copy = useCallback((value: string) => certificateCopy(language, value), [language]);
  const routerNavigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || '';
  const [verificationCode, setVerificationCode] = useState(initialCode);
  const [result, setResult] = useState<CertificateVerificationDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOfficialTemplate, setShowOfficialTemplate] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = readStored('manaratak_dark_mode');
    if (saved !== null) return saved === 'true';
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    writeStored('manaratak_dark_mode', String(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [isDarkMode]);

  const navigatePlatform = useCallback(
    (target: string) => {
      const prefix = `/${locale}`;
      const routeMap: Record<string, string> = {
        home: prefix,
        all: prefix,
        search: `${prefix}/search`,
        favorites: `${prefix}/favorites`,
        channels: `${prefix}/channels`,
        notifications: `${prefix}/notifications`,
        account: `${prefix}/student`,
        chat: `${prefix}/student?tab=messaging`,
        tracker: `${prefix}/tracker`,
        scholarships: `${prefix}/scholarships`,
        courses: `${prefix}/courses`,
        exams: `${prefix}/international-tests`,
        universities: `${prefix}/universities`,
        majors: `${prefix}/majors`,
        countries: `${prefix}/countries`,
        services: `${prefix}/services`,
        articles: `${prefix}/articles`,
        'ai-tools': `${prefix}/tools`,
        tools: `${prefix}/tools`,
        jobs: `${prefix}/careers`,
        careers: `${prefix}/careers`,
      };
      routerNavigate(routeMap[target] ?? prefix);
    },
    [locale, routerNavigate],
  );

  const handleToggleLanguage = useCallback(() => {
    const nextLocale = isAr ? 'en' : 'ar';
    const query = searchParams.toString();
    routerNavigate(`/${nextLocale}/certificates/verify${query ? `?${query}` : ''}`);
  }, [isAr, routerNavigate, searchParams]);

  const normalizedCode = useMemo(() => verificationCode.trim(), [verificationCode]);
  const verificationRequest = useRef(0);

  const verify = useCallback(
    async (code: string, updateUrl = true) => {
      const request = ++verificationRequest.current;
      const normalized = code.trim();
      if (!normalized) {
        setError(copy('أدخل رمز التحقق من الشهادة.'));
        setResult(null);
        return;
      }
      setLoading(true);
      setError(null);
      setResult(null);
      setShowOfficialTemplate(true);
      try {
        const verification = await ApiClient.verifyCertificate(normalized);
        if (request !== verificationRequest.current) return;
        setResult(verification);
        if (updateUrl) setSearchParams({ code: normalized });
      } catch (err: any) {
        if (request !== verificationRequest.current) return;
        setError(
          err.message === 'Certificate not found'
            ? copy('لم يتم العثور على شهادة بهذا الرمز.')
            : err.message || copy('تعذر التحقق من الشهادة.'),
        );
      } finally {
        if (request === verificationRequest.current) setLoading(false);
      }
    },
    [setSearchParams, copy],
  );

  useEffect(() => {
    setVerificationCode(initialCode);
    if (initialCode.trim()) void verify(initialCode, false);
    else {
      ++verificationRequest.current;
      setResult(null);
      setError(null);
      setLoading(false);
    }
    return () => {
      ++verificationRequest.current;
    };
  }, [initialCode, verify]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await verify(normalizedCode);
  };

  const verificationUrl = useMemo(() => {
    if (result?.verificationUrl) return result.verificationUrl;
    if (typeof window === 'undefined' || !normalizedCode) return undefined;
    return `${window.location.origin}/certificates/verify?code=${encodeURIComponent(normalizedCode)}`;
  }, [result?.verificationUrl, normalizedCode]);

  const handleCopyLink = async () => {
    if (!verificationUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(verificationUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const hasDirectQrScan = Boolean(initialCode.trim());
  const courseDisplayName =
    result?.achievementDisplayName ||
    result?.courseDisplayName ||
    result?.learningPathDisplayName ||
    copy('غير متاح');

  const primaryStudentName =
    (isAr ? result?.recipientDisplayNames?.ar : result?.recipientDisplayNames?.en) ||
    result?.recipientDisplayName ||
    copy('مرجع طالب محمي');
  const secondaryStudentName = (() => {
    const arName = result?.recipientDisplayNames?.ar?.trim();
    const enName = result?.recipientDisplayNames?.en?.trim();
    if (!arName || !enName || arName === enName) return undefined;
    return isAr ? enName : arName;
  })();

  const hasScore = Boolean(result && (result.grade || result.score != null));

  return (
    <div
      dir={dir}
      className="manaratak-public flex flex-col min-h-screen w-full bg-[#F6F8FA] dark:bg-[#09152F] text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] pb-[76px] sm:pb-24 transition-colors mn-panel"
    >
      <Seo
        title={t('verify_certificate')}
        description={t('verify_issued_manaratak_certificates_using_a_publi')}
      />

      {/* Official Manaratak Platform Header */}
      <Header
        language={locale}
        onToggleLanguage={handleToggleLanguage}
        onOpenMenu={() => setIsMenuOpen(true)}
        onOpenNotifications={() => navigatePlatform('notifications')}
        onOpenProfile={() => navigatePlatform('account')}
        activeTab="more"
        onTabChange={(tab) => navigatePlatform(String(tab))}
        onSelectCategory={(category) => navigatePlatform(String(category))}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
      />

      <main className="w-full flex-1">
        <div className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto">
          {/* 1. SIGNATURE MANARATAK CURVED SVG HERO */}
          <div className="relative w-full overflow-hidden">
            <div className="relative w-full h-[104px] sm:h-[116px] md:h-[132px]">
              <svg
                viewBox="0 0 500 120"
                preserveAspectRatio="none"
                className="w-full h-full absolute inset-0 block"
              >
                <defs>
                  <linearGradient id="certVerifyHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#142B5F" />
                    <stop offset="52%" stopColor="#153B75" />
                    <stop offset="100%" stopColor="#0E7C86" />
                  </linearGradient>
                </defs>

                <path d="M 0,0 L 500,0 L 500,96 Q 250,116 0,96 Z" fill="url(#certVerifyHeroNavyRight)" />

                <g opacity="0.18">
                  <path
                    d="M -50,30 Q 120,-10 260,35 T 550,20"
                    stroke="#DFC276"
                    strokeWidth="1.25"
                    fill="none"
                  />
                  <path
                    d="M -30,64 Q 150,24 320,58 T 560,38"
                    stroke="#DFC276"
                    strokeWidth="0.9"
                    fill="none"
                  />
                  <circle cx="42" cy="24" r="1.4" fill="#DFC276" />
                  <circle cx="58" cy="18" r="1" fill="#DFC276" />
                  <circle cx="448" cy="22" r="1.4" fill="#DFC276" />
                  <circle cx="462" cy="36" r="1" fill="#DFC276" />
                </g>

                <path
                  d="M 0,96 Q 250,116 500,96"
                  fill="none"
                  stroke="#DFC276"
                  strokeOpacity="0.68"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>

              <div
                className="absolute inset-0 flex items-center px-4 sm:px-6 md:px-8 pt-1 pb-4 z-10"
                dir={dir}
              >
                <div className="flex flex-col text-start min-w-0 flex-1">
                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-7.5 h-7.5 sm:w-8.5 sm:h-8.5 md:w-9.5 md:h-9.5 rounded-xl bg-white/12 backdrop-blur-md border border-[#DFC276]/45 flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.16)] shrink-0"
                    >
                      <Award className="w-4 h-4 sm:w-4.5 sm:h-4.5 md:w-5 md:h-5 text-[#DFC276]" strokeWidth={2} />
                    </span>
                    <h1 className="text-[14px] sm:text-[16px] md:text-xl font-extrabold text-white leading-snug drop-shadow-2xs">
                      {isAr ? 'التحقق من شهادة منصة منارتك' : 'Verify a MANARATAK Certificate'}
                    </h1>
                  </div>
                  <p className="text-[10px] sm:text-[11px] md:text-[12.5px] font-medium text-[#DDEFF2] leading-relaxed mt-1.5 line-clamp-2">
                    {copy('تحقّق لحظياً من صحة الشهادة وسلامة الختم الرقمي المشفّر وبيانات الطالب والدورة.')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2. MAIN RESPONSIVE CONTENT GRID */}
          <div className="px-2 sm:px-3 md:px-5 -mt-2 sm:-mt-2.5 md:mt-2 relative z-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 md:gap-5 items-start">
              {/* VERIFICATION RESULT COLUMN (Appears FIRST on mobile when opened via QR scan) */}
              <div className={`lg:col-span-8 space-y-3.5 md:space-y-4 ${hasDirectQrScan ? 'order-1 lg:order-2' : 'order-2 lg:order-2'}`}>
                {!result && !loading && (
                  <div className={`${SECTION_CARD_CLASS} py-10 md:py-14 text-center`}>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
                    />
                    <div className="mx-auto w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 flex items-center justify-center mb-3">
                      <QrCode className="w-6 h-6 md:w-7 md:h-7 text-[#0E7C86] dark:text-[#38C6D4]" />
                    </div>
                    <h2 className="text-[13px] sm:text-[14.5px] md:text-[16px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                      {isAr ? 'جاهز للتحقق من الشهادة' : 'Ready to Verify Certificate'}
                    </h2>
                    <p className="mt-1.5 mx-auto max-w-md text-[11px] sm:text-[12px] md:text-[13px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                      {copy('أدخل رمز التحقق المطبوع على الشهادة أو امسح رمز الـ QR لعرض البيانات الموثّقة مباشرة من سجل الشهادات.')}
                    </p>
                  </div>
                )}

                {loading && (
                  <div className={`${SECTION_CARD_CLASS} py-10 md:py-14 text-center`}>
                    <div className="mx-auto w-10 h-10 rounded-full border-2 border-[#0E7C86]/25 border-t-[#0E7C86] animate-spin mb-3" />
                    <p className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {isAr ? 'جارٍ فحص سجل الشهادات والختم الرقمي…' : t('checking_certificate_registry')}
                    </p>
                  </div>
                )}

                {result && (
                  <>
                    {/* A. VERIFICATION STATUS + EXECUTIVE DATA CARD */}
                    <section className={SECTION_CARD_CLASS}>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#142B5F] via-[#DFC276] to-[#0E7C86]"
                      />

                      {/* Compact Status Header Banner */}
                      <div
                        className={`rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 mb-4 border flex flex-wrap items-center justify-between gap-2.5 ${
                          result.isValid
                            ? 'bg-[#F6F8FA] dark:bg-[#0B1529]/75 border-[#0E7C86]/25 dark:border-[#38C6D4]/32'
                            : 'bg-rose-50/75 dark:bg-rose-950/35 border-rose-200 dark:border-rose-500/35'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7.5 h-7.5 md:w-8 md:h-8 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${
                              result.isValid
                                ? 'bg-[#0E7C86] text-white'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {result.isValid ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <XCircle className="w-4 h-4" />
                            )}
                          </span>
                          <h2 className="text-[12.5px] sm:text-[13.5px] md:text-[14.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                            {result.isValid ? copy('شهادة صحيحة وموثّقة رسمياً') : copy('الشهادة غير صالحة')}
                          </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold border ${
                              result.isValid
                                ? 'bg-white dark:bg-[#10264A] border-[#0E7C86]/30 text-[#0E7C86] dark:text-[#38C6D4]'
                                : 'bg-white dark:bg-[#10264A] border-rose-300 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {result.isValid ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            <span>{certificateStatusCopy(language, result.status)}</span>
                          </span>

                          {verificationUrl && (
                            <button
                              type="button"
                              onClick={() => void handleCopyLink()}
                              className="inline-flex items-center gap-1 rounded-full border border-[#142B5F]/15 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86]/50 transition-colors cursor-pointer"
                            >
                              {copiedLink ? (
                                <Check className="w-3 h-3 text-[#0E7C86]" />
                              ) : (
                                <Copy className="w-3 h-3 text-[#0E7C86]" />
                              )}
                              <span>
                                {copiedLink
                                  ? isAr
                                    ? 'تم النسخ'
                                    : 'Copied'
                                  : isAr
                                    ? 'نسخ الرابط'
                                    : 'Copy link'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {result.verificationFailure ? (
                        <p
                          role="status"
                          className="mb-4 rounded-xl border border-amber-300/70 bg-amber-50/80 dark:bg-amber-950/30 p-3 text-[11.5px] sm:text-[12.5px] font-bold text-amber-900 dark:text-amber-200"
                        >
                          {copy(
                            result.verificationFailure === 'REVALIDATION_REQUIRED'
                              ? 'تحتاج الشهادة إلى إعادة تحقق معتمدة قبل استخدامها.'
                              : 'تعذر إثبات سلامة الشهادة؛ لم تُعرض بياناتها.',
                          )}
                        </p>
                      ) : null}

                      {/* Verified Certificate Fields Grid (Matches Scholarships & Majors Detail Quick-Info Cards) */}
                      {result.integrityVerified ? (
                        <>
                          <VerificationSectionHeader
                            icon={FileBadge2}
                            title={isAr ? 'بيانات الشهادة الموثّقة' : 'Verified Certificate Details'}
                            dir={dir}
                          />

                          <div className="grid grid-cols-2 gap-2 md:gap-2.5" dir={dir}>
                            <InfoTile
                              icon={User}
                              label={copy('اسم الطالب')}
                              value={primaryStudentName}
                              subValue={secondaryStudentName}
                              spanClass="col-span-2 sm:col-span-1"
                            />
                            <InfoTile
                              icon={BookOpen}
                              label={copy('الدورة أو البرنامج')}
                              value={courseDisplayName}
                              subValue={
                                result.achievementDisplayNames?.en &&
                                result.achievementDisplayNames.en !== courseDisplayName
                                  ? result.achievementDisplayNames.en
                                  : undefined
                              }
                              spanClass="col-span-2 sm:col-span-1"
                            />
                            <InfoTile
                              icon={Hash}
                              label={copy('رقم الشهادة')}
                              value={result.serialNumber}
                              mono
                              spanClass="col-span-2 sm:col-span-1"
                            />
                            <InfoTile
                              icon={Calendar}
                              label={copy('تاريخ الإصدار')}
                              value={formatDate(result.issuedAt, language)}
                            />
                            <InfoTile
                              icon={CalendarCheck2}
                              label={copy('تاريخ الإكمال')}
                              value={formatDate(result.completedAt, language)}
                            />
                            <InfoTile
                              icon={Building2}
                              label={copy('الجهة المصدرة')}
                              value={result.issuerName || 'MANARATAK'}
                            />
                            {hasScore && (
                              <InfoTile
                                icon={Sparkles}
                                label={isAr ? 'الدرجة المحققة' : 'Score Achieved'}
                                value={result.grade || `${Math.round(result.score!)}%`}
                                accentValue
                              />
                            )}
                            <InfoTile
                              icon={Clock}
                              label={copy('صلاحية الشهادة')}
                              value={
                                result.validityPolicy === 'PERMANENT'
                                  ? copy('دائمة')
                                  : result.validityPolicy === 'RENEWABLE'
                                    ? copy('قابلة للتجديد')
                                    : copy('محددة المدة')
                              }
                              subValue={
                                result.expiresAt
                                  ? `${copy('تاريخ الانتهاء')}: ${formatDate(result.expiresAt, language)}`
                                  : copy('لا يوجد تاريخ انتهاء')
                              }
                              spanClass={hasScore ? 'col-span-2 sm:col-span-1' : 'col-span-1 sm:col-span-2'}
                            />
                          </div>

                          {result.issuerAffiliation && (
                            <div className="mt-3 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 text-[11px] sm:text-[12px] leading-relaxed text-[#3D5166] dark:text-[#CBD5E1]">
                              <p className="font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                                {language === 'en'
                                  ? 'The issuer name above is the signed historical name. Current affiliation:'
                                  : 'اسم الجهة أعلاه هو الاسم التاريخي الموقّع. حالة الانتماء الحالية:'}{' '}
                                <span className="text-[#0E7C86] dark:text-[#38C6D4]">
                                  {({
                                    CURRENT: language === 'en' ? 'Current approved affiliation' : 'انتماء حالي معتمد',
                                    CHANGED: language === 'en' ? 'Affiliation changed after issuance' : 'تغيّر الانتماء بعد الإصدار',
                                    RETIRED: language === 'en' ? 'Affiliation retired or suspended' : 'انتماء متقاعد أو موقوف',
                                    UNAVAILABLE: language === 'en' ? 'Current owner unavailable' : 'المالك الحالي غير متاح',
                                    UNVERIFIED: language === 'en' ? 'Current authority unverified' : 'التفويض الحالي غير متحقق',
                                    LEGACY_UNVERIFIED: language === 'en' ? 'Historical affiliation not captured' : 'لم يُحفظ الانتماء التاريخي',
                                    NOT_APPLICABLE: language === 'en' ? 'Platform issuer' : 'جهة إصدار المنصة',
                                  })[result.issuerAffiliation.state]}
                                </span>
                              </p>
                              {result.issuerAffiliation.currentDisplayName && (
                                <p className="mt-0.5 font-semibold">{result.issuerAffiliation.currentDisplayName}</p>
                              )}
                            </div>
                          )}

                          {result.skills.length > 0 && (
                            <div className="mt-4 pt-3.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/20">
                              <h3 className="text-[11.5px] sm:text-[12.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] mb-2">
                                {copy('المهارات المثبتة')}
                              </h3>
                              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                                {result.skills.map((skill) => (
                                  <span
                                    key={skill}
                                    className="inline-flex items-center px-3 py-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 text-[#142B5F] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11.5px] font-bold"
                                  >
                                    {skill}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <p role="alert" className="text-[12px] sm:text-[13px] font-bold text-rose-700 dark:text-rose-300">
                          {copy('تعذر إثبات بيانات الشهادة؛ لا تُعرض ادعاءات غير موثوقة.')}
                        </p>
                      )}

                      {/* Cryptographic Seal & Digital Certificate Notice (Unified Manaratak Identity) */}
                      <div className="mt-4 space-y-2.5">
                        <div
                          className={`relative overflow-hidden flex items-start gap-2.5 sm:gap-3 rounded-xl border p-3 sm:p-3.5 ${
                            result.integrityVerified
                              ? 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 border-[#142B5F]/10 dark:border-[#7EAEE5]/22 text-[#142B5F] dark:text-[#F1F5F9]'
                              : 'bg-rose-50/75 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-200'
                          }`}
                        >
                          {result.integrityVerified && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#34BFC9] dark:to-[#142B5F]"
                            />
                          )}
                          <span
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              result.integrityVerified
                                ? 'bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276]'
                                : 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
                            }`}
                          >
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <strong className="block text-[11.5px] sm:text-[12.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                              {result.integrityVerified ? copy('الختم الرقمي سليم ومطابق') : copy('تعذر إثبات سلامة الختم')}
                            </strong>
                            <span className="block text-[10.5px] sm:text-[11.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed mt-0.5">
                              {copy('تمت مقارنة البيانات المختومة مع البصمة المشفّرة المحفوظة في سجل شهادات منصة منارتك.')}
                            </span>
                          </div>
                        </div>

                        {result.integrityVerified && (
                          <div className="relative overflow-hidden flex items-start gap-2.5 sm:gap-3 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 sm:p-3.5">
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#34BFC9] dark:to-[#142B5F]"
                            />
                            <span className="w-8 h-8 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                              <Award className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <p className="min-w-0 flex-1 text-[10.5px] sm:text-[11.5px] font-medium leading-relaxed text-[#5C707C] dark:text-[#9BB4C7]">
                              {copy('هذه ')}
                              <strong className="font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                                {copy('شهادة إتمام رقمية صادرة من منصة منارتك')}
                              </strong>{' '}
                              {copy('لإثبات إكمال متطلبات التعلم والاختبارات المحددة بنجاح. لا تمثل درجة جامعية أو اعتمادًا مهنيًا خارجيًا ما لم تظهر جهة اعتماد مستقلة صراحة ضمن بيانات الشهادة.')}
                            </p>
                          </div>
                        )}
                      </div>

                      {result.revokedAt && (
                        <div className="mt-3 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/75 dark:bg-rose-950/30 p-3.5">
                          <h3 className="text-[12px] sm:text-[13px] font-extrabold text-rose-800 dark:text-rose-200">
                            {t('revocation_details')}
                          </h3>
                          <p className="mt-1 text-[11px] sm:text-[12px] text-rose-700 dark:text-rose-300">
                            {t('revoked_at')} {formatDate(result.revokedAt, language)}
                            {copy('. لم تعد هذه الشهادة صالحة للتحقق.')}
                          </p>
                        </div>
                      )}
                    </section>

                    {/* B. EMBEDDED OFFICIAL CERTIFICATE VISUAL PREVIEW (When Valid & Verified) */}
                    {result.integrityVerified && result.isValid && (
                      <section className={SECTION_CARD_CLASS}>
                        <VerificationSectionHeader
                          icon={Award}
                          title={isAr ? 'النسخة الرسمية للشهادة' : 'Official Certificate Document'}
                          dir={dir}
                        />

                        <div className="flex items-center justify-between gap-2 mb-3">
                          <p className="text-[10.5px] sm:text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                            {isAr
                              ? 'معاينة طبق الأصل لقالب الشهادة الرسمي مع إمكانية تنزيلها مباشرة بصيغة PDF.'
                              : 'Official A4 certificate layout ready for viewing or direct PDF download.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowOfficialTemplate((prev) => !prev)}
                            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-1.5 text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] hover:border-[#0E7C86]/60 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
                            <span>
                              {showOfficialTemplate
                                ? isAr
                                  ? 'إخفاء'
                                  : 'Hide'
                                : isAr
                                  ? 'عرض الشهادة'
                                  : 'Show'}
                            </span>
                          </button>
                        </div>

                        {showOfficialTemplate && (
                          <OfficialCertificateViewer
                            locale={locale}
                            studentName={result.recipientDisplayName || ''}
                            studentNameAr={result.recipientDisplayNames?.ar}
                            studentNameEn={result.recipientDisplayNames?.en}
                            courseName={courseDisplayName}
                            courseNameAr={result.achievementDisplayNames?.ar}
                            courseNameEn={result.achievementDisplayNames?.en}
                            issueDate={result.issuedAt}
                            certificateNumber={result.serialNumber}
                            verificationUrl={verificationUrl}
                          />
                        )}
                      </section>
                    )}
                  </>
                )}
              </div>

              {/* MANUAL SEARCH & TRUST SIDEBAR */}
              <aside className={`lg:col-span-4 space-y-3.5 md:space-y-4 ${hasDirectQrScan ? 'order-2 lg:order-1' : 'order-1 lg:order-1'}`}>
                <form onSubmit={handleSubmit} className={SECTION_CARD_CLASS}>
                  <VerificationSectionHeader
                    icon={Search}
                    title={isAr ? 'فحص رمز شهادة' : 'Verify Certificate Code'}
                    dir={dir}
                  />

                  <label className="block">
                    <span className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {copy('رمز التحقق من الشهادة')}
                    </span>
                    <input
                      value={verificationCode}
                      onChange={(event) => setVerificationCode(event.target.value)}
                      placeholder={isAr ? 'مثال: MNR-ABC123...' : t('example_mnr_abc123')}
                      dir="ltr"
                      className="mt-1.5 w-full rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/15 dark:border-[#7EAEE5]/24 px-3.5 py-2.5 font-mono text-[12px] sm:text-[13px] font-bold text-left text-[#142B5F] dark:text-[#F1F5F9] placeholder:text-[#5C707C]/70 outline-none focus:border-[#0E7C86] focus:ring-2 focus:ring-[#0E7C86]/20 transition-all"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={loading || !normalizedCode}
                    className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] hover:opacity-95 px-4 py-2.5 text-[12px] sm:text-[13px] font-extrabold text-white shadow-[0_3px_10px_rgba(20,43,95,0.18)] transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Search className="h-4 w-4 text-[#DFC276]" />
                    <span>{loading ? copy('جارٍ التحقق...') : copy('تحقق من الشهادة')}</span>
                  </button>

                  {error && (
                    <div
                      role="alert"
                      className="mt-3 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/80 dark:bg-rose-950/35 p-3 text-[11px] sm:text-[12px] font-bold text-rose-800 dark:text-rose-200"
                    >
                      {error}
                    </div>
                  )}
                </form>

                <div className={SECTION_CARD_CLASS}>
                  <VerificationSectionHeader
                    icon={ShieldCheck}
                    title={copy('الثقة والخصوصية')}
                    dir={dir}
                  />
                  <p className="text-[11px] sm:text-[12px] leading-relaxed font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                    {copy('يتم فحص حالة الشهادة والختم الرقمي المشفّر مباشرة من السجل الرسمي لمنصة منارتك. حفاظاً على خصوصية المتعلم، لا نعرض البريد الإلكتروني أو بيانات الاتصال الخاصة.')}
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </main>

      <BottomNavBar
        activeTab="more"
        onTabChange={(tab) => navigatePlatform(tab)}
        favoritesCount={0}
        unreadNotificationsCount={0}
      />

      <NavigationDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        userProfile={null}
        language={locale}
        onToggleLanguage={handleToggleLanguage}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onNavigate={(target) => {
          navigatePlatform(String(target));
          setIsMenuOpen(false);
        }}
        unreadCount={0}
      />
    </div>
  );
}

function VerificationSectionHeader({
  icon: Icon,
  title,
  dir = 'rtl',
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  dir?: 'rtl' | 'ltr';
}) {
  const underlineGradient =
    dir === 'ltr'
      ? 'bg-[linear-gradient(90deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(90deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]'
      : 'bg-[linear-gradient(270deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]';

  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
      />
      <div className="flex items-center gap-2 md:gap-2.5 mb-3 md:mb-3.5">
        <span
          aria-hidden="true"
          className="relative overflow-hidden w-6.5 h-6.5 md:w-7.5 md:h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.2)]"
        >
          <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-[4px]" />
          <Icon className="w-3.25 h-3.25 md:w-3.75 md:h-3.75 relative z-10 text-[#DFC276]" />
        </span>
        <span className="inline-flex flex-col items-start min-w-0">
          <h3 className="text-[12.5px] sm:text-[13.5px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug tracking-tight">
            {title}
          </h3>
          <span
            aria-hidden="true"
            className={`w-full min-w-[60px] h-[1.5px] mt-1 rounded-full ${underlineGradient}`}
          />
        </span>
      </div>
    </>
  );
}

function InfoTile({
  icon: Icon,
  label,
  value,
  subValue,
  mono = false,
  accentValue = false,
  spanClass = '',
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  subValue?: string;
  mono?: boolean;
  accentValue?: boolean;
  spanClass?: string;
}) {
  return (
    <div
      className={`${spanClass} bg-[#F6F8FA] dark:bg-[#0B1529]/70 rounded-xl p-2.5 md:p-3 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 shadow-[0_1px_6px_rgba(20,43,95,0.03)] flex items-center gap-2.5 md:gap-3 min-w-0`}
    >
      <div className="w-8 h-8 md:w-9.5 md:h-9.5 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 md:w-4.5 md:h-4.5" aria-hidden="true" />
      </div>
      <div className="flex flex-col min-w-0 text-start flex-1">
        <span className="text-[9.5px] sm:text-[10px] md:text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight">
          {label}
        </span>
        <span
          dir={mono ? 'ltr' : undefined}
          className={`mt-0.5 leading-snug break-words ${
            mono
              ? 'font-mono text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-bold text-start text-[#142B5F] dark:text-[#F1F5F9]'
              : accentValue
                ? 'text-[11.5px] sm:text-[12px] md:text-[13px] font-extrabold text-[#0E7C86] dark:text-[#34BFC9]'
                : 'text-[11px] sm:text-[12px] md:text-[13px] font-bold text-[#142B5F] dark:text-[#F1F5F9]'
          }`}
        >
          {value}
        </span>
        {subValue && (
          <span className="mt-0.5 text-[9.5px] sm:text-[10.5px] md:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-snug break-words">
            {subValue}
          </span>
        )}
      </div>
    </div>
  );
}

function formatDate(value: string | null | undefined, language: 'ar' | 'en' = 'ar'): string {
  if (!value || !Number.isFinite(new Date(value).getTime()))
    return language === 'ar' ? 'غير متاح' : 'Not available';
  return new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(value));
}
