import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useState } from 'react';
import {
  Activity,
  ArrowUpLeft,
  Award,
  Banknote,
  BookOpen,
  Bookmark,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Coins,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe2,
  GraduationCap,
  Heart,
  HelpCircle,
  Info,
  Landmark,
  Languages,
  ListChecks,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
  WalletCards,
} from 'lucide-react';
import { CountryDestination, type FavoriteToggleMeta } from '../types';
import { RelatedArticlesStrip } from './RelatedArticlesStrip';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';
import { CountryFlagImage } from './CountriesSearchPage';
import {
  MAJOR_TABLE_BODY_ROW_CLASS,
  MAJOR_TABLE_HEADER_ROW_CLASS,
  MAJOR_TABLE_WRAPPER_CLASS,
  MajorDualBarMarker,
  MajorImportantNoteBox,
  normalizeMajorSectionTitle,
} from './modal/MajorDetailPrimitives';

interface CountryDetailModalProps {
  country: CountryDestination;
  onClose: () => void;
  onOpenUniversity?: (universityId: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenMajor?: (majorId: string) => void;
  onBrowseMajorField?: (fieldQuery: string) => void;
  onOpenExam?: (examId: string) => void;
  onBrowseScholarships?: (countryId: string) => void;
  onBrowseUniversities?: (countryName: string) => void;
  onOpenArticle?: (articleId: string) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  searchAnchor?: string;
  searchTerm?: string;
}

const COUNTRY_CONTENT_WRAPPER_CLASS =
  "px-2.5 sm:px-3 md:px-4 space-y-3.5 md:space-y-4.5 z-20 relative -mt-3 font-['Cairo',sans-serif]";

const COUNTRY_SECTION_CARD_CLASS =
  "relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden mn-panel font-['Cairo',sans-serif]";

const COUNTRY_TOP_CARD_SURFACE_CLASS =
  'bg-white dark:bg-[#10264A] rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_10px_rgba(20,43,95,0.035)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] mn-panel';

// Exact Scholarship Details Quick-Info Icon Box: Mist+Petrol (Light) -> Royal Navy+Gold (Dark)
const COUNTRY_QUICK_ICON_CLASS =
  'w-8.5 h-8.5 md:w-10 md:h-10 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0 transition-colors';

const COUNTRY_SUBTLE_ICON_CHIP_CLASS =
  'w-7 h-7 rounded-lg bg-[#DDEFF2]/75 dark:bg-[#142B5F] border border-[#0E7C86]/15 dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0';

const COUNTRY_INNER_BOX_CLASS =
  'bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-xl';

const COUNTRY_INNER_INTERACTIVE_CLASS =
  'hover:bg-[#DDEFF2]/40 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/45 active:scale-[0.99] transition-all duration-200 cursor-pointer';

export function parseCountryNotableFields(rawText?: string | null): {
  fields: string[];
  note: string;
} {
  if (!rawText) return { fields: [], note: '' };
  const cleaned = rawText
    .trim()
    .replace(/^\*{1,2}\s*(?:أبرز المجالات الدراسية|مجالات جديرة بالفحص)\s*:?\s*\*{0,2}\s*/u, '')
    .replace(/^(?:أبرز المجالات الدراسية|مجالات جديرة بالفحص)\s*:\s*/u, '')
    .replace(/^\*+\s*/, '')
    .trim();
  if (!cleaned) return { fields: [], note: '' };

  const sentenceBreak = cleaned.match(/\.(?:\s+|$)/);
  const splitIdx = sentenceBreak?.index ?? -1;
  const listPart = splitIdx > 0 ? cleaned.slice(0, splitIdx).trim() : cleaned;
  const notePart = splitIdx > 0 ? cleaned.slice(splitIdx + 1).trim() : '';

  const fields = listPart
    .split(/[،,؛;•|\n]+/u)
    .map((part, idx) => {
      let item = part.replace(/^\s*[-–—*•]+\s*/, '').replace(/\.$/, '').trim();
      if (idx > 0) {
        item = item.replace(/^و(?=\S)/u, '').trim();
      }
      return item;
    })
    .filter((item) => item.length >= 2 && item.length <= 72);

  if (fields.length < 2) {
    return { fields: [], note: cleaned };
  }
  return { fields, note: notePart };
}

export function resolveNotableFieldSearchQuery(fieldLabel: string): string {
  const cleaned = (fieldLabel || '').trim();
  if (!cleaned) return '';
  const firstClause = cleaned.split(/\s+و(?=\S)/u)[0]?.trim() || cleaned;
  if (/^العلوم\s+الطبيعية$/u.test(firstClause)) return 'العلوم';
  if (/^العلوم\s+الزراعية$/u.test(firstClause)) return 'الزراعة';
  if (/^العلوم\s+البحرية$/u.test(firstClause)) return 'العلوم';
  if (/^العلوم\s+البيئية$/u.test(firstClause)) return 'البيئة';
  return firstClause;
}

export function cleanAdmissionDocuments(
  docs: string[],
  deadlinesNoteAr?: string | null,
): string[] {
  const normalizedDeadline = (deadlinesNoteAr || '').trim();
  return docs
    .map((raw) => {
      let value = (raw || '').trim();
      if (!value) return '';
      if (normalizedDeadline) {
        if (value.endsWith(normalizedDeadline)) {
          value = value.slice(0, value.length - normalizedDeadline.length).trim();
        } else {
          value = value.replace(/\s*مواعيد القبول:\s*[\s\S]+$/u, '').trim();
        }
      }
      return value;
    })
    .filter(Boolean);
}

export function parseCountryDocumentItem(raw: string): {
  title?: string;
  detail: string;
} {
  const trimmed = (raw || '').trim();
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 2 && colonIdx <= 56) {
    const before = trimmed.slice(0, colonIdx).trim();
    const after = trimmed.slice(colonIdx + 1).trim();
    if (before && after && !/https?/i.test(before)) {
      return { title: before, detail: after };
    }
  }
  return { detail: trimmed };
}

function dedupeVisaHighlights(summary?: string | null, highlights?: string[]): string[] {
  if (!highlights || highlights.length === 0) return [];
  const normalizedSummary = (summary || '').replace(/\s+/g, ' ').trim();
  if (!normalizedSummary) return highlights;
  const allIncluded = highlights.every((item) =>
    normalizedSummary.includes(item.replace(/\s+/g, ' ').trim()),
  );
  return allIncluded ? [] : highlights;
}

function cleanRoadmapStepDetail(detail?: string | null, timelineNote?: string | null): string {
  let value = (detail || '').trim();
  const note = (timelineNote || '').trim();
  if (value && note && value.endsWith(note)) {
    value = value.slice(0, value.length - note.length).trim();
  }
  return value;
}

function resolveDocumentIcon(rawText: string) {
  if (/جواز|passport/i.test(rawText)) return Globe2;
  if (/شهادة\s+دراسية|كشف\s+الدرجات|المؤهل|الثانوية|بكالوريوس|transcript|degree|diploma/i.test(rawText)) {
    return GraduationCap;
  }
  if (/لغة|HSK|IELTS|TOEFL|language/i.test(rawText)) return Languages;
  if (/اختبار|امتحان|CSCA|exam|test/i.test(rawText)) return FileCheck2;
  if (/فحص\s+طبي|طبي|صحي|medical|health/i.test(rawText)) return Activity;
  if (/مالي|بنك|تمويل|financial|bank/i.test(rawText)) return Banknote;
  if (/خلو\s+سوابق|تأشيرة|إقامة|تأمين|أمن|police|visa|insurance/i.test(rawText)) return ShieldCheck;
  return FileText;
}

function resolveDegreeIcon(track: string) {
  if (/لغة|language|تحضير|تأسيس/i.test(track)) return Languages;
  if (/دكتوراه|دكتوراة|phd|doctor/i.test(track)) return Award;
  if (/ماجستير|master/i.test(track)) return BookOpen;
  return GraduationCap;
}

function localizeInstitutionType(raw?: string, isAr = true): string {
  const val = (raw || '').trim();
  if (!val) return isAr ? 'جامعة معتمدة' : 'Accredited';
  if (!isAr) return val;
  const lower = val.toLowerCase();
  if (lower.includes('comprehensive')) return 'جامعة شاملة';
  if (lower.includes('research')) return 'جامعة بحثية';
  if (lower.includes('technical') || lower.includes('technology') || lower.includes('polytechnic')) {
    return 'جامعة تقنية';
  }
  if (lower.includes('medical') || lower.includes('health')) return 'جامعة طبية';
  if (lower.includes('private')) return 'جامعة خاصة';
  if (lower.includes('public') || lower.includes('national') || lower.includes('state')) {
    return 'جامعة حكومية';
  }
  if (lower.includes('specialized') || lower.includes('specialist')) return 'جامعة متخصصة';
  if (lower.includes('arts') || lower.includes('humanities')) return 'جامعة فنون وإنسانيات';
  if (lower.includes('business') || lower.includes('management')) return 'كلية أعمال وإدارة';
  if (lower.includes('institute')) return 'معهد عالٍ';
  if (lower.includes('college')) return 'كلية جامعية';
  if (lower.includes('university')) return 'جامعة معتمدة';
  return val;
}

export const CountryDetailModal: React.FC<CountryDetailModalProps> = ({
  country,
  onClose,
  onOpenUniversity,
  onOpenScholarship,
  onOpenMajor,
  onBrowseMajorField,
  onOpenExam,
  onBrowseScholarships,
  onBrowseUniversities,
  onOpenArticle,
  isFavorite = false,
  onToggleFavorite,
  searchAnchor,
  searchTerm,
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useDetailSearchTarget(searchAnchor, searchTerm);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 2000);
  };

  const handleFavoriteClick = () => {
    onToggleFavorite?.(country.id, {
      title: `${country.flagEmoji || country.flag || ''} ${country.name}`.trim(),
      subtitle: country.continent || 'وجهة دراسية',
      meta: country.capitalCity,
      slug: country.slug || country.id,
    });
    showToast(
      isFavorite
        ? isAr
          ? 'تمت إزالة الدولة من المفضلة'
          : 'Removed from favorites'
        : isAr
          ? 'تمت إضافة الدولة إلى المفضلة'
          : 'Added to favorites',
    );
  };

  const handleShareClick = () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && shareUrl) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    showToast(isAr ? 'تم نسخ رابط الدولة للمشاركة' : 'Country link copied');
  };

  const guide = isAr ? (country.guideSections ?? null) : null;
  const identity = guide?.countryIdentity;

  const officialDisplayName =
    isAr && identity?.officialNameAr
      ? identity.officialNameAr
      : country.nameEn && country.nameEn !== country.name
        ? country.nameEn
        : '';
  const locationDisplay = identity?.locationAr || country.subregion || country.continent || '';
  const countryCodeBadge = [country.iso2Code || country.iso3Code, country.callingCode]
    .filter(Boolean)
    .join(' • ');

  const quickFacts: Array<{
    key: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    label: string;
    value: string;
    highlight?: boolean;
    onClick?: () => void;
  }> = [
    ...(country.continent
      ? [
          {
            key: 'continent',
            icon: Globe2,
            label: isAr ? 'القارة' : 'Region',
            value: country.continent,
          },
        ]
      : []),
    ...(identity?.capitalAr || country.capitalCity
      ? [
          {
            key: 'capital',
            icon: MapPin,
            label: isAr ? 'العاصمة' : publicT('public_capital'),
            value: identity?.capitalAr || country.capitalCity || '',
          },
        ]
      : []),
    ...(identity?.currencyLabelAr || country.currencyCode
      ? [
          {
            key: 'currency',
            icon: Banknote,
            label: isAr ? 'العملة' : publicT('public_currency_2'),
            value: identity?.currencyLabelAr || country.currencyCode || '',
          },
        ]
      : []),
    ...(identity?.studyLanguageLabelAr || country.languageOfStudy.length > 0
      ? [
          {
            key: 'studyLanguage',
            icon: Languages,
            label: isAr ? 'لغة الدراسة' : publicT('public_study_languages_2'),
            value: identity?.studyLanguageLabelAr || country.languageOfStudy.join('، ') || '',
          },
        ]
      : []),
    ...(country.universitiesCount != null && country.universitiesCount > 0
      ? [
          {
            key: 'universitiesCount',
            icon: Building2,
            label: isAr ? 'الجامعات' : 'Universities',
            value: isAr ? `${country.universitiesCount} جامعة` : `${country.universitiesCount}`,
            onClick: onBrowseUniversities
              ? () => onBrowseUniversities(country.name)
              : undefined,
          },
        ]
      : []),
    ...(country.scholarshipsCount != null && country.scholarshipsCount > 0
      ? [
          {
            key: 'scholarshipsCount',
            icon: GraduationCap,
            label: isAr ? 'المنح المتاحة' : 'Scholarships',
            value: isAr ? `${country.scholarshipsCount} منحة` : `${country.scholarshipsCount}`,
            highlight: true,
            onClick: onBrowseScholarships
              ? () => onBrowseScholarships(country.id)
              : undefined,
          },
        ]
      : []),
  ];

  const overviewParagraphs = (country.description || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const degreeRows = guide?.degreeTracks?.rows ?? [];
  const notableFieldsParsed = parseCountryNotableFields(guide?.degreeTracks?.notableFieldsAr);
  const rawAdmissionDocs =
    guide?.admissionDetails?.documentsAr?.length
      ? guide.admissionDetails.documentsAr
      : country.admissionHighlights ?? [];
  const admissionDocs = cleanAdmissionDocuments(
    rawAdmissionDocs,
    guide?.admissionDetails?.deadlinesNoteAr,
  );
  const tuitionRows = guide?.tuitionByField?.rows ?? [];
  const livingRows =
    guide?.livingBudget?.rows?.length
      ? guide.livingBudget.rows
      : (country.costHighlights ?? []).map((item) => ({
          item: item.label,
          monthlyCost: item.value,
        }));
  const studentCities = guide?.studentCities ?? [];
  const roadmapSteps = guide?.applicationRoadmap?.steps ?? [];
  const faqItems = guide?.faqItems ?? [];
  const sourceGroups = guide?.officialSourceGroups ?? [];
  const visaSummaryText = guide?.visaDetails?.summaryAr || country.visaSummary;
  const visibleVisaHighlights = dedupeVisaHighlights(visaSummaryText, country.visaHighlights);

  const flatOfficialSources =
    sourceGroups.length > 0
      ? sourceGroups.flatMap((group) =>
          group.links.map((link) => ({
            url: link.url,
            label: link.labelAr,
            category: group.categoryAr,
          })),
        )
      : (country.officialLinks ?? []).map((link) => ({
          url: link.url,
          label: link.label,
          category: link.note || (isAr ? 'مصدر رسمي معتمد' : 'Official Source'),
        }));

  const linkedScholarships = country.featuredScholarships ?? [];
  const linkedUniversities = country.featuredUniversities ?? [];
  const linkedMajors = country.featuredMajors ?? [];
  const isHydratingBody =
    overviewParagraphs.length === 0 &&
    !guide &&
    degreeRows.length === 0 &&
    admissionDocs.length === 0;

  const countryImportantNotes: Array<{ label: string; text: string }> = [
    ...(guide?.tuitionByField?.footerNoteAr
      ? [
          {
            label: isAr ? 'ملاحظة حول الرسوم الدراسية' : 'Tuition Fees Note',
            text: guide.tuitionByField.footerNoteAr,
          },
        ]
      : []),
    ...(guide?.livingBudget?.footerNoteAr
      ? [
          {
            label: isAr ? 'تنبيه حول الميزانية وبداية الدراسة' : 'Budget & Startup Note',
            text: guide.livingBudget.footerNoteAr,
          },
        ]
      : []),
    ...(guide?.applicationRoadmap?.timelineNoteAr
      ? [
          {
            label: isAr ? 'ملاحظة حول مواعيد التقديم' : 'Application Timeline Note',
            text: guide.applicationRoadmap.timelineNoteAr,
          },
        ]
      : []),
  ];

  const quickJumpItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    ...(overviewParagraphs.length > 0
      ? [{ id: 'country-about', label: isAr ? 'نبذة عامة' : 'Overview', icon: FileText }]
      : []),
    ...(guide?.degreeTracks || country.studySystemSummary
      ? [{ id: 'country-degrees', label: isAr ? 'نظام التعليم' : 'Education', icon: GraduationCap }]
      : []),
    ...(guide?.admissionDetails ||
    admissionDocs.length > 0 ||
    (country.requiredExams?.length ?? 0) > 0
      ? [{ id: 'country-admission', label: isAr ? 'القبول' : 'Admission', icon: FileCheck2 }]
      : []),
    ...(guide?.tuitionByField && (tuitionRows.length > 0 || guide.tuitionByField.introAr)
      ? [{ id: 'country-tuition', label: isAr ? 'الرسوم' : 'Tuition', icon: Banknote }]
      : []),
    ...(country.monthlyLivingCostLabel ||
    country.livingCost ||
    livingRows.length > 0 ||
    guide?.livingBudget
      ? [{ id: 'country-costs', label: isAr ? 'المعيشة' : 'Living', icon: WalletCards }]
      : []),
    ...(linkedScholarships.length > 0 || (country.scholarshipsCount ?? 0) > 0
      ? [{ id: 'country-scholarships', label: isAr ? 'المنح' : 'Scholarships', icon: Award }]
      : []),
    ...(linkedUniversities.length > 0 || (country.universitiesCount ?? 0) > 0
      ? [{ id: 'country-universities', label: isAr ? 'الجامعات' : 'Universities', icon: Building2 }]
      : []),
    ...(visaSummaryText || visibleVisaHighlights.length > 0 || guide?.visaDetails
      ? [{ id: 'country-visa', label: isAr ? 'التأشيرة' : 'Visa', icon: ShieldCheck }]
      : []),
    ...(guide?.studentLifeAndWork || (country.studentLifeHighlights?.length ?? 0) > 0
      ? [{ id: 'country-life', label: isAr ? 'الحياة والعمل' : 'Life & Work', icon: Users }]
      : []),
    ...(roadmapSteps.length > 0
      ? [{ id: 'country-roadmap', label: isAr ? 'خطوات التقديم' : 'Steps', icon: ListChecks }]
      : []),
    ...(countryImportantNotes.length > 0
      ? [{ id: 'country-important-notes', label: isAr ? 'ملاحظات مهمة' : 'Notes', icon: Info }]
      : []),
    ...(faqItems.length > 0 || flatOfficialSources.length > 0
      ? [{ id: 'country-faq-sources', label: isAr ? 'المصادر' : 'Sources', icon: HelpCircle }]
      : []),
  ];

  const jumpToCountrySection = (sectionId: string) => {
    if (typeof document === 'undefined') return;
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-14 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen relative overflow-x-hidden mn-panel"
      dir={publicDir}
    >
      {/* ========================================================================= */}
      {/* 1. COMPACT CURVED TOP HERO (EXACT OXFORD & SCHOLARSHIP HERO ARCHITECTURE) */}
      {/* ========================================================================= */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30 flex flex-col md:flex-row items-center gap-1.5 md:gap-2 scale-85 md:scale-100 origin-top-left">
          <DetailBackButton onBack={onClose} mode="back" />
          {onToggleFavorite && (
            <button
              type="button"
              onClick={handleFavoriteClick}
              className="mn-detail-close transition-all active:scale-95 cursor-pointer"
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              title={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            >
              <Heart
                className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                  isFavorite
                    ? 'fill-[#DFC276] text-[#DFC276] dark:fill-[#DFC276] dark:text-[#DFC276]'
                    : 'text-[#142B5F] dark:text-[#EDF5F5]'
                }`}
              />
            </button>
          )}
        </div>

        {/* SVG Hero Background: Exact Navy (#142B5F) -> Petrol (#0E7C86) + Gold Arc Curve */}
        <div className="relative w-full h-[116px] sm:h-[124px] md:h-[146px]">
          <svg
            viewBox="0 0 500 116"
            preserveAspectRatio="none"
            className="w-full h-full absolute inset-0 block"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="countryHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#142B5F" />
                <stop offset="52%" stopColor="#133A6A" />
                <stop offset="100%" stopColor="#0E7C86" />
              </linearGradient>
            </defs>

            <path d="M 0,0 L 500,0 L 500,92 Q 250,112 0,92 Z" fill="url(#countryHeroNavyRight)" />

            <g opacity="0.18">
              <path
                d="M -50,30 Q 120,-10 260,35 T 550,20"
                stroke="#DFC276"
                strokeWidth="1.25"
                fill="none"
              />
              <path
                d="M -30,62 Q 150,22 320,56 T 560,36"
                stroke="#DFC276"
                strokeWidth="0.9"
                fill="none"
              />
              <circle cx="40" cy="24" r="1.4" fill="#DFC276" />
              <circle cx="56" cy="18" r="1" fill="#DFC276" />
              <circle cx="448" cy="22" r="1.4" fill="#DFC276" />
              <circle cx="462" cy="36" r="1" fill="#DFC276" />
            </g>

            <path
              d="M 0,92 Q 250,112 500,92"
              fill="none"
              stroke="#DFC276"
              strokeOpacity="0.68"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>

          {/* Hero Content: Circular Official Flag Emblem + Crisp Country Title & Subtitle */}
          <div
            className="absolute inset-0 flex items-center gap-3 md:gap-4 px-4 sm:px-6 md:px-8 pt-1 pb-4 z-10"
            dir={publicDir}
          >
            <div className="w-11 h-11 md:w-14 md:h-14 rounded-full border border-[#DFC276]/65 p-1 bg-white/10 backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.2)] shrink-0 overflow-hidden flex items-center justify-center">
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-[#0F234C]">
                <CountryFlagImage
                  countryId={country.id}
                  countryName={country.name}
                  flagEmoji={country.flagEmoji}
                  flagUrl={country.flag}
                  iso2Code={country.iso2Code}
                />
              </div>
            </div>

            <div className="flex flex-col text-start min-w-0 flex-1 pl-9 sm:pl-10 md:pl-16">
              <h1
                tabIndex={-1}
                className="text-[15px] sm:text-[16.5px] md:text-xl font-extrabold text-white leading-snug truncate drop-shadow-2xs outline-none focus:outline-none font-['Cairo',sans-serif]"
              >
                {country.name}
              </h1>
              {(officialDisplayName || country.nameEn) && (
                <p className="text-[9.5px] sm:text-[10.5px] md:text-xs font-semibold text-[#DDEFF2] font-['Cairo',sans-serif] mt-0.5 tracking-wide truncate">
                  {officialDisplayName || country.nameEn}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. IDENTITY ANCHOR BAR + 2x3 QUICK INFO STRIP (EXACT SCHOLARSHIP STYLE)   */}
      {/* ========================================================================= */}
      <div className={COUNTRY_CONTENT_WRAPPER_CLASS} dir={publicDir}>
        <div className="space-y-2 md:space-y-2.5" dir={publicDir}>
          {/* Official Country Identity Anchor Card (Matching Scholarship Donor Authority Card) */}
          {(officialDisplayName || locationDisplay || countryCodeBadge) && (
            <div
              className={`relative w-full py-2.5 md:py-3.5 pl-3 pr-2.5 sm:px-4 md:px-5 ${COUNTRY_TOP_CARD_SURFACE_CLASS} flex items-center gap-2.5 md:gap-3.5 overflow-hidden`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-[#142B5F] dark:bg-[#DFC276]"
              />

              <div className="w-7.5 h-7.5 md:w-9.5 md:h-9.5 rounded-lg md:rounded-xl bg-[#142B5F] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.18)]">
                <Landmark className="w-3.75 h-3.75 md:w-4.5 md:h-4.5 text-[#DFC276]" />
              </div>

              <div className="w-px h-6 md:h-8 bg-[#142B5F]/12 dark:bg-white/12 shrink-0" />

              <div className="space-y-0.5 min-w-0 flex-1 text-start">
                <div className="text-[11px] sm:text-xs md:text-[14px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug truncate font-['Cairo',sans-serif]">
                  {officialDisplayName || country.name}
                </div>
                {(locationDisplay || identity?.officialLanguageAr) && (
                  <p className="text-[9.5px] sm:text-[10px] md:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate">
                    {[locationDisplay, identity?.officialLanguageAr].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>

              {countryCodeBadge && (
                <span
                  dir="ltr"
                  className="px-2.5 py-0.5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#142B5F] border border-[#0E7C86]/15 dark:border-[#DFC276]/30 text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#DFC276] tabular-nums shrink-0"
                >
                  {countryCodeBadge}
                </span>
              )}
            </div>
          )}

          {/* 2x3 Quick Info Grid (Exact Scholarship Icon Boxes: Mist+Petrol Light / Navy+Gold Dark) */}
          {quickFacts.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5" dir={publicDir}>
              {quickFacts.map((fact, idx) => {
                const isOddLast = quickFacts.length % 2 === 1 && idx === quickFacts.length - 1;
                return (
                  <CountryQuickFactTile
                    key={fact.key}
                    icon={fact.icon}
                    label={fact.label}
                    value={fact.value}
                    highlight={fact.highlight}
                    onClick={fact.onClick}
                    className={isOddLast ? 'col-span-2 lg:col-span-1' : ''}
                  />
                );
              })}
            </div>
          )}

          {/* Compact Quick Section Jump Bar for Instant Mobile Navigation */}
          {quickJumpItems.length >= 3 && (
            <nav
              aria-label={isAr ? 'التنقل السريع داخل دليل الدولة' : 'Quick country guide sections'}
              className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-1 pb-0.5"
              dir={publicDir}
            >
              {quickJumpItems.map((item) => {
                const JumpIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToCountrySection(item.id)}
                    className="!min-h-[30px] h-[30px] shrink-0 inline-flex items-center gap-1.5 px-2.5 rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/26 hover:border-[#0E7C86] dark:hover:border-[#DFC276]/55 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#E2ECF4] shadow-[0_1px_4px_rgba(20,43,95,0.04)] active:scale-95 transition-all cursor-pointer whitespace-nowrap font-['Cairo',sans-serif]"
                  >
                    <JumpIcon className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Hydration Skeleton when opened from slim summary list */}
        {isHydratingBody && (
          <div className="space-y-3.5 animate-pulse" aria-busy="true">
            <div className={COUNTRY_SECTION_CARD_CLASS}>
              <div className="flex items-center justify-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-[#142B5F]/15 dark:bg-white/10" />
                <div className="h-4 w-32 rounded-md bg-[#142B5F]/15 dark:bg-white/10" />
              </div>
              <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-4 space-y-2.5">
                <div className="h-3 w-full rounded bg-[#142B5F]/10 dark:bg-white/10" />
                <div className="h-3 w-11/12 rounded bg-[#142B5F]/10 dark:bg-white/10" />
                <div className="h-3 w-4/5 rounded bg-[#142B5F]/10 dark:bg-white/10" />
              </div>
            </div>
          </div>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 3. نبذة عن الدولة (EXACT SCHOLARSHIP OVERVIEW CARD)                     */}
        {/* ----------------------------------------------------------------------- */}
        {overviewParagraphs.length > 0 && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-about">
            <CountrySectionHeader
              id="country-about"
              icon={FileText}
              title={isAr ? `نبذة عن ${country.name}` : `About ${country.name}`}
            />
            <CountryProseBox paragraphs={overviewParagraphs} />
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 4. الدرجات الدراسية ونظام التعليم                                      */}
        {/* ----------------------------------------------------------------------- */}
        {(guide?.degreeTracks || country.studySystemSummary) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-degrees">
            <CountrySectionHeader
              id="country-degrees"
              icon={GraduationCap}
              title={isAr ? 'الدرجات الدراسية ونظام التعليم' : 'Degree Tracks & Education System'}
            />

            <div className="space-y-3.5 text-start">
              {(guide?.degreeTracks?.introAr || country.studySystemSummary) && (
                <CountryProseBox
                  text={guide?.degreeTracks?.introAr || country.studySystemSummary}
                />
              )}

              {degreeRows.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch">
                  {degreeRows.map((row, idx) => {
                    const TrackIcon = resolveDegreeIcon(row.track);
                    return (
                      <div
                        key={idx}
                        className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 flex flex-col"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[2.5px] rounded-l-full bg-[#142B5F] dark:bg-[#DFC276]"
                        />

                        {/* Compact Navy/Gold Track Header */}
                        <div className="px-3.5 pt-2.5 pb-2 border-b border-[#142B5F]/8 dark:border-[#7EAEE5]/18 flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                            <TrackIcon className="w-3.25 h-3.25 stroke-[2]" />
                          </span>
                          <h3 className="text-[11.5px] sm:text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                            {row.track}
                          </h3>
                        </div>

                        {/* Compact Structured Metadata Grid */}
                        <div className="p-2.5 sm:p-3 space-y-2 flex-1">
                          <div className="grid grid-cols-2 gap-1.5">
                            {row.duration && (
                              <div className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 px-2.5 py-1.5">
                                <div className="flex items-center gap-1 text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                                  <Clock className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                                  <span>{isAr ? 'المدة' : 'Duration'}</span>
                                </div>
                                <p className="mt-0.5 text-[10.5px] sm:text-[11px] font-semibold text-[#203442] dark:text-[#E2ECF4] leading-snug">
                                  {row.duration}
                                </p>
                              </div>
                            )}
                            {row.language && (
                              <div className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 px-2.5 py-1.5">
                                <div className="flex items-center gap-1 text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                                  <Languages className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                                  <span>{isAr ? 'لغة الدراسة' : 'Language'}</span>
                                </div>
                                <p className="mt-0.5 text-[10.5px] sm:text-[11px] font-semibold text-[#203442] dark:text-[#E2ECF4] leading-snug">
                                  {row.language}
                                </p>
                              </div>
                            )}
                          </div>

                          {row.tuition && (
                            <div className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 px-2.5 py-1.5 flex items-start gap-2">
                              <Banknote className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <span className="text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] ml-1.5">
                                  {isAr ? 'الرسوم:' : 'Tuition:'}
                                </span>
                                <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] tabular-nums leading-snug">
                                  {row.tuition}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {(notableFieldsParsed.fields.length > 0 || notableFieldsParsed.note) && (
                <div className="space-y-2.5 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                  <CountrySubHeading
                    title={isAr ? 'أبرز المجالات الدراسية' : 'Notable Academic Fields'}
                  />

                  {notableFieldsParsed.fields.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {notableFieldsParsed.fields.map((field, idx) => {
                        const searchQuery = resolveNotableFieldSearchQuery(field);
                        const canNavigate = Boolean(onBrowseMajorField || onOpenMajor);
                        return (
                          <button
                            key={`${field}-${idx}`}
                            type="button"
                            disabled={!canNavigate}
                            onClick={() => {
                              if (onBrowseMajorField) {
                                onBrowseMajorField(searchQuery);
                              } else {
                                onOpenMajor?.(searchQuery);
                              }
                            }}
                            title={
                              isAr
                                ? `استكشاف تخصصات ${field}`
                                : `Explore ${field} majors`
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 md:px-3.5 md:py-2 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#142B5F] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11px] font-bold rounded-xl transition-all group font-['Cairo',sans-serif] disabled:cursor-default ${
                              canNavigate
                                ? 'hover:bg-[#DDEFF2]/45 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/45 active:scale-95 cursor-pointer'
                                : ''
                            }`}
                          >
                            <span>{field}</span>
                            {canNavigate && (
                              <ArrowUpLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200 -mr-0.5 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {notableFieldsParsed.note && (
                    <div className="relative overflow-hidden flex items-start gap-2 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 py-2.5 pl-3 pr-3.5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2 right-0 bottom-2 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]"
                      />
                      <Info className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0 mt-0.5 stroke-[2.1]" />
                      <p className="text-[11px] sm:text-[11.5px] md:text-xs font-semibold text-[#203442] dark:text-[#DCE7F0] leading-[1.85] text-start font-['Cairo',sans-serif]">
                        {notableFieldsParsed.note}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {guide?.degreeTracks?.extraNotesAr && (
                <p className="text-[10.5px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-[1.8] text-start">
                  {guide.degreeTracks.extraNotesAr}
                </p>
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 5. الدراسة والقبول (SCHOLARSHIP-STYLE REQUIRED DOCUMENTS + EXAMS)        */}
        {/* ----------------------------------------------------------------------- */}
        {(guide?.admissionDetails ||
          admissionDocs.length > 0 ||
          (country.requiredExams?.length ?? 0) > 0) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-admission">
            <CountrySectionHeader
              id="country-admission"
              icon={FileCheck2}
              title={isAr ? 'الدراسة والقبول' : 'Study & Admission Requirements'}
            />

            <div className="space-y-3.5 text-start">
              {guide?.admissionDetails?.introAr && (
                <CountryProseBox text={guide.admissionDetails.introAr} />
              )}

              {admissionDocs.length > 0 && (
                <div className="space-y-2.5">
                  <CountrySubHeading
                    title={isAr ? 'المستندات ومتطلبات التقديم' : 'Documents & Application Requirements'}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-2.5 items-stretch">
                    {admissionDocs.map((item, idx) => {
                      const DocIcon = resolveDocumentIcon(item);
                      const parsed = parseCountryDocumentItem(item);
                      return (
                        <div
                          key={idx}
                          className={`${COUNTRY_INNER_BOX_CLASS} hover:border-[#0E7C86]/35 dark:hover:border-[#DFC276]/35 px-3 py-2.5 md:px-3.5 md:py-3 flex items-start gap-2.5 min-w-0 h-full transition-colors`}
                        >
                          <span className={`${COUNTRY_SUBTLE_ICON_CHIP_CLASS} mt-0.5`}>
                            <DocIcon className="w-3.5 h-3.5 stroke-[1.9]" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            {parsed.title ? (
                              <>
                                <div className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                                  {parsed.title}
                                </div>
                                <p className="text-[10.5px] sm:text-[11px] font-medium text-[#334B57] dark:text-[#CBD8E6] leading-[1.75] text-start">
                                  {parsed.detail}
                                </p>
                              </>
                            ) : (
                              <p className="text-[10.5px] sm:text-[11px] font-medium text-[#203442] dark:text-[#E2ECF4] leading-[1.75] text-start pt-0.5">
                                {parsed.detail}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {country.requiredExams && country.requiredExams.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                  <CountrySubHeading
                    title={isAr ? 'الاختبارات الدولية المرتبطة' : 'Linked International Tests'}
                  />

                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {country.requiredExams.map((exam) => (
                      <button
                        key={exam.id}
                        type="button"
                        onClick={onOpenExam ? () => onOpenExam(exam.id) : undefined}
                        disabled={!onOpenExam}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#142B5F] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11px] font-bold rounded-xl transition-all group disabled:cursor-default ${
                          onOpenExam
                            ? 'hover:bg-[#DDEFF2]/45 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/45 active:scale-95 cursor-pointer'
                            : ''
                        }`}
                      >
                        <Languages className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                        <span>{exam.name}</span>
                        {onOpenExam && (
                          <ArrowUpLeft className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#DFC276] group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {guide?.admissionDetails?.deadlinesNoteAr && (
                <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                  <CountrySubHeading title={isAr ? 'مواعيد القبول والتقديم' : 'Admission Deadlines'} />
                  <CountryProseBox
                    text={guide.admissionDetails.deadlinesNoteAr.replace(/^مواعيد القبول:\s*/, '')}
                  />
                </div>
              )}

              {guide?.admissionDetails?.extraNotesAr && (
                <CountryProseBox text={guide.admissionDetails.extraNotesAr} />
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 6. الرسوم الدراسية حسب المجالات (OXFORD TUITION TABLE STYLE)           */}
        {/* ----------------------------------------------------------------------- */}
        {guide?.tuitionByField && (tuitionRows.length > 0 || guide.tuitionByField.introAr) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-tuition">
            <CountrySectionHeader
              id="country-tuition"
              icon={Banknote}
              title={isAr ? 'الرسوم الدراسية حسب المجالات' : 'Tuition Fees by Field'}
            />

            <div className="space-y-3 text-start">
              {guide.tuitionByField.introAr && (
                <CountryProseBox text={guide.tuitionByField.introAr} />
              )}

              {tuitionRows.length > 0 && (
                <div className={MAJOR_TABLE_WRAPPER_CLASS}>
                  <div className={`grid grid-cols-12 items-center ${MAJOR_TABLE_HEADER_ROW_CLASS}`}>
                    <div className="col-span-6 sm:col-span-7 py-2 px-3 text-[10px] sm:text-[11px] font-bold text-white text-start border-l border-white/15">
                      {isAr ? 'المجال الدراسي' : 'Academic Field'}
                    </div>
                    <div className="col-span-6 sm:col-span-5 py-2 px-3 text-[10px] sm:text-[11px] font-bold text-white text-center">
                      {guide.tuitionByField.currencyHeaderAr ||
                        (isAr ? 'التكلفة السنوية التقريبية' : 'Annual Tuition')}
                    </div>
                  </div>

                  <div className="divide-y divide-[#142B5F]/8 dark:divide-white/8">
                    {tuitionRows.map((row, idx) => (
                      <div
                        key={idx}
                        className={`grid grid-cols-12 items-center ${MAJOR_TABLE_BODY_ROW_CLASS}`}
                      >
                        <div className="col-span-6 sm:col-span-7 py-2 px-3 border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-start gap-2 min-w-0">
                          <span className="mt-1.5 shrink-0">
                            <CountryAccentDot />
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="block text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                              {row.field}
                            </span>
                            {row.note && (
                              <span className="block text-[9.5px] sm:text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] mt-0.5">
                                {row.note}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="col-span-6 sm:col-span-5 py-2 px-3 flex items-center justify-center text-center">
                          <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] tabular-nums leading-snug">
                            {row.cost}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 7. تكاليف المعيشة والميزانية                                           */}
        {/* ----------------------------------------------------------------------- */}
        {(country.monthlyLivingCostLabel || country.livingCost || livingRows.length > 0 || guide?.livingBudget) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-costs">
            <CountrySectionHeader
              id="country-costs"
              icon={WalletCards}
              title={isAr ? 'تكاليف المعيشة والميزانية' : 'Living Costs & Budget'}
            />

            <div className="space-y-3 text-start">
              {(country.monthlyLivingCostLabel || country.livingCost) && (
                <div className="grid grid-cols-2 gap-2 md:gap-2.5">
                  {country.monthlyLivingCostLabel && (
                    <CountryCompactFact
                      icon={Coins}
                      label={isAr ? 'النطاق الشهري التقديري' : 'Monthly Estimate'}
                      value={country.monthlyLivingCostLabel}
                    />
                  )}
                  {country.livingCost && (
                    <CountryCompactFact
                      icon={WalletCards}
                      label={isAr ? 'مستوى المعيشة' : 'Cost Level'}
                      value={country.livingCost}
                    />
                  )}
                </div>
              )}

              {guide?.livingBudget?.introAr && <CountryProseBox text={guide.livingBudget.introAr} />}

              {livingRows.length > 0 && (
                <div className={MAJOR_TABLE_WRAPPER_CLASS}>
                  <div className={`grid grid-cols-12 items-center ${MAJOR_TABLE_HEADER_ROW_CLASS}`}>
                    <div className="col-span-6 sm:col-span-7 py-2 px-3 text-[10px] sm:text-[11px] font-bold text-white text-start border-l border-white/15">
                      {isAr ? 'بند المصروف' : 'Expense Item'}
                    </div>
                    <div className="col-span-6 sm:col-span-5 py-2 px-3 text-[10px] sm:text-[11px] font-bold text-white text-center">
                      {isAr ? 'التكلفة الشهرية التقديرية' : 'Estimated Monthly Cost'}
                    </div>
                  </div>

                  <div className="divide-y divide-[#142B5F]/8 dark:divide-white/8">
                    {livingRows.map((row, idx) => {
                      const isTotal = /ميزانية شهرية|المجموع|الإجمالي|total|budget/i.test(row.item);
                      return (
                        <div
                          key={idx}
                          className={`grid grid-cols-12 items-center ${
                            isTotal
                              ? 'bg-[#EEF3F7] dark:bg-[#152E56]'
                              : MAJOR_TABLE_BODY_ROW_CLASS
                          }`}
                        >
                          <div className="col-span-6 sm:col-span-7 py-2 px-3 border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center gap-2 min-w-0">
                            <CountryAccentDot />
                            <span
                              className={`text-[10.5px] sm:text-[11px] md:text-xs leading-snug ${
                                isTotal ? 'font-extrabold' : 'font-bold'
                              } text-[#142B5F] dark:text-[#F1F5F9]`}
                            >
                              {row.item}
                            </span>
                          </div>
                          <div className="col-span-6 sm:col-span-5 py-2 px-3 flex items-center justify-center text-center">
                            <span
                              className={`text-[10.5px] sm:text-[11px] md:text-xs tabular-nums leading-snug ${
                                isTotal ? 'font-extrabold' : 'font-bold'
                              } text-[#142B5F] dark:text-[#F1F5F9]`}
                            >
                              {row.monthlyCost}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 8. أبرز المنح الدراسية (UNIFIED NAVY-LIGHT / GOLD-DARK CARDS)           */}
        {/* ----------------------------------------------------------------------- */}
        {(linkedScholarships.length > 0 || (country.scholarshipsCount ?? 0) > 0) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-scholarships">
            <CountrySectionHeader
              id="country-scholarships"
              icon={Award}
              title={isAr ? `أبرز المنح الدراسية في ${country.name}` : `Scholarships in ${country.name}`}
            />

            <div className="space-y-3">
              {linkedScholarships.length > 0 && (
                <div className="flex items-stretch gap-2.5 overflow-x-auto mn-similar-scroll pb-2 pt-0.5 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3 md:overflow-visible md:pb-0">
                  {linkedScholarships.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => onOpenScholarship?.(item.id)}
                      className={`relative overflow-hidden w-[264px] sm:w-[288px] md:w-full h-full shrink-0 rounded-r-[4px] rounded-l-2xl bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276]/85 hover:border-[#142B5F]/28 dark:hover:border-[#DFC276]/50 p-3 flex flex-col justify-between gap-2.5 snap-center mn-panel group transition-all ${
                        onOpenScholarship ? 'cursor-pointer active:scale-[0.99]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-7.5 h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 mt-0.5 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                          <GraduationCap className="w-4 h-4" strokeWidth={1.9} />
                        </span>
                        <div className="flex flex-col items-start text-start min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1.5 w-full">
                            <h3 className="text-[10.5px] sm:text-[11px] md:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2">
                              {item.name}
                            </h3>
                            <ArrowUpLeft className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#DFC276] stroke-[2.4] shrink-0 mt-0.5 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                          </div>
                          {item.nameEn && item.nameEn !== item.name && (
                            <span
                              dir="ltr"
                              className="text-[9px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-tight mt-0.5 block text-start truncate max-w-full"
                            >
                              {item.nameEn}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <MapPin className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            <span className="text-[9.5px] font-bold text-[#142B5F] dark:text-[#DCE7F0] truncate">
                              {country.name}
                            </span>
                          </div>

                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <Coins className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            <span
                              className={`text-[9.5px] font-bold truncate ${
                                item.fundingType
                                  ? 'text-[#0E7C86] dark:text-[#34BFC9]'
                                  : 'text-[#142B5F] dark:text-[#DCE7F0]'
                              }`}
                            >
                              {item.fundingType ||
                                item.degreeLevels?.[0] ||
                                (isAr ? 'منحة دراسية' : 'Scholarship')}
                            </span>
                          </div>
                        </div>

                        {(item.university || (item.degreeLevels && item.degreeLevels.length > 0)) && (
                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <Landmark className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            <span className="text-[9.5px] leading-snug text-[#5C707C] dark:text-[#9BB4C7] font-medium truncate min-w-0 flex-1">
                              {item.university || item.degreeLevels?.slice(0, 3).join('، ')}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-auto pt-0.5">
                        <span className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 group-hover:bg-[#142B5F] group-hover:border-[#142B5F] text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-white text-[10px] font-bold transition-all">
                          <span>{isAr ? 'عرض تفاصيل المنحة' : 'View Scholarship'}</span>
                          <ArrowUpLeft className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] group-hover:text-[#DFC276] shrink-0 transition-colors" />
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {onBrowseScholarships && (
                <CountryActionButton
                  onClick={() => onBrowseScholarships(country.id)}
                  label={
                    isAr
                      ? `عرض جميع منح ${country.name}${country.scholarshipsCount ? ` (${country.scholarshipsCount})` : ''}`
                      : `Browse all scholarships in ${country.name}`
                  }
                />
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 9. أبرز الجامعات (UNIFIED NAVY-LIGHT / GOLD-DARK CARDS)                 */}
        {/* ----------------------------------------------------------------------- */}
        {(linkedUniversities.length > 0 || (country.universitiesCount ?? 0) > 0) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-universities">
            <CountrySectionHeader
              id="country-universities"
              icon={Building2}
              title={isAr ? `أبرز الجامعات في ${country.name}` : `Universities in ${country.name}`}
            />

            <div className="space-y-3">
              {linkedUniversities.length > 0 && (
                <div className="flex items-stretch gap-2.5 overflow-x-auto mn-similar-scroll pb-2 pt-0.5 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3 md:overflow-visible md:pb-0">
                  {linkedUniversities.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => onOpenUniversity?.(item.id)}
                      className={`relative overflow-hidden w-[264px] sm:w-[288px] md:w-full h-full shrink-0 rounded-r-[4px] rounded-l-2xl bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276]/85 hover:border-[#142B5F]/28 dark:hover:border-[#DFC276]/50 p-3 flex flex-col justify-between gap-2.5 snap-center mn-panel group transition-all ${
                        onOpenUniversity ? 'cursor-pointer active:scale-[0.99]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-7.5 h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 mt-0.5 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                          <Landmark className="w-4 h-4" strokeWidth={1.9} />
                        </span>
                        <div className="flex flex-col items-start text-start min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1.5 w-full">
                            <h3 className="text-[10.5px] sm:text-[11px] md:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2">
                              {item.name}
                            </h3>
                            <ArrowUpLeft className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#DFC276] stroke-[2.4] shrink-0 mt-0.5 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                          </div>
                          {item.nameEn && item.nameEn !== item.name && (
                            <span
                              dir="ltr"
                              className="text-[9px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-tight mt-0.5 block text-start truncate max-w-full"
                            >
                              {item.nameEn}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <MapPin className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            <span className="text-[9.5px] font-bold text-[#142B5F] dark:text-[#DCE7F0] truncate">
                              {item.city || country.name}
                            </span>
                          </div>

                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <Building2 className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            <span className="text-[9.5px] font-bold text-[#142B5F] dark:text-[#DCE7F0] truncate">
                              {localizeInstitutionType(item.institutionType || item.meta, isAr)}
                            </span>
                          </div>
                        </div>

                        {item.globalRank != null && (
                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <Award className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            <span className="text-[9.5px] leading-snug text-[#142B5F] dark:text-[#DCE7F0] font-bold truncate min-w-0 flex-1 tabular-nums">
                              {isAr
                                ? `التصنيف العالمي: #${item.globalRank}`
                                : `Global Rank: #${item.globalRank}`}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-auto pt-0.5">
                        <span className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 group-hover:bg-[#142B5F] group-hover:border-[#142B5F] text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-white text-[10px] font-bold transition-all">
                          <span>{isAr ? 'عرض تفاصيل الجامعة' : 'View University'}</span>
                          <ArrowUpLeft className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] group-hover:text-[#DFC276] shrink-0 transition-colors" />
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {onBrowseUniversities && (
                <CountryActionButton
                  onClick={() => onBrowseUniversities(country.name)}
                  label={
                    isAr
                      ? `عرض جميع جامعات ${country.name}${country.universitiesCount ? ` (${country.universitiesCount})` : ''}`
                      : `Browse all universities in ${country.name}`
                  }
                />
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 10. تخصصات مرتبطة (EXACT SCHOLARSHIP AVAILABLE MAJORS PILL STYLE)       */}
        {/* ----------------------------------------------------------------------- */}
        {linkedMajors.length > 0 && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-majors">
            <CountrySectionHeader
              id="country-majors"
              icon={BookOpen}
              title={isAr ? `تخصصات مرتبطة في ${country.name}` : `Linked Majors in ${country.name}`}
            />
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {linkedMajors.map((major) => (
                <button
                  key={major.id}
                  type="button"
                  onClick={() => onOpenMajor?.(major.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 md:px-3.5 md:py-2 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:bg-[#DDEFF2]/45 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/45 text-[#142B5F] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11px] font-bold rounded-xl transition-all group active:scale-95 cursor-pointer font-['Cairo',sans-serif]"
                >
                  <span>{major.name}</span>
                  <ArrowUpLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200 -mr-0.5 shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 11. التأشيرة والإقامة                                                   */}
        {/* ----------------------------------------------------------------------- */}
        {(visaSummaryText || visibleVisaHighlights.length > 0 || guide?.visaDetails) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-visa">
            <CountrySectionHeader
              id="country-visa"
              icon={ShieldCheck}
              title={isAr ? 'التأشيرة والإقامة' : 'Student Visa & Residence'}
            />

            <div className="space-y-3 text-start">
              {visaSummaryText && <CountryProseBox text={visaSummaryText} />}

              {visibleVisaHighlights.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-stretch">
                  {visibleVisaHighlights.map((item, idx) => (
                    <div
                      key={idx}
                      className={`${COUNTRY_INNER_BOX_CLASS} px-3.5 py-2.5 flex items-start gap-2.5 min-w-0 h-full`}
                    >
                      <span className="w-4 h-4 rounded-full bg-[#0E7C86] dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/45 text-white dark:text-[#DFC276] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                      <span className="text-[10.5px] sm:text-[11px] font-medium text-[#203442] dark:text-[#E2ECF4] leading-[1.75] text-start flex-1">
                        {item}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {guide?.visaDetails?.extraNotesAr && (
                <CountryProseBox text={guide.visaDetails.extraNotesAr} />
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 12. خمس مدن طلابية بارزة                                                */}
        {/* ----------------------------------------------------------------------- */}
        {(studentCities.length > 0 || country.popularCities.length > 0) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-cities">
            <CountrySectionHeader
              id="country-cities"
              icon={MapPin}
              title={isAr ? 'أبرز المدن الطلابية' : 'Notable Student Cities'}
            />

            {studentCities.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-start items-stretch">
                {studentCities.map((city, idx) => (
                  <div
                    key={idx}
                    className={`${COUNTRY_INNER_BOX_CLASS} px-3.5 py-3 space-y-1.5 h-full`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={COUNTRY_SUBTLE_ICON_CHIP_CLASS}>
                          <MapPin className="w-3.5 h-3.5 stroke-[2]" />
                        </span>
                        <h3 className="text-[11.5px] sm:text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                          {city.nameAr}
                        </h3>
                      </div>
                      {city.regionAr && (
                        <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                          {city.regionAr}
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] sm:text-[11px] font-medium text-[#334B57] dark:text-[#CBD8E6] leading-[1.8] text-start">
                      {city.summaryAr}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {country.popularCities.map((city) => (
                  <div
                    key={city}
                    className={`${COUNTRY_INNER_BOX_CLASS} px-3 py-1.5 inline-flex items-center gap-1.5`}
                  >
                    <MapPin className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {city}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 13. الحياة الطلابية والعمل أثناء الدراسة                               */}
        {/* ----------------------------------------------------------------------- */}
        {(guide?.studentLifeAndWork || (country.studentLifeHighlights?.length ?? 0) > 0) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-life">
            <CountrySectionHeader
              id="country-life"
              icon={Users}
              title={isAr ? 'الحياة الطلابية والعمل أثناء الدراسة' : 'Student Life & Work Rules'}
            />

            <div className="space-y-3.5 text-start">
              {guide?.studentLifeAndWork?.lifeSummaryAr ? (
                <div className="space-y-2">
                  {guide?.studentLifeAndWork?.workRulesAr && (
                    <CountrySubHeading
                      title={
                        isAr ? 'السكن والخدمات والتأمين الصحي' : 'Housing, Campus Support & Health'
                      }
                    />
                  )}
                  <CountryProseBox text={guide.studentLifeAndWork.lifeSummaryAr} />
                </div>
              ) : (
                country.studentLifeHighlights &&
                country.studentLifeHighlights.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {country.studentLifeHighlights.map((item, idx) => (
                      <div
                        key={idx}
                        className={`${COUNTRY_INNER_BOX_CLASS} px-3.5 py-2.5 flex items-start gap-2.5 min-w-0`}
                      >
                        <span className="w-4 h-4 rounded-full bg-[#0E7C86] dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/45 text-white dark:text-[#DFC276] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        <span className="text-[11px] sm:text-[11.5px] font-semibold text-[#203442] dark:text-[#E2ECF4] leading-[1.8] text-start font-['Cairo',sans-serif]">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              )}

              {guide?.studentLifeAndWork?.workRulesAr && (
                <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                  <CountrySubHeading
                    title={isAr ? 'العمل والتدريب أثناء الدراسة' : 'Work & Internships During Study'}
                  />
                  <CountryProseBox
                    text={guide.studentLifeAndWork.workRulesAr.replace(
                      /^(?:العمل والتدريب|العمل أثناء الدراسة):\s*/,
                      '',
                    )}
                  />
                </div>
              )}

              {guide?.studentLifeAndWork?.extraNotesAr && (
                <CountryProseBox text={guide.studentLifeAndWork.extraNotesAr} />
              )}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 14. الاعتراف بالشهادات وما بعد التخرج                                  */}
        {/* ----------------------------------------------------------------------- */}
        {guide?.recognitionAndPostGrad &&
          (guide.recognitionAndPostGrad.recognitionAr ||
            guide.recognitionAndPostGrad.postGradWorkAr) && (
            <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-recognition">
              <CountrySectionHeader
                id="country-recognition"
                icon={Award}
                title={isAr ? 'الاعتراف بالشهادات وما بعد التخرج' : 'Recognition & Post-Graduation'}
              />

              <div className="space-y-3.5 text-start">
                {guide.recognitionAndPostGrad.recognitionAr && (
                  <div className="space-y-2">
                    {guide.recognitionAndPostGrad.postGradWorkAr && (
                      <CountrySubHeading
                        title={
                          isAr ? 'الاعتماد والاعتراف بالشهادات' : 'Accreditation & Degree Recognition'
                        }
                      />
                    )}
                    <CountryProseBox
                      paragraphs={guide.recognitionAndPostGrad.recognitionAr
                        .split(/\n{2,}/)
                        .map((p) => p.trim())
                        .filter(Boolean)}
                    />
                  </div>
                )}

                {guide.recognitionAndPostGrad.postGradWorkAr && (
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    <CountrySubHeading
                      title={isAr ? 'العمل والإقامة بعد التخرج' : 'Post-Graduation Work & Residency'}
                    />
                    <CountryProseBox
                      text={guide.recognitionAndPostGrad.postGradWorkAr.replace(
                        /^العمل بعد التخرج:\s*/,
                        '',
                      )}
                    />
                  </div>
                )}
              </div>
            </section>
          )}

        {/* ----------------------------------------------------------------------- */}
        {/* 15. خطوات ومواعيد التقديم (NAVY + GOLD NUMBERED STEP BADGES)           */}
        {/* ----------------------------------------------------------------------- */}
        {roadmapSteps.length > 0 && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-roadmap">
            <CountrySectionHeader
              id="country-roadmap"
              icon={ListChecks}
              title={isAr ? 'خطوات ومواعيد التقديم' : 'Application Steps & Timeline'}
            />

            <div className="space-y-3 text-start">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-2.5 items-stretch">
                {roadmapSteps.map((step, idx) => {
                  const cleanDetail = cleanRoadmapStepDetail(
                    step.detailAr,
                    guide?.applicationRoadmap?.timelineNoteAr,
                  );
                  return (
                    <div
                      key={idx}
                      className={`${COUNTRY_INNER_BOX_CLASS} px-3 py-2.5 md:p-3.5 flex items-start gap-2.5 h-full`}
                    >
                      <span
                        dir="ltr"
                        className="w-6 h-6 rounded-lg bg-[#142B5F] dark:border dark:border-[#DFC276]/35 text-[#DFC276] text-[10.5px] font-extrabold tabular-nums flex items-center justify-center shrink-0 mt-0.5 shadow-[0_2px_6px_rgba(20,43,95,0.16)]"
                      >
                        {step.stepNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug font-['Cairo',sans-serif]">
                          {step.titleAr}
                        </div>
                        {cleanDetail && (
                          <p className="mt-0.5 text-[10.5px] sm:text-[11px] font-semibold text-[#334B57] dark:text-[#CBD8E6] leading-[1.75] text-start font-['Cairo',sans-serif]">
                            {cleanDetail}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 16. ملاحظات مهمة (EXCLUSIVE UNIFIED GOLD IMPORTANT NOTES SECTION)       */}
        {/* ----------------------------------------------------------------------- */}
        {countryImportantNotes.length > 0 && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-important-notes">
            <CountrySectionHeader
              id="country-important-notes"
              icon={Info}
              title={isAr ? 'ملاحظات مهمة' : 'Important Notes'}
            />

            <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3 items-stretch text-start">
              {countryImportantNotes.map((note, idx) => (
                <div
                  key={note.label}
                  className={
                    countryImportantNotes.length % 2 === 1 && idx === countryImportantNotes.length - 1
                      ? 'md:col-span-2'
                      : ''
                  }
                >
                  <MajorImportantNoteBox label={note.label} text={note.text} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------------- */}
        {/* 16. الأسئلة الشائعة والمصادر الرسمية                                   */}
        {/* ----------------------------------------------------------------------- */}
        {(faqItems.length > 0 || flatOfficialSources.length > 0) && (
          <section className={COUNTRY_SECTION_CARD_CLASS} aria-labelledby="country-faq-sources">
            <CountrySectionHeader
              id="country-faq-sources"
              icon={HelpCircle}
              title={isAr ? 'الأسئلة الشائعة والمصادر الرسمية' : 'FAQ & Official Sources'}
            />

            <div className="space-y-3.5 text-start">
              {faqItems.length > 0 && (
                <div className="space-y-2">
                  {faqItems.map((item, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={idx} className={`${COUNTRY_INNER_BOX_CLASS} overflow-hidden`}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-start cursor-pointer"
                        >
                          <span className="flex items-start gap-2 min-w-0">
                            <span className="mt-1.5 shrink-0">
                              <CountryAccentDot />
                            </span>
                            <span className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                              {item.questionAr}
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#0E7C86] dark:text-[#DFC276] shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-3.5 pb-3 pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/20">
                            <p className="text-[10.5px] sm:text-[11px] font-medium text-[#334B57] dark:text-[#CBD8E6] leading-[1.85] text-start">
                              {item.answerAr}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {flatOfficialSources.length > 0 && (
                <div
                  className={`space-y-2 ${
                    faqItems.length > 0 ? 'pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22' : ''
                  }`}
                >
                  <CountrySubHeading title={isAr ? 'المصادر الرسمية' : 'Official Sources'} />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {flatOfficialSources.map((src, idx) => (
                      <a
                        key={`${src.url}-${idx}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`group relative overflow-hidden flex items-center justify-between gap-2.5 px-3 py-2.5 min-w-0 ${COUNTRY_INNER_BOX_CLASS} ${COUNTRY_INNER_INTERACTIVE_CLASS}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-7 h-7 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                            <Globe2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                          </span>
                          <div className="flex flex-col items-start min-w-0 flex-1 text-start">
                            <span className="text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate max-w-full">
                              {src.category}
                            </span>
                            <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug truncate mt-0.5 max-w-full">
                              {src.label}
                            </span>
                          </div>
                        </div>

                        <span className="w-6 h-6 rounded-full bg-[#DDEFF2]/80 dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/35 text-[#0E7C86] dark:text-[#DFC276] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                          <ExternalLink className="h-3.25 w-3.25 stroke-[2.2]" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {(guide?.lastReviewedNoteAr ||
                identity?.lastReviewedLabelAr ||
                country.lastReviewedAt) && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 ${COUNTRY_INNER_BOX_CLASS} px-3 py-2.5 text-[10px] font-bold`}
                >
                  <span className="flex items-center gap-2 text-[#142B5F] dark:text-[#F1F5F9]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                    <span>
                      {guide?.lastReviewedNoteAr ||
                        `${isAr ? 'آخر مراجعة للمعلومات:' : 'Last source review:'} ${
                          identity?.lastReviewedLabelAr || country.lastReviewedAt?.slice(0, 10)
                        }`}
                    </span>
                  </span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Related Articles Strip */}
        <RelatedArticlesStrip articles={country.relatedArticles} onOpenArticle={onOpenArticle} />

        {/* Official Bottom Share & Save Actions (Exact Match to Scholarships & Oxford) */}
        <div className="px-0.5 pt-1 pb-2 flex justify-center gap-2.5 w-full font-['Cairo',sans-serif]">
          <button
            type="button"
            onClick={handleShareClick}
            className="py-2.5 md:py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_2px_8px_rgba(20,43,95,0.05)] active:scale-95 cursor-pointer bg-white dark:bg-[#10264A] text-[#142B5F] dark:text-[#F1F5F9] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/45 flex-1 max-w-[175px] mn-panel text-[11px] md:text-[12.5px] font-bold"
          >
            <span>{isAr ? 'مشاركة الدولة' : 'Share'}</span>
            <Share2 className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#DFC276]" />
          </button>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={handleFavoriteClick}
              className="py-2.5 md:py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_6px_16px_rgba(20,43,95,0.2)] active:scale-95 cursor-pointer flex-1 max-w-[175px] bg-[#142B5F] hover:bg-[#133A6A] dark:border dark:border-[#DFC276]/35 text-white mn-inverse text-[11px] md:text-[12.5px] font-bold"
            >
              <span>
                {isFavorite
                  ? isAr
                    ? 'محفوظة بالمفضلة'
                    : 'Saved'
                  : isAr
                    ? 'حفظ الدولة'
                    : 'Save'}
              </span>
              <Bookmark
                className={`w-3.5 h-3.5 md:w-4 md:h-4 ${
                  isFavorite ? 'fill-[#DFC276] text-[#DFC276]' : 'text-[#DFC276]'
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Save / Share Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 inset-x-4 max-w-xs mx-auto bg-[#142B5F] border border-[#DFC276]/45 text-white px-4 py-2.5 rounded-full shadow-2xl z-50 flex items-center justify-center gap-2 text-[11px] font-bold animate-in fade-in slide-in-from-bottom-2">
          <Check className="w-3.5 h-3.5 text-[#DFC276]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   UNIFIED COUNTRY DETAIL HELPERS (MATCHING OXFORD & SCHOLARSHIP TEMPLATES)
   ============================================================================ */

function CountrySectionHeader({
  id,
  icon: Icon,
  title,
}: {
  id?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}) {
  const { dir: publicDir } = usePublicTemplateTranslation();
  const displayTitle = normalizeMajorSectionTitle(title);
  const underlineGradient =
    publicDir === 'ltr'
      ? 'bg-[linear-gradient(90deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(90deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]'
      : 'bg-[linear-gradient(270deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]';

  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
      />
      <div
        id={id}
        className="scroll-mt-28 flex items-center justify-center mb-3 md:mb-4 font-['Cairo',sans-serif]"
      >
        <div className="inline-flex items-center gap-2 md:gap-2.5 min-w-0 max-w-full">
          <span
            aria-hidden="true"
            className="relative overflow-hidden w-6.5 h-6.5 md:w-7.5 md:h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.2)]"
          >
            <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 md:w-2.25 md:h-2.25 bg-[#DFC276] rounded-bl-[4px]" />
            <Icon className="w-3.25 h-3.25 md:w-3.75 md:h-3.75 relative z-10 text-[#DFC276]" />
          </span>
          <span className="inline-flex flex-col items-start min-w-0">
            <h2 className="text-[13px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug tracking-tight text-start font-['Cairo',sans-serif]">
              {displayTitle}
            </h2>
            <span
              aria-hidden="true"
              className={`w-full min-w-[68px] h-[1.5px] mt-1 rounded-full ${underlineGradient}`}
            />
          </span>
        </div>
      </div>
    </>
  );
}

function splitReadableCountryParagraphs(rawItems: string[]): string[] {
  const result: string[] = [];
  for (const raw of rawItems) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const explicitBlocks = trimmed
      .split(/\n{2,}/)
      .map((part) => part.trim())
      .filter(Boolean);
    for (const block of explicitBlocks) {
      if (block.length <= 240) {
        result.push(block);
        continue;
      }
      const sentences = block
        .split(/(?<=\.)\s+(?=[^\s])/u)
        .map((s) => s.trim())
        .filter(Boolean);
      if (sentences.length < 3) {
        result.push(block);
        continue;
      }
      const midpoint = Math.ceil(sentences.length / 2);
      result.push(sentences.slice(0, midpoint).join(' '));
      result.push(sentences.slice(midpoint).join(' '));
    }
  }
  return result;
}

function splitParagraphLeadIn(paragraph: string): { lead?: string; body: string } {
  const colonIdx = paragraph.indexOf(':');
  if (colonIdx > 2 && colonIdx <= 44) {
    const before = paragraph.slice(0, colonIdx).trim();
    const after = paragraph.slice(colonIdx + 1).trim();
    if (before && after && !/https?/i.test(before) && !/[.!?]/.test(before)) {
      return { lead: before, body: after };
    }
  }
  return { body: paragraph };
}

function CountryProseBox({
  text,
  paragraphs,
}: {
  text?: string;
  paragraphs?: string[];
}) {
  const rawItems = paragraphs && paragraphs.length > 0 ? paragraphs : text ? [text] : [];
  const items = splitReadableCountryParagraphs(rawItems);
  if (items.length === 0) return null;

  return (
    <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 pl-3.5 pr-4 py-3 md:p-4 text-start font-['Cairo',sans-serif]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]"
      />
      <div className="space-y-2 pr-1">
        {items.map((paragraph, idx) => {
          const parsed = splitParagraphLeadIn(paragraph);
          return (
            <p
              key={idx}
              className={`text-[11px] sm:text-[11.5px] md:text-xs font-semibold text-[#203442] dark:text-[#DCE7F0] leading-[1.85] text-start font-['Cairo',sans-serif] whitespace-pre-line ${
                idx > 0 ? 'pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/18' : ''
              }`}
            >
              {parsed.lead && (
                <span className="font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                  {parsed.lead}:{' '}
                </span>
              )}
              {parsed.body}
            </p>
          );
        })}
      </div>
    </div>
  );
}

function CountrySubHeading({
  title,
  trailing,
}: {
  title: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap font-['Cairo',sans-serif]">
      <div className="inline-flex items-center gap-2 min-w-0">
        <MajorDualBarMarker />
        <h3 className="text-[11.5px] sm:text-[12px] md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug font-['Cairo',sans-serif]">
          {title}
        </h3>
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}

function CountryAccentDot() {
  return (
    <span
      aria-hidden="true"
      className="w-1.75 h-1.75 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#DFC276] shrink-0"
    />
  );
}

function CountryQuickFactTile({
  icon: Icon,
  label,
  value,
  highlight = false,
  onClick,
  className = '',
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string;
  highlight?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      <span
        className={`${COUNTRY_QUICK_ICON_CLASS} ${
          onClick
            ? 'group-hover:bg-[#142B5F] group-hover:text-white dark:group-hover:border-[#DFC276]/55'
            : ''
        }`}
      >
        <Icon className="w-4 h-4 md:w-4.5 md:h-4.5" strokeWidth={1.9} />
      </span>
      <div className="flex flex-col min-w-0 text-start flex-1">
        <span className="text-[10px] sm:text-[10.5px] md:text-xs font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
          {label}
        </span>
        <span
          className={`text-[10.5px] sm:text-[11px] md:text-xs font-bold leading-snug mt-0.5 line-clamp-2 ${
            highlight
              ? 'font-extrabold text-[#0E7C86] dark:text-[#34BFC9]'
              : 'text-[#142B5F] dark:text-[#F1F5F9]'
          }`}
        >
          {value}
        </span>
      </div>
      {onClick && (
        <span className="w-5.5 h-5.5 md:w-6 md:h-6 rounded-full bg-[#142B5F] dark:border dark:border-[#DFC276]/45 text-[#DFC276] group-hover:bg-[#0E7C86] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
          <ArrowUpLeft className="w-3 h-3 stroke-[2.4]" />
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`p-2.5 md:p-3.5 ${COUNTRY_TOP_CARD_SURFACE_CLASS} hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/45 active:scale-[0.99] transition-all flex items-center gap-2.5 md:gap-3 min-w-0 text-start group cursor-pointer ${className}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      className={`p-2.5 md:p-3.5 ${COUNTRY_TOP_CARD_SURFACE_CLASS} flex items-center gap-2.5 md:gap-3 min-w-0 ${className}`}
    >
      {inner}
    </div>
  );
}

function CountryCompactFact({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string;
}) {
  return (
    <div className={`p-2.5 md:p-3 ${COUNTRY_INNER_BOX_CLASS} flex items-center gap-2.5 min-w-0`}>
      <span className={COUNTRY_SUBTLE_ICON_CHIP_CLASS}>
        <Icon className="w-3.75 h-3.75" strokeWidth={1.9} />
      </span>
      <div className="flex flex-col min-w-0 flex-1 text-start">
        <span className="text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
          {label}
        </span>
        <span className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug mt-0.5 truncate tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
}

function CountryActionButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-full overflow-hidden rounded-xl px-3.5 py-2 sm:py-2.5 bg-[#F6F8FA] hover:bg-[#142B5F] dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] border border-[#142B5F]/14 hover:border-[#142B5F] dark:border-[#7EAEE5]/28 dark:hover:border-[#DFC276]/45 flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.99] font-['Cairo',sans-serif] cursor-pointer"
    >
      <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] group-hover:text-white dark:text-[#EDF5F5] text-center leading-snug truncate transition-colors">
        {label}
      </span>
      <span className="w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-full bg-[#DDEFF2]/85 group-hover:bg-white/15 dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/35 inline-flex items-center justify-center shrink-0 transition-colors">
        <ArrowUpLeft className="w-3.25 h-3.25 text-[#0E7C86] group-hover:text-[#DFC276] dark:text-[#DFC276] stroke-[2.5] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </button>
  );
}
