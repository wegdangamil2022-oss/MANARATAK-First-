import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { Exam } from '../types';
import type { PublicLiveDomainStatus } from '../publicLiveDataSource';
import { FileSignature } from 'lucide-react';
import { ExamRealLogoOrFallback, getCanonicalExamCardTitle } from './ExamBranding';
import {
  HOME_INNER_CARD_CLASS,
  HomeSectionCta,
  HomeSectionHeader,
  HomeSectionShell,
} from './HomeSectionPrimitives';

interface FeaturedExamsProps {
  exams?: Exam[];
  status?: PublicLiveDomainStatus;
  onRetry?: () => void;
  dataMode?: 'api' | 'prototype';
  onSelectExam?: (exam: Exam) => void;
  onViewAllClick: () => void;
}

const EXAMS_LIST = [
  { name: 'IELTS', code: 'ielts' },
  { name: 'TOEFL iBT', code: 'toefl' },
  { name: 'Duolingo', code: 'duolingo' },
  { name: 'SAT', code: 'sat' },
  { name: 'GRE', code: 'gre' },
  { name: 'GMAT', code: 'gmat' },
  { name: 'PTE', code: 'pte' },
  { name: 'USMLE', code: 'usmle' },
  { name: 'ACCA', code: 'acca' },
  { name: 'MCAT', code: 'mcat' },
];

/**
 * Authentic Official International Exam Logos (Natural Brand Colors + Cairo Typography)
 */
export const ExamVectorLogo: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-full h-full',
}) => {
  return (
    <ExamRealLogoOrFallback
      name={name}
      className={className}
      renderFallback={() => <ExamVectorSvgFallback name={name} className={className} />}
    />
  );
};

const ExamVectorSvgFallback: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-full h-full',
}) => {
  const normalized = name.toUpperCase().replace(/\s+/g, '');

  if (normalized.includes('DUOLINGO')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#58CC02" />
        <circle cx="36" cy="42" r="14" fill="white" />
        <circle cx="64" cy="42" r="14" fill="white" />
        <circle cx="38" cy="42" r="7" fill="#3C3C3C" />
        <circle cx="62" cy="42" r="7" fill="#3C3C3C" />
        <circle cx="40" cy="40" r="2.5" fill="white" />
        <circle cx="64" cy="40" r="2.5" fill="white" />
        <polygon points="50,48 42,57 58,57" fill="#FFC200" />
        <path d="M22 26C28 20 38 22 38 22" stroke="#46A302" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M78 26C72 20 62 22 62 22" stroke="#46A302" strokeWidth="3.5" strokeLinecap="round" />
        <text x="50" y="78" textAnchor="middle" fill="white" fontSize="13" fontWeight="900" fontFamily="'Cairo', sans-serif">
          duolingo
        </text>
      </svg>
    );
  }

  if (normalized.includes('IELTS')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#E31837" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="-0.5">
          IELTS
        </text>
        <rect x="24" y="66" width="52" height="4.5" rx="2.25" fill="#142B5F" />
      </svg>
    );
  }

  if (normalized.includes('HSK') || normalized.includes('YCT') || normalized.includes('BCT') || normalized.includes('MCT') || normalized.includes('TOCFL')) {
    const label = normalized.includes('TOCFL')
      ? 'TOCFL'
      : normalized.includes('YCT')
        ? 'YCT'
        : normalized.includes('BCT')
          ? 'BCT'
          : normalized.includes('MCT')
            ? 'MCT'
            : 'HSK';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#B91C1C" />
        <text x="50" y="55" textAnchor="middle" fill="#DFC276" fontSize={label.length > 4 ? '18' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="0.5">
          {label}
        </text>
        <rect x="26" y="66" width="48" height="4" rx="2" fill="#DFC276" fillOpacity="0.85" />
      </svg>
    );
  }

  if (normalized.includes('DELF') || normalized.includes('DALF') || normalized.includes('TCF') || normalized.includes('DCL')) {
    const label = normalized.includes('TCF') ? 'TCF' : normalized.includes('DCL') ? 'DCL' : 'DELF';
    const sub = normalized.includes('DELF') ? 'DALF' : 'FRANCE';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#003B73" />
        <rect x="0" y="0" width="100" height="8" fill="#0055A4" />
        <rect x="0" y="92" width="100" height="8" fill="#EF4135" />
        <text x="50" y="52" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <text x="50" y="72" textAnchor="middle" fill="#DFC276" fontSize="11" fontWeight="800" fontFamily="'Cairo', sans-serif">
          {sub}
        </text>
      </svg>
    );
  }

  if (normalized.includes('TESTDAF') || normalized.includes('TELC') || normalized.includes('DSH') || normalized.includes('DSD') || normalized.includes('DTZ')) {
    const label = normalized.includes('TESTDAF')
      ? 'TestDaF'
      : normalized.includes('TELC')
        ? 'telc'
        : normalized.includes('DSH')
          ? 'DSH'
          : normalized.includes('DSD')
            ? 'DSD'
            : 'DTZ';
    const bg = normalized.includes('TELC') ? '#007680' : '#142B5F';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill={bg} />
        <rect x="20" y="70" width="20" height="5" fill="#111827" />
        <rect x="40" y="70" width="20" height="5" fill="#DD0000" />
        <rect x="60" y="70" width="20" height="5" fill="#FFCE00" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '17' : '23'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('DELE') || normalized.includes('SIELE') || normalized.includes('CELU')) {
    const label = normalized.includes('SIELE') ? 'SIELE' : normalized.includes('CELU') ? 'CELU' : 'DELE';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#AA151B" />
        <rect x="24" y="66" width="52" height="5" rx="2.5" fill="#F1BF00" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('JLPT') || normalized.includes('EJU') || normalized.includes('J.TEST') || normalized.includes('JTEST') || normalized.includes('NAT-TEST') || normalized.includes('NATTEST')) {
    const label = normalized.includes('EJU')
      ? 'EJU'
      : normalized.includes('JTEST') || normalized.includes('J.TEST')
        ? 'J.TEST'
        : normalized.includes('NAT')
          ? 'NAT'
          : 'JLPT';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1B365D" />
        <circle cx="50" cy="28" r="9" fill="#BC002D" />
        <text x="50" y="64" textAnchor="middle" fill="white" fontSize={label.length > 4 ? '18' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="28" y="73" width="44" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('TOMER') || normalized.includes('TÖMER') || normalized.includes('TYS')) {
    const label = normalized.includes('TYS') ? 'TYS' : 'TÖMER';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#C8102E" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize={label.length > 4 ? '18' : '23'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="66" width="48" height="4" rx="2" fill="white" fillOpacity="0.85" />
      </svg>
    );
  }

  if (normalized.includes('TORFL') || normalized.includes('TRKI')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0039A6" />
        <rect x="0" y="0" width="100" height="8" fill="#FFFFFF" />
        <rect x="0" y="92" width="100" height="8" fill="#D52B1E" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize="19" fontWeight="900" fontFamily="'Cairo', sans-serif">
          TORFL
        </text>
        <text x="50" y="73" textAnchor="middle" fill="#DFC276" fontSize="11" fontWeight="800" fontFamily="'Cairo', sans-serif">
          ТРКИ
        </text>
      </svg>
    );
  }

  if (normalized.includes('CILS') || normalized.includes('PLIDA')) {
    const label = normalized.includes('PLIDA') ? 'PLIDA' : 'CILS';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#006A4E" />
        <rect x="20" y="68" width="20" height="5" fill="#009246" />
        <rect x="40" y="68" width="20" height="5" fill="#FFFFFF" />
        <rect x="60" y="68" width="20" height="5" fill="#CE2B37" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize="21" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('CAPLE') || normalized.includes('CELPE')) {
    const label = normalized.includes('CELPE') ? 'CELPE' : 'CAPLE';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#006633" />
        <rect x="26" y="66" width="48" height="4.5" rx="2.25" fill="#DFC276" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize="19" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('EPSTOPIK') || normalized.includes('EPS-TOPIK')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0047A0" />
        <text x="50" y="48" textAnchor="middle" fill="#DFC276" fontSize="14" fontWeight="900" fontFamily="'Cairo', sans-serif">
          EPS
        </text>
        <text x="50" y="68" textAnchor="middle" fill="white" fontSize="17" fontWeight="900" fontFamily="'Cairo', sans-serif">
          TOPIK
        </text>
      </svg>
    );
  }

  if (normalized.includes('HAMZA')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#006C35" />
        <text x="50" y="54" textAnchor="middle" fill="white" fontSize="18" fontWeight="900" fontFamily="'Cairo', sans-serif">
          HAMZA
        </text>
        <rect x="26" y="65" width="48" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('TOEFL')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#00529B" />
        <text x="50" y="48" textAnchor="middle" fill="white" fontSize="17" fontWeight="900" fontFamily="'Cairo', sans-serif">
          TOEFL
        </text>
        <rect x="30" y="58" width="40" height="16" rx="8" fill="#00A3E0" />
        <text x="50" y="70" textAnchor="middle" fill="white" fontSize="10" fontWeight="900" fontFamily="'Cairo', sans-serif">
          iBT
        </text>
      </svg>
    );
  }

  if (normalized.includes('SAT')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#003366" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="24" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="1">
          SAT
        </text>
        <path d="M22 68 C 40 76, 60 76, 78 68" stroke="#FFC72C" strokeWidth="4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  if (normalized.includes('GRE')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1B365D" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="24" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="1">
          GRE
        </text>
        <rect x="25" y="66" width="50" height="4" rx="2" fill="#00A3E0" />
      </svg>
    );
  }

  if (normalized.includes('GMAT')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#002060" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="20" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="0.5">
          GMAT
        </text>
        <rect x="25" y="66" width="50" height="4" rx="2" fill="#FF6600" />
      </svg>
    );
  }

  if (normalized.includes('PTE')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#00205B" />
        <circle cx="50" cy="38" r="14" fill="#F26A36" />
        <text x="50" y="74" textAnchor="middle" fill="white" fontSize="20" fontWeight="900" fontFamily="'Cairo', sans-serif">
          PTE
        </text>
      </svg>
    );
  }

  if (normalized.includes('USMLE')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#005B94" />
        <path d="M50 20V60M42 30C58 35 58 45 50 48C42 52 42 60 58 65" stroke="#FFC72C" strokeWidth="4" strokeLinecap="round" fill="none" />
        <text x="50" y="80" textAnchor="middle" fill="white" fontSize="12" fontWeight="900" fontFamily="'Cairo', sans-serif">
          USMLE
        </text>
      </svg>
    );
  }

  if (normalized.includes('ACCA')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#D1001C" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="20" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="1">
          ACCA
        </text>
        <rect x="24" y="65" width="52" height="4" rx="2" fill="white" fillOpacity="0.85" />
      </svg>
    );
  }

  if (normalized.includes('MCAT')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#003B71" />
        <path d="M50 22V52M44 30C56 34 56 42 50 45" stroke="#E3A857" strokeWidth="3.5" fill="none" />
        <text x="50" y="74" textAnchor="middle" fill="#E3A857" fontSize="18" fontWeight="900" fontFamily="'Cairo', sans-serif">
          MCAT
        </text>
      </svg>
    );
  }

  if (normalized.includes('CAMBRIDGE') || normalized.includes('LINGUASKILL')) {
    const label = normalized.includes('LINGUASKILL') ? 'LINGUA' : 'CAMB';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1E2A4A" />
        <rect x="20" y="22" width="60" height="8" rx="4" fill="#D50032" />
        <text x="50" y="59" textAnchor="middle" fill="white" fontSize="17" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <text x="50" y="77" textAnchor="middle" fill="#DFC276" fontSize="10" fontWeight="800" fontFamily="'Cairo', sans-serif">
          ENGLISH
        </text>
      </svg>
    );
  }

  if (normalized.includes('OET')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#007A78" />
        <circle cx="50" cy="48" r="26" stroke="white" strokeWidth="3" fill="none" opacity="0.3" />
        <text x="50" y="57" textAnchor="middle" fill="white" fontSize="26" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="1">
          OET
        </text>
        <rect x="28" y="68" width="44" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('TOEIC')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#003A70" />
        <text x="50" y="54" textAnchor="middle" fill="white" fontSize="20" fontWeight="900" fontFamily="'Cairo', sans-serif">
          TOEIC
        </text>
        <rect x="26" y="64" width="48" height="5" rx="2.5" fill="#FDB913" />
      </svg>
    );
  }

  if (normalized.includes('CELPIP') || normalized.includes('CAEL')) {
    const label = normalized.includes('CELPIP') ? 'CELPIP' : 'CAEL';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#C8102E" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="19" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="24" y="66" width="52" height="4.5" rx="2.25" fill="white" fillOpacity="0.9" />
      </svg>
    );
  }

  if (normalized.includes('OXFORD') || normalized === 'OTE' || normalized.includes('ELLT')) {
    const label = normalized.includes('ELLT') ? 'ELLT' : 'OXFORD';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#002147" />
        <rect x="18" y="20" width="64" height="60" rx="10" stroke="#DFC276" strokeWidth="2.5" fill="none" opacity="0.6" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '15' : '20'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('STEP') || normalized.includes('EPT')) {
    const label = normalized.includes('STEP') ? 'STEP' : 'EPT';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#006C35" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="66" width="48" height="4.5" rx="2.25" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('APTIS') || normalized.includes('ENGLISHSCORE')) {
    const label = normalized.includes('APTIS') ? 'APTIS' : 'SCORE';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#23085A" />
        <circle cx="32" cy="30" r="5" fill="#FF3B7F" />
        <circle cx="46" cy="30" r="5" fill="#00C4B3" />
        <circle cx="60" cy="30" r="5" fill="#FFC72C" />
        <text x="50" y="64" textAnchor="middle" fill="white" fontSize="19" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('LANGUAGECERT')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#004B87" />
        <text x="50" y="48" textAnchor="middle" fill="white" fontSize="13" fontWeight="900" fontFamily="'Cairo', sans-serif">
          LANGUAGE
        </text>
        <text x="50" y="67" textAnchor="middle" fill="#38C6D4" fontSize="17" fontWeight="900" fontFamily="'Cairo', sans-serif">
          CERT
        </text>
      </svg>
    );
  }

  if (normalized.includes('TRINITY') || normalized.includes('VERSANT') || normalized.includes('MICHIGAN') || normalized.includes('MET') || normalized.includes('ITEP') || normalized.includes('EFSET')) {
    const label = normalized.includes('TRINITY')
      ? 'TRINITY'
      : normalized.includes('VERSANT')
        ? 'VERSANT'
        : normalized.includes('ITEP')
          ? 'iTEP'
          : normalized.includes('EFSET')
            ? 'EF SET'
            : 'MET';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0E7C86" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '15' : '21'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="66" width="48" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('EIKEN') || normalized.includes('TEAP')) {
    const label = normalized.includes('TEAP') ? 'TEAP' : 'EIKEN';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#006837" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="20" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="66" width="48" height="4.5" rx="2.25" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('SKILLSFORENGLISH') || normalized.includes('SKILLSENG')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#4B286D" />
        <text x="50" y="48" textAnchor="middle" fill="white" fontSize="15" fontWeight="900" fontFamily="'Cairo', sans-serif">
          SKILLS
        </text>
        <text x="50" y="68" textAnchor="middle" fill="#DFC276" fontSize="13" fontWeight="900" fontFamily="'Cairo', sans-serif">
          ENGLISH
        </text>
      </svg>
    );
  }

  if (normalized === 'TIE' || normalized.includes('ETAPP') || normalized.includes('LPEI')) {
    const label = normalized.includes('ETAPP') ? 'ETAPP' : 'TIE';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0E7C86" />
        <text x="50" y="57" textAnchor="middle" fill="white" fontSize={label.length > 4 ? '18' : '24'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="67" width="48" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  // ===== ADMISSION, GRADUATE & NATIONAL EXAM AUTHENTIC BRAND EMBLEMS =====
  if (normalized === 'ACT' || normalized.startsWith('ACT')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#003594" />
        <text x="50" y="57" textAnchor="middle" fill="white" fontSize="26" fontWeight="900" fontFamily="'Cairo', sans-serif" letterSpacing="1">
          ACT
        </text>
        <rect x="24" y="67" width="52" height="5" rx="2.5" fill="#00B5E2" />
      </svg>
    );
  }

  if (normalized.includes('LSAT') || normalized.includes('LNAT')) {
    const label = normalized.includes('LNAT') ? 'LNAT' : 'LSAT';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1C2E4A" />
        <rect x="0" y="0" width="100" height="8" fill="#B8860B" />
        <text x="50" y="57" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <text x="50" y="74" textAnchor="middle" fill="#DFC276" fontSize="10" fontWeight="800" fontFamily="'Cairo', sans-serif">
          LAW
        </text>
      </svg>
    );
  }

  if (normalized.includes('IBDIPLOMA') || normalized.includes('IB-DIPLOMA')) {
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#00558C" />
        <circle cx="50" cy="48" r="30" stroke="#4DB8E8" strokeWidth="3.5" fill="none" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize="26" fontWeight="900" fontFamily="'Cairo', sans-serif">
          IB
        </text>
        <text x="50" y="73" textAnchor="middle" fill="#DFC276" fontSize="9.5" fontWeight="800" fontFamily="'Cairo', sans-serif">
          DIPLOMA
        </text>
      </svg>
    );
  }

  if (normalized.includes('A-LEVEL') || normalized.includes('ALEVEL') || normalized.includes('GCSE') || normalized.includes('HIGHERS')) {
    const label = normalized.includes('GCSE') ? 'GCSE' : normalized.includes('HIGHERS') ? 'SQA' : 'A-LEVEL';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1D2D50" />
        <rect x="0" y="0" width="100" height="7" fill="#C8102E" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '16' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="67" width="48" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('CSCA') || normalized.includes('GAOKAO') || normalized.includes('KAOYAN')) {
    const label = normalized.includes('GAOKAO') ? 'GAOKAO' : normalized.includes('KAOYAN') ? 'KAOYAN' : 'CSCA';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#A61C1C" />
        <text x="50" y="56" textAnchor="middle" fill="#DFC276" fontSize={label.length > 4 ? '16' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="24" y="67" width="52" height="4" rx="2" fill="white" fillOpacity="0.85" />
      </svg>
    );
  }

  if (
    normalized.includes('TR-Y') ||
    normalized.includes('TRYOS') ||
    normalized.includes('YKS') ||
    normalized.includes('ALES') ||
    normalized === 'TUS' ||
    normalized.startsWith('TUS') ||
    normalized === 'DGS' ||
    normalized.startsWith('DGS') ||
    normalized === 'DUS' ||
    normalized.startsWith('DUS') ||
    normalized === 'EUS' ||
    normalized.startsWith('EUS') ||
    normalized.includes('YDUS') ||
    normalized.includes('STS')
  ) {
    const label = normalized.includes('TR-Y') || normalized.includes('TRYOS')
      ? 'TR-YÖS'
      : normalized.includes('YKS')
        ? 'YKS'
        : normalized.includes('ALES')
          ? 'ALES'
          : normalized.includes('YDUS')
            ? 'YDUS'
            : normalized.includes('STS')
              ? 'STS'
              : normalized.slice(0, 3);
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#C8102E" />
        <text x="50" y="52" textAnchor="middle" fill="white" fontSize={label.length > 4 ? '17' : '23'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <text x="50" y="72" textAnchor="middle" fill="#DFC276" fontSize="10.5" fontWeight="800" fontFamily="'Cairo', sans-serif">
          ÖSYM
        </text>
      </svg>
    );
  }

  if (normalized.includes('JEE') || normalized.includes('NEET') || normalized.includes('CUET') || normalized.includes('GATE') || normalized.includes('CAT') || normalized.includes('JAM') || normalized.includes('CEED') || normalized.includes('UCEED')) {
    const label = normalized.includes('NEET-PG') || normalized.includes('NEETPG')
      ? 'NEET-PG'
      : normalized.includes('NEET')
        ? 'NEET'
        : normalized.includes('JEEADV')
          ? 'JEE ADV'
          : normalized.includes('JEE')
            ? 'JEE'
            : normalized.includes('CUET-PG') || normalized.includes('CUETPG')
              ? 'CUET-PG'
              : normalized.includes('CUET')
                ? 'CUET'
                : normalized.includes('GATE')
                  ? 'GATE'
                  : normalized.includes('UCEED')
                    ? 'UCEED'
                    : normalized.includes('CEED')
                      ? 'CEED'
                      : normalized.includes('JAM')
                        ? 'IIT JAM'
                        : 'CAT';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#13315C" />
        <rect x="0" y="0" width="100" height="7" fill="#FF9933" />
        <rect x="0" y="93" width="100" height="7" fill="#138808" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '15' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="67" width="48" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('IMAT') || normalized.includes('TOLC') || normalized.includes('CENT-S') || normalized.includes('CENTS') || normalized.includes('BOCCONI')) {
    const label = normalized.includes('IMAT') ? 'IMAT' : normalized.includes('CENT') ? 'CEnT-S' : normalized.includes('BOCCONI') ? 'BOCCONI' : 'TOLC';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0E4D64" />
        <rect x="20" y="70" width="20" height="5" fill="#009246" />
        <rect x="40" y="70" width="20" height="5" fill="#FFFFFF" />
        <rect x="60" y="70" width="20" height="5" fill="#CE2B37" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '16' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('TESTAS') || normalized.includes('ABITUR')) {
    const label = normalized.includes('ABITUR') ? 'ABITUR' : 'TestAS';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#142B5F" />
        <rect x="20" y="70" width="20" height="5" fill="#111827" />
        <rect x="40" y="70" width="20" height="5" fill="#DD0000" />
        <rect x="60" y="70" width="20" height="5" fill="#FFCE00" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize="19" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('BACCALAUR') || normalized.includes('TAGEMAGE') || normalized.includes('IAE-MESSAGE') || normalized.includes('IAEMESSAGE')) {
    const label = normalized.includes('TAGEMAGE') ? 'TAGE' : normalized.includes('IAE') ? 'IAE' : 'BAC';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#002395" />
        <rect x="0" y="92" width="100" height="8" fill="#ED2939" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="67" width="48" height="4" rx="2" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('GAMSAT') || normalized.includes('ESAT') || normalized.includes('TMUA') || normalized.includes('TARA')) {
    const label = normalized.includes('GAMSAT') ? 'GAMSAT' : normalized.includes('ESAT') ? 'ESAT' : normalized.includes('TMUA') ? 'TMUA' : 'TARA';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0E7C86" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '17' : '22'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="67" width="48" height="4.5" rx="2.25" fill="#DFC276" />
      </svg>
    );
  }

  if (normalized.includes('ENEM') || normalized.includes('ANPAD') || normalized.includes('ANPEC') || normalized.includes('POSCOMP') || normalized.includes('EUF')) {
    const label = normalized.includes('ENEM') ? 'ENEM' : normalized.includes('ANPAD') ? 'ANPAD' : normalized.includes('ANPEC') ? 'ANPEC' : normalized.includes('POSCOMP') ? 'POSCOMP' : 'EUF';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#006B3F" />
        <rect x="24" y="67" width="52" height="5" rx="2.5" fill="#FFDF00" />
        <text x="50" y="55" textAnchor="middle" fill="white" fontSize={label.length > 5 ? '15' : '21'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (normalized.includes('HKDSE') || normalized.includes('STPM') || normalized.includes('UTBK') || normalized.includes('GSAT') || normalized.includes('CSAT') || normalized.includes('PAU') || normalized.includes('PCE') || normalized.includes('MDCAT')) {
    const label = normalized.includes('HKDSE')
      ? 'HKDSE'
      : normalized.includes('STPM')
        ? 'STPM'
        : normalized.includes('UTBK')
          ? 'UTBK'
          : normalized.includes('GSAT')
            ? 'GSAT'
            : normalized.includes('CSAT')
              ? 'CSAT'
              : normalized.includes('MDCAT')
                ? 'MDCAT'
                : normalized.includes('PCE')
                  ? 'PCE'
                  : 'PAU';
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#142B5F" />
        <text x="50" y="56" textAnchor="middle" fill="white" fontSize={label.length > 4 ? '18' : '23'} fontWeight="900" fontFamily="'Cairo', sans-serif">
          {label}
        </text>
        <rect x="26" y="67" width="48" height="4.5" rx="2.25" fill="#38C6D4" />
      </svg>
    );
  }

  const firstToken = name.replace(/^اختبار\s+/, '').trim().split(/\s+/)[0] || 'EXAM';
  const shortText = firstToken.slice(0, 7).toUpperCase();
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" fill="#142B5F" />
      <text x="50" y="56" textAnchor="middle" fill="#DFC276" fontSize={shortText.length > 5 ? '14' : '18'} fontWeight="900" fontFamily="'Cairo', sans-serif">
        {shortText}
      </text>
      <rect x="28" y="66" width="44" height="3.5" rx="1.75" fill="#0E7C86" />
    </svg>
  );
};

const FEATURED_EXAM_PRIORITY = [
  'ielts',
  'toefl-ibt',
  'sat',
  'gre',
  'gmat',
  'duolingo-english-test',
  'act',
  'mcat',
  'lsat',
  'pte-academic',
  'ib-diploma-programme',
  'a-level',
  'delf-dalf',
  'testdaf',
  'hsk',
  'csca',
  'tr-yos',
  'jlpt',
];

function shortExamCardLabel(exam: Exam): string {
  const canonical = getCanonicalExamCardTitle(exam);
  if (canonical) return canonical.length <= 16 ? canonical : canonical.split(/\s+/).slice(0, 2).join(' ');
  if (exam.abbreviation?.trim()) return exam.abbreviation.trim();
  const en = (exam.nameEn || exam.name || '').trim();
  return en.length <= 12 ? en : en.split(/\s+/).slice(0, 2).join(' ');
}

export const FeaturedExams: React.FC<FeaturedExamsProps> = ({
  exams,
  dataMode = 'prototype',
  onSelectExam,
  onViewAllClick,
}) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();

  const cards =
    dataMode === 'prototype'
      ? EXAMS_LIST.map((item) => ({
          ...item,
          owner: (exams ?? []).find(
            (e) => e.id === item.code || e.name.toLowerCase().includes(item.code)
          ),
        }))
      : [...(exams ?? [])]
          .filter((exam) => exam.ownerId)
          .sort((a, b) => {
            const aIdx = FEATURED_EXAM_PRIORITY.indexOf((a.slug || a.id || '').toLowerCase());
            const bIdx = FEATURED_EXAM_PRIORITY.indexOf((b.slug || b.id || '').toLowerCase());
            const rA = aIdx === -1 ? 999 : aIdx;
            const rB = bIdx === -1 ? 999 : bIdx;
            return rA - rB || a.name.localeCompare(b.name);
          })
          .slice(0, 14)
          .map((exam) => ({
            name: shortExamCardLabel(exam),
            code: exam.id,
            owner: exam,
          }));

  const handleExamClick = (examItem: (typeof cards)[number]) => {
    if (examItem.owner && onSelectExam) onSelectExam(examItem.owner);
    else onViewAllClick();
  };

  const renderExamCard = (exam: (typeof cards)[number], keyPrefix: string, idx: number) => (
    <div
      key={`${keyPrefix}-${idx}`}
      role="button"
      tabIndex={0}
      onKeyDown={function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleExamClick(exam);
        }
      }}
      onClick={() => handleExamClick(exam)}
      className={`flex flex-col items-center justify-center gap-1.5 w-[74px] sm:w-[86px] md:w-[98px] py-2 px-1.5 sm:py-2.5 sm:px-2 rounded-xl sm:rounded-2xl shrink-0 cursor-pointer group hover:-translate-y-0.5 active:scale-[0.97] ${HOME_INNER_CARD_CLASS}`}
    >
      <div className="w-[46px] h-[46px] sm:w-[54px] sm:h-[54px] md:w-[62px] md:h-[62px] rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[1.75px] dark:border-[#0E7C86] shadow-[0_2px_6px_rgba(20,43,95,0.06)] dark:shadow-[0_0_0_1px_rgba(56,198,212,0.22),0_3px_10px_rgba(14,124,134,0.24)] overflow-hidden p-[2px] transition-all duration-200 group-hover:border-[#0E7C86]/55 dark:group-hover:border-[#38C6D4]">
        <div className="w-full h-full rounded-[10px] overflow-hidden relative flex justify-center items-center">
          <ExamVectorLogo
            name={exam.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      </div>
      <span className="text-[9.5px] sm:text-[11px] md:text-[12px] font-extrabold text-[#142B5F] dark:text-[#EDF5F5] text-center uppercase tracking-wide group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors line-clamp-1 font-['Cairo',sans-serif]">
        {exam.name}
      </span>
    </div>
  );

  return (
    <HomeSectionShell id="featured-exams-section">
      <HomeSectionHeader
        title={publicT('public_international_exam_directory')}
        subtitle={publicT('public_explore_language_academic_and_professional_admission_requirements')}
        icon={<FileSignature className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.1]" />}
      />

      {/* Natural Official Exam Logos Marquee */}
      <div
        className="relative w-full overflow-hidden flex items-center py-2 md:py-3 mb-2 md:mb-3 mask-edges"
        dir={publicDir}
      >
        <div className="animate-scroll-rtl gap-2.5 sm:gap-3 md:gap-5 cursor-default">
          <div className="flex gap-3.5 sm:gap-4.5 md:gap-6 items-start">
            {cards.map((exam, idx) => renderExamCard(exam, 'set1', idx))}
          </div>
          <div className="flex gap-3.5 sm:gap-4.5 md:gap-6 items-start">
            {cards.map((exam, idx) => renderExamCard(exam, 'set2', idx))}
          </div>
        </div>
      </div>

      {/* Full-Width View All Button */}
      <div className="mt-2.5 md:mt-3.5 w-full">
        <HomeSectionCta
          id="btn-view-all-exams"
          label={publicT('public_browse_all_international_exams')}
          onClick={onViewAllClick}
        />
      </div>
    </HomeSectionShell>
  );
};
