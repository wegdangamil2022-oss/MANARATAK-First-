import React, { useMemo, useState } from 'react';
import {
  ArrowDownNarrowWide,
  BriefcaseBusiness,
  ChevronDown,
  GraduationCap,
  PlaneTakeoff,
  Search,
  Stethoscope,
} from 'lucide-react';

export interface GovernorateSeats {
  id: number;
  name: string;
  isSpecialCategory?: boolean;
  bachelorTotal: number;
  bachelorDistribution: { country: string; count: number }[];
  masterTotal: number;
  masterDistribution: { country: string; count: number }[];
  medicineTotal: number;
  medicineDistribution: { country: string; count: number }[];
}

export const GOVERNORATES_2026_DATA: GovernorateSeats[] = [
  {
    id: 1,
    name: 'عدن',
    bachelorTotal: 22,
    bachelorDistribution: [
      { country: 'الأردن', count: 11 },
      { country: 'المجر', count: 5 },
      { country: 'الجزائر', count: 3 },
      { country: 'المغرب', count: 2 },
      { country: 'الصين', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 7,
    masterDistribution: [
      { country: 'المجر', count: 4 },
      { country: 'الصين', count: 3 },
    ],
    medicineTotal: 5,
    medicineDistribution: [
      { country: 'الأردن', count: 3 },
      { country: 'المجر', count: 1 },
      { country: 'الصين', count: 1 },
    ],
  },
  {
    id: 2,
    name: 'لحج',
    bachelorTotal: 19,
    bachelorDistribution: [
      { country: 'الأردن', count: 8 },
      { country: 'المجر', count: 5 },
      { country: 'الجزائر', count: 2 },
      { country: 'المغرب', count: 2 },
      { country: 'كوبا', count: 2 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 7,
    medicineDistribution: [
      { country: 'الأردن', count: 4 },
      { country: 'كوبا', count: 2 },
      { country: 'المجر', count: 1 },
    ],
  },
  {
    id: 3,
    name: 'أبين',
    bachelorTotal: 10,
    bachelorDistribution: [
      { country: 'الجزائر', count: 5 },
      { country: 'المجر', count: 3 },
      { country: 'الأردن', count: 1 },
      { country: 'المغرب', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 2,
    masterDistribution: [
      { country: 'المجر', count: 1 },
      { country: 'الصين', count: 1 },
    ],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 4,
    name: 'تعز',
    bachelorTotal: 14,
    bachelorDistribution: [
      { country: 'الأردن', count: 6 },
      { country: 'المغرب', count: 4 },
      { country: 'المجر', count: 3 },
      { country: 'الصين', count: 1 },
      { country: 'الجزائر', count: 0 },
      { country: 'كوبا', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 2,
    masterDistribution: [{ country: 'الصين', count: 2 }],
    medicineTotal: 2,
    medicineDistribution: [
      { country: 'المغرب', count: 1 },
      { country: 'المجر', count: 1 },
    ],
  },
  {
    id: 5,
    name: 'إب',
    bachelorTotal: 14,
    bachelorDistribution: [
      { country: 'الأردن', count: 5 },
      { country: 'المجر', count: 4 },
      { country: 'كوبا', count: 2 },
      { country: 'الجزائر', count: 1 },
      { country: 'المغرب', count: 1 },
      { country: 'الصين', count: 1 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 2,
    masterDistribution: [
      { country: 'المجر', count: 1 },
      { country: 'الصين', count: 1 },
    ],
    medicineTotal: 4,
    medicineDistribution: [
      { country: 'كوبا', count: 2 },
      { country: 'الأردن', count: 1 },
      { country: 'الصين', count: 1 },
    ],
  },
  {
    id: 6,
    name: 'حضرموت',
    bachelorTotal: 16,
    bachelorDistribution: [
      { country: 'المجر', count: 5 },
      { country: 'الأردن', count: 4 },
      { country: 'المغرب', count: 4 },
      { country: 'الجزائر', count: 2 },
      { country: 'الصين', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 4,
    masterDistribution: [
      { country: 'المجر', count: 3 },
      { country: 'الصين', count: 1 },
    ],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 7,
    name: 'مأرب',
    bachelorTotal: 8,
    bachelorDistribution: [
      { country: 'الأردن', count: 3 },
      { country: 'المغرب', count: 2 },
      { country: 'المجر', count: 2 },
      { country: 'الجزائر', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 8,
    name: 'شبوة',
    bachelorTotal: 13,
    bachelorDistribution: [
      { country: 'الأردن', count: 4 },
      { country: 'الجزائر', count: 3 },
      { country: 'المجر', count: 3 },
      { country: 'المغرب', count: 2 },
      { country: 'كوبا', count: 1 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 3,
    masterDistribution: [
      { country: 'المجر', count: 2 },
      { country: 'الصين', count: 1 },
    ],
    medicineTotal: 3,
    medicineDistribution: [
      { country: 'الأردن', count: 1 },
      { country: 'المغرب', count: 1 },
      { country: 'كوبا', count: 1 },
    ],
  },
  {
    id: 9,
    name: 'الضالع',
    bachelorTotal: 14,
    bachelorDistribution: [
      { country: 'الجزائر', count: 5 },
      { country: 'المجر', count: 4 },
      { country: 'المغرب', count: 3 },
      { country: 'الأردن', count: 1 },
      { country: 'كوبا', count: 1 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 3,
    masterDistribution: [
      { country: 'المجر', count: 2 },
      { country: 'الصين', count: 1 },
    ],
    medicineTotal: 4,
    medicineDistribution: [
      { country: 'المجر', count: 2 },
      { country: 'الجزائر', count: 1 },
      { country: 'كوبا', count: 1 },
    ],
  },
  {
    id: 10,
    name: 'المهرة',
    bachelorTotal: 4,
    bachelorDistribution: [
      { country: 'الأردن', count: 1 },
      { country: 'كوبا', count: 1 },
      { country: 'الصين', count: 1 },
      { country: 'PMU السعودية', count: 1 },
      { country: 'الجزائر', count: 0 },
      { country: 'المغرب', count: 0 },
      { country: 'المجر', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 2,
    medicineDistribution: [
      { country: 'كوبا', count: 1 },
      { country: 'الصين', count: 1 },
    ],
  },
  {
    id: 11,
    name: 'صنعاء',
    bachelorTotal: 5,
    bachelorDistribution: [
      { country: 'المجر', count: 2 },
      { country: 'الأردن', count: 1 },
      { country: 'الجزائر', count: 1 },
      { country: 'المغرب', count: 1 },
      { country: 'الصين', count: 0 },
      { country: 'كوبا', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'المجر', count: 1 }],
    medicineTotal: 2,
    medicineDistribution: [
      { country: 'الجزائر', count: 1 },
      { country: 'المجر', count: 1 },
    ],
  },
  {
    id: 12,
    name: 'أمانة العاصمة',
    bachelorTotal: 14,
    bachelorDistribution: [
      { country: 'الأردن', count: 4 },
      { country: 'المغرب', count: 4 },
      { country: 'الصين', count: 3 },
      { country: 'المجر', count: 2 },
      { country: 'الجزائر', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 2,
    masterDistribution: [
      { country: 'المجر', count: 1 },
      { country: 'الصين', count: 1 },
    ],
    medicineTotal: 2,
    medicineDistribution: [
      { country: 'المغرب', count: 1 },
      { country: 'الصين', count: 1 },
    ],
  },
  {
    id: 13,
    name: 'ذمار',
    bachelorTotal: 6,
    bachelorDistribution: [
      { country: 'الأردن', count: 3 },
      { country: 'الجزائر', count: 2 },
      { country: 'المغرب', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'المجر', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الأردن', count: 1 }],
  },
  {
    id: 14,
    name: 'عمران',
    bachelorTotal: 5,
    bachelorDistribution: [
      { country: 'المجر', count: 2 },
      { country: 'الأردن', count: 1 },
      { country: 'الجزائر', count: 1 },
      { country: 'المغرب', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 0,
    masterDistribution: [],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 15,
    name: 'حجة',
    bachelorTotal: 9,
    bachelorDistribution: [
      { country: 'المغرب', count: 3 },
      { country: 'الجزائر', count: 2 },
      { country: 'المجر', count: 2 },
      { country: 'الأردن', count: 1 },
      { country: 'PMU السعودية', count: 1 },
      { country: 'كوبا', count: 0 },
      { country: 'الصين', count: 0 },
    ],
    masterTotal: 0,
    masterDistribution: [],
    medicineTotal: 2,
    medicineDistribution: [
      { country: 'الجزائر', count: 1 },
      { country: 'المجر', count: 1 },
    ],
  },
  {
    id: 16,
    name: 'الحديدة',
    bachelorTotal: 8,
    bachelorDistribution: [
      { country: 'الأردن', count: 4 },
      { country: 'الجزائر', count: 2 },
      { country: 'المغرب', count: 2 },
      { country: 'كوبا', count: 0 },
      { country: 'المجر', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 3,
    masterDistribution: [{ country: 'الصين', count: 3 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'المغرب', count: 1 }],
  },
  {
    id: 17,
    name: 'المحويت',
    bachelorTotal: 3,
    bachelorDistribution: [
      { country: 'الأردن', count: 1 },
      { country: 'كوبا', count: 1 },
      { country: 'المجر', count: 1 },
      { country: 'الجزائر', count: 0 },
      { country: 'المغرب', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'كوبا', count: 1 }],
  },
  {
    id: 18,
    name: 'ريمة',
    bachelorTotal: 3,
    bachelorDistribution: [
      { country: 'المغرب', count: 1 },
      { country: 'كوبا', count: 1 },
      { country: 'المجر', count: 1 },
      { country: 'الأردن', count: 0 },
      { country: 'الجزائر', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 0,
    masterDistribution: [],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'كوبا', count: 1 }],
  },
  {
    id: 19,
    name: 'البيضاء',
    bachelorTotal: 1,
    bachelorDistribution: [
      { country: 'الجزائر', count: 1 },
      { country: 'الأردن', count: 0 },
      { country: 'المغرب', count: 0 },
      { country: 'كوبا', count: 0 },
      { country: 'المجر', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 20,
    name: 'الجوف',
    bachelorTotal: 4,
    bachelorDistribution: [
      { country: 'الجزائر', count: 2 },
      { country: 'المجر', count: 2 },
      { country: 'الأردن', count: 0 },
      { country: 'المغرب', count: 0 },
      { country: 'كوبا', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 0,
    masterDistribution: [],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 21,
    name: 'صعدة',
    bachelorTotal: 5,
    bachelorDistribution: [
      { country: 'الجزائر', count: 2 },
      { country: 'المغرب', count: 1 },
      { country: 'كوبا', count: 1 },
      { country: 'المجر', count: 1 },
      { country: 'الأردن', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 0,
    masterDistribution: [],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'كوبا', count: 1 }],
  },
  {
    id: 22,
    name: 'سقطرى',
    bachelorTotal: 3,
    bachelorDistribution: [
      { country: 'الجزائر', count: 2 },
      { country: 'المغرب', count: 1 },
      { country: 'الأردن', count: 0 },
      { country: 'كوبا', count: 0 },
      { country: 'المجر', count: 0 },
      { country: 'الصين', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الجزائر', count: 1 }],
  },
  {
    id: 23,
    name: 'فئة الخارج (أبناء المغتربين والدارسين بالخارج)',
    isSpecialCategory: true,
    bachelorTotal: 5,
    bachelorDistribution: [
      { country: 'المغرب', count: 2 },
      { country: 'الصين', count: 2 },
      { country: 'الأردن', count: 1 },
      { country: 'الجزائر', count: 0 },
      { country: 'كوبا', count: 0 },
      { country: 'المجر', count: 0 },
      { country: 'PMU السعودية', count: 0 },
    ],
    masterTotal: 1,
    masterDistribution: [{ country: 'الصين', count: 1 }],
    medicineTotal: 1,
    medicineDistribution: [{ country: 'الصين', count: 1 }],
  },
];

export function CulturalExchangeGovernoratesAccordion() {
  const [openIds, setOpenIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<'desc_seats' | 'official' | 'asc_seats'>('desc_seats');

  const toggleGov = (id: number) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const expandAll = () => {
    setOpenIds(GOVERNORATES_2026_DATA.map((g) => g.id));
  };

  const collapseAll = () => {
    setOpenIds([]);
  };

  const filtered = useMemo(() => {
    const list = GOVERNORATES_2026_DATA.filter((g) =>
      g.name.includes(searchQuery.trim()),
    );

    return [...list].sort((a, b) => {
      if (a.isSpecialCategory && !b.isSpecialCategory) return 1;
      if (!a.isSpecialCategory && b.isSpecialCategory) return -1;

      if (sortMode === 'desc_seats') {
        const totalA = a.bachelorTotal + a.masterTotal;
        const totalB = b.bachelorTotal + b.masterTotal;
        if (totalB !== totalA) return totalB - totalA;
        if (b.bachelorTotal !== a.bachelorTotal) return b.bachelorTotal - a.bachelorTotal;
        return a.id - b.id;
      }
      if (sortMode === 'asc_seats') {
        const totalA = a.bachelorTotal + a.masterTotal;
        const totalB = b.bachelorTotal + b.masterTotal;
        if (totalA !== totalB) return totalA - totalB;
        return a.id - b.id;
      }
      return a.id - b.id;
    });
  }, [searchQuery, sortMode]);

  return (
    <div className="rounded-xl border border-[var(--mn-border)] bg-[var(--mn-surface)] overflow-hidden flex flex-col shadow-2xs font-['Cairo',sans-serif]">
      {/* Intro & Clarification Banner */}
      <div className="px-3 sm:px-4 py-3 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] shrink-0"
            />
            <span className="text-[11.5px] sm:text-[12px] font-extrabold font-['Cairo',sans-serif] text-[#142B5F] dark:text-[#F1F5F9]">
              بيانات جميع المحافظات (22 محافظة) + فئة الخارج لدورة 2026/2027 المدققة
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/25 border border-[#0E7C86]/25 text-[10px] font-bold font-['Cairo',sans-serif] text-[#0E7C86] dark:text-[#38C6D4] shrink-0">
            23 بطاقة — انقر للتفاصيل
          </span>
        </div>

        <p className="text-[10.5px] sm:text-[11.5px] font-bold font-['Cairo',sans-serif] text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify">
          <span
            aria-hidden="true"
            className="inline-flex w-3 h-3 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 border-[1.5px] border-[#0E7C86] dark:border-[#38C6D4] items-center justify-center align-middle ml-1.5 shrink-0"
          >
            <span className="w-1 h-1 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
          </span>
          لكل محافظة يظهر إجمالي المقاعد والبكالوريوس والماجستير بشكل مرتب دون سحب أفقي، وعند فتح تفاصيل المحافظة يظهر توزيع الدول ومقاعد الطب البشري.{' '}
          <strong className="text-[#142B5F] dark:text-[#F1F5F9] font-extrabold">تنبيه جوهري:</strong> مقاعد الطب البشري محسوبة أصلًا ضمن إجمالي مقاعد البكالوريوس وليست مقاعد إضافية منفصلة.
        </p>
      </div>

      {/* Interactive Controls Bar: Search & Sort */}
      <div className="px-3 sm:px-4 py-2.5 bg-white dark:bg-[#10264A] border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex flex-col md:flex-row md:items-center justify-between gap-2 font-['Cairo',sans-serif]">
        {/* Search Input */}
        <div className="relative w-full md:max-w-sm">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن محافظة (مثال: عدن، تعز، حضرموت...)"
            className="w-full pr-8 pl-3 py-1.5 text-[11px] font-bold font-['Cairo',sans-serif] rounded-lg border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] focus:outline-none focus:border-[#0E7C86] transition-colors"
          />
          <Search className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Sort and expand/collapse controls */}
        <div className="flex items-center flex-wrap gap-1.5 justify-between md:justify-end font-['Cairo',sans-serif]">
          <div className="flex items-center gap-1 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-1 rounded-lg border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 text-[10.5px] font-bold font-['Cairo',sans-serif]">
            <button
              type="button"
              onClick={() => setSortMode('desc_seats')}
              className={`px-2 py-1 rounded font-bold transition-colors flex items-center gap-1 cursor-pointer text-[10.5px] font-['Cairo',sans-serif] ${
                sortMode === 'desc_seats'
                  ? 'bg-gradient-to-l from-[#142B5F] to-[#0E7C86] text-white'
                  : 'text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white'
              }`}
            >
              <ArrowDownNarrowWide className="w-3 h-3" />
              <span>الأكثر مقاعداً</span>
            </button>
            <button
              type="button"
              onClick={() => setSortMode('official')}
              className={`px-2 py-1 rounded font-bold transition-colors cursor-pointer text-[10.5px] font-['Cairo',sans-serif] ${
                sortMode === 'official'
                  ? 'bg-gradient-to-l from-[#142B5F] to-[#0E7C86] text-white'
                  : 'text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white'
              }`}
            >
              <span>الترتيب الرسمي</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1 rounded-md border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/50 text-[10.5px] font-bold font-['Cairo',sans-serif] text-[#142B5F] dark:text-[#F1F5F9] transition-colors cursor-pointer"
            >
              فتح الكل
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1 rounded-md border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/50 text-[10.5px] font-bold font-['Cairo',sans-serif] text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white transition-colors cursor-pointer"
            >
              طي الكل
            </button>
          </div>
        </div>
      </div>

      {/* Governorates List — 100% responsive zero-overflow mobile grid (no horizontal scroll/drag) */}
      <div className="divide-y divide-[#142B5F]/10 dark:divide-[#7EAEE5]/20">
        {filtered.length === 0 ? (
          <div className="p-5 text-center text-[11px] sm:text-[12px] font-bold font-['Cairo',sans-serif] text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد محافظة تطابق بحثك
          </div>
        ) : (
          filtered.map((gov, index) => {
            const isOpen = openIds.includes(gov.id);
            const totalAll = gov.bachelorTotal + gov.masterTotal;
            const rankOrId = sortMode === 'desc_seats' ? index + 1 : gov.id;
            const shortDisplayName = gov.isSpecialCategory ? 'فئة الخارج' : gov.name;

            return (
              <div key={gov.id} className="transition-colors bg-white dark:bg-[#10264A]">
                <button
                  type="button"
                  onClick={() => toggleGov(gov.id)}
                  className={`w-full px-3 sm:px-4 py-2.5 text-right transition-colors cursor-pointer select-none font-['Cairo',sans-serif] ${
                    isOpen ? 'bg-[#F6F8FA] dark:bg-[#0B1529]/70' : 'hover:bg-[#F6F8FA]/70 dark:hover:bg-[#152E56]/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 w-full">
                    {/* Top Row on Mobile: Governorate Badge + Toggle Chevron */}
                    <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-l from-[#142B5F] to-[#0E7C86] text-white shadow-2xs shrink-0 max-w-full">
                        <span className="font-mono text-[10.5px] font-extrabold text-[#DFC276] shrink-0">
                          {gov.isSpecialCategory ? (
                            <PlaneTakeoff className="w-3 h-3 inline-block" />
                          ) : (
                            `${rankOrId}.`
                          )}
                        </span>
                        <span className="text-[11px] sm:text-[12px] font-bold font-['Cairo',sans-serif] truncate">
                          {shortDisplayName}
                        </span>
                      </div>

                      <div className="flex sm:hidden items-center gap-1 shrink-0">
                        <span className="text-[10px] font-bold text-[#0E7C86] dark:text-[#DFC276]">
                          {isOpen ? 'إخفاء' : 'التفاصيل'}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isOpen
                              ? 'rotate-180 text-[#0E7C86] dark:text-[#DFC276]'
                              : 'text-[#0E7C86] dark:text-[#DFC276]'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Responsive 3-Stat Grid (Fits cleanly inside 390px mobile with ZERO horizontal drag) */}
                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2 w-full sm:w-auto text-[10px] sm:text-[11px] font-bold font-['Cairo',sans-serif]">
                        <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md font-bold bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] border border-[#0E7C86]/25 dark:border-[#38C6D4]/25">
                          <span className="font-mono text-[#0E7C86] dark:text-[#38C6D4] font-extrabold">{totalAll}</span>
                          <span>الإجمالي</span>
                        </span>

                        <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md font-bold bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#203442] dark:text-[#DCE8F2] border border-[#142B5F]/10 dark:border-[#7EAEE5]/22">
                          <span className="font-mono text-[#142B5F] dark:text-[#DFC276] font-extrabold">{gov.bachelorTotal}</span>
                          <span>بكالوريوس</span>
                        </span>

                        <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md font-bold bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#203442] dark:text-[#DCE8F2] border border-[#142B5F]/10 dark:border-[#7EAEE5]/22">
                          <span className="font-mono text-[#142B5F] dark:text-[#DFC276] font-extrabold">{gov.masterTotal}</span>
                          <span>ماجستير</span>
                        </span>
                      </div>

                      <div className="hidden sm:flex items-center gap-1 shrink-0">
                        <span className="text-[10.5px] font-bold font-['Cairo',sans-serif] text-[#0E7C86] dark:text-[#DFC276]">
                          {isOpen ? 'إخفاء' : 'التفاصيل'}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 text-[#0E7C86] dark:text-[#DFC276] ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-3 sm:px-4 pb-3.5 pt-2.5 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 space-y-2.5 font-['Cairo',sans-serif]">
                    {gov.isSpecialCategory && (
                      <div className="text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                        <span className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] ml-1.5 align-middle" />
                        {gov.name}
                      </div>
                    )}

                    {/* بطاقة توزيع مقاعد البكالوريوس */}
                    <div className="rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs space-y-2">
                      <h6 className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-1.5 pb-1.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/20 font-['Cairo',sans-serif]">
                        <span className="w-5.5 h-5.5 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-white inline-flex items-center justify-center shrink-0">
                          <GraduationCap className="w-3 h-3 text-white" />
                        </span>
                        <span>توزيع مقاعد البكالوريوس ({gov.bachelorTotal} مقعداً):</span>
                      </h6>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {gov.bachelorDistribution.map((item, idx) => (
                          <div
                            key={idx}
                            className={`px-2.5 py-1.5 rounded-lg border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 flex items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px] font-bold font-['Cairo',sans-serif] ${
                              item.count > 0 ? '' : 'opacity-45'
                            }`}
                          >
                            <span className="font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                              {item.country}
                            </span>
                            <span
                              className={`font-mono text-[10.5px] font-bold shrink-0 ${
                                item.count > 0
                                  ? 'text-[#0E7C86] dark:text-[#38C6D4]'
                                  : 'text-[#5C707C] dark:text-[#9BB4C7]'
                              }`}
                            >
                              {item.count} {item.count === 1 ? 'مقعد' : item.count === 2 ? 'مقعدان' : 'مقاعد'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* بطاقتان متوازنتان للماجستير والطب البشري */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch font-['Cairo',sans-serif]">
                      <div className="rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs h-full flex flex-col justify-between space-y-2">
                        <div className="space-y-1.5">
                          <h6 className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-1.5 pb-1.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/20 font-['Cairo',sans-serif]">
                            <span className="w-5.5 h-5.5 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-white inline-flex items-center justify-center shrink-0">
                              <BriefcaseBusiness className="w-3 h-3 text-white" />
                            </span>
                            <span>مقاعد الماجستير ({gov.masterTotal} {gov.masterTotal === 1 ? 'مقعد' : gov.masterTotal === 2 ? 'مقعدان' : 'مقاعد'}):</span>
                          </h6>
                          {gov.masterDistribution.length > 0 ? (
                            <div className="flex flex-wrap gap-2 pt-0.5 text-[11px] font-bold font-['Cairo',sans-serif] text-[#142B5F] dark:text-[#F1F5F9]">
                              {gov.masterDistribution.map((m, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
                                  <span>{m.country}:</span>
                                  <span className="font-mono text-[#0E7C86] dark:text-[#38C6D4]">{m.count}</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] font-bold font-['Cairo',sans-serif] text-[#5C707C] dark:text-[#9BB4C7] pt-0.5">
                              لا توجد مقاعد ماجستير مخصصة في هذه الدورة.
                            </p>
                          )}
                        </div>
                        <p className="text-[10px] font-bold text-[#5C707C] dark:text-[#9BB4C7] pt-1.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20">
                          مقاعد الدراسات العليا مستقلة عن حصة البكالوريوس.
                        </p>
                      </div>

                      <div className="rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs h-full flex flex-col justify-between space-y-2">
                        <div className="space-y-1.5">
                          <h6 className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-1.5 pb-1.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/20 font-['Cairo',sans-serif]">
                            <span className="w-5.5 h-5.5 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-white inline-flex items-center justify-center shrink-0">
                              <Stethoscope className="w-3 h-3 text-white" />
                            </span>
                            <span>توزيع الطب البشري ({gov.medicineTotal} {gov.medicineTotal === 1 ? 'مقعد' : gov.medicineTotal === 2 ? 'مقعدان' : 'مقاعد'}):</span>
                          </h6>
                          {gov.medicineDistribution.length > 0 ? (
                            <div className="flex flex-wrap gap-2 pt-0.5 text-[11px] font-bold font-['Cairo',sans-serif] text-[#142B5F] dark:text-[#F1F5F9]">
                              {gov.medicineDistribution.map((med, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
                                  <span>{med.country}:</span>
                                  <span className="font-mono text-[#0E7C86] dark:text-[#38C6D4]">{med.count}</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] font-bold font-['Cairo',sans-serif] text-[#5C707C] dark:text-[#9BB4C7] pt-0.5">
                              لا توجد مقاعد طب بشري مخصصة في هذه الدورة.
                            </p>
                          )}
                        </div>
                        <p className="text-[10px] font-bold text-[#5C707C] dark:text-[#9BB4C7] pt-1.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20">
                          مقاعد الطب البشري ({gov.medicineTotal}) محسوبة ضمن مقاعد البكالوريوس ({gov.bachelorTotal}).
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
