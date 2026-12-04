import { useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileUp,
  HelpCircle,
  ListOrdered,
  MapPin,
  ShieldCheck,
  Users,
  WalletCards,
} from 'lucide-react';
import type { StudyDestinationGuideSections } from '@manaratak/domain';
import {
  parseCountryTemplateMarkdown,
  type ParsedCountryTemplate,
} from '@manaratak/shared';
import { DestinationCard } from './DestinationCard';

type GuideChange = (updater: (prev: StudyDestinationGuideSections) => StudyDestinationGuideSections) => void;

const inputClass =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#142B5F] focus:ring-2 focus:ring-[#142B5F]/10';
const labelClass = 'block space-y-1 text-xs font-black text-slate-700';

export function CountryIdentityCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const id = guide.countryIdentity ?? {};
  const setField = (key: keyof NonNullable<StudyDestinationGuideSections['countryIdentity']>, value: string) =>
    onChange((prev) => ({
      ...prev,
      templateVersion: prev.templateVersion || 'MANARATAK_COUNTRY_PUBLIC_V2',
      countryIdentity: { ...(prev.countryIdentity ?? {}), [key]: value || undefined },
    }));

  const fields: Array<{
    key: keyof NonNullable<StudyDestinationGuideSections['countryIdentity']>;
    label: [string, string];
    dir?: 'ltr' | 'rtl';
  }> = [
    { key: 'officialNameAr', label: ['الاسم الرسمي بالعربية', 'Official name (AR)'] },
    { key: 'officialNameEn', label: ['الاسم الرسمي بالإنجليزية', 'Official name (EN)'], dir: 'ltr' },
    { key: 'capitalAr', label: ['العاصمة', 'Capital'] },
    { key: 'locationAr', label: ['الموقع / المنطقة', 'Location / Region'] },
    { key: 'currencyLabelAr', label: ['العملة (العرض العام)', 'Currency display label'] },
    { key: 'officialLanguageAr', label: ['اللغة الرسمية', 'Official language'] },
    { key: 'studyLanguageLabelAr', label: ['لغة الدراسة الدولية', 'International study language'] },
    { key: 'lastReviewedLabelAr', label: ['تاريخ المراجعة المعروض', 'Displayed review date'] },
  ];

  return (
    <DestinationCard
      id="country-identity-v2"
      title={isAr ? 'البطاقة التعريفية للدولة (قالب v2)' : 'Country identity card (v2 template)'}
      editor={
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((f) => (
            <label key={f.key} className={labelClass}>
              <span>{f.label[isAr ? 0 : 1]}</span>
              <input
                type="text"
                dir={f.dir}
                value={id[f.key] ?? ''}
                onChange={(e) => setField(f.key, e.target.value)}
                className={inputClass}
              />
            </label>
          ))}
        </div>
      }
    >
      <div className="destination-field-grid">
        {fields.map((f) => (
          <div key={f.key} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[11px] font-bold text-slate-500">{f.label[isAr ? 0 : 1]}</div>
            <div className="mt-1 text-sm font-bold text-slate-800">{id[f.key] || '—'}</div>
          </div>
        ))}
      </div>
    </DestinationCard>
  );
}

export function DegreeTracksCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.degreeTracks ?? { rows: [] };
  const update = (next: NonNullable<StudyDestinationGuideSections['degreeTracks']>) =>
    onChange((prev) => ({ ...prev, degreeTracks: next }));

  return (
    <DestinationCard
      id="degree-tracks-v2"
      title={
        isAr
          ? '1. الدرجات الدراسية ومسارات التعليم (قالب v2)'
          : '1. Degree tracks & education system (v2)'
      }
      editor={
        <div className="space-y-4">
          <label className={labelClass}>
            <span>{isAr ? 'مقدمة الدرجات ونظام التعليم' : 'Degree tracks intro'}</span>
            <textarea
              rows={3}
              value={section.introAr ?? ''}
              onChange={(e) => update({ ...section, introAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <div className="space-y-3">
            <div className="text-xs font-black text-[#142B5F]">
              {isAr ? 'جدول المسارات الدراسية' : 'Degree tracks table'}
            </div>
            {section.rows.map((row, idx) => (
              <div key={idx} className="destination-row-editor grid gap-2 sm:grid-cols-2">
                <label className={labelClass}>
                  <span>{isAr ? 'المسار الدراسي' : 'Track'}</span>
                  <input
                    value={row.track}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) => (i === idx ? { ...r, track: e.target.value } : r)),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>{isAr ? 'المدة المعتادة' : 'Duration'}</span>
                  <input
                    value={row.duration}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) =>
                          i === idx ? { ...r, duration: e.target.value } : r,
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>{isAr ? 'لغة الدراسة / التوجه' : 'Language / Focus'}</span>
                  <input
                    value={row.language}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) =>
                          i === idx ? { ...r, language: e.target.value } : r,
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>{isAr ? 'الرسوم التقريبية / التنبيه' : 'Approx. tuition / note'}</span>
                  <input
                    value={row.tuition}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) =>
                          i === idx ? { ...r, tuition: e.target.value } : r,
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    update({ ...section, rows: section.rows.filter((_, i) => i !== idx) })
                  }
                >
                  {isAr ? 'إزالة المسار' : 'Remove row'}
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                update({
                  ...section,
                  rows: [...section.rows, { track: '', duration: '', language: '', tuition: '' }],
                })
              }
            >
              {isAr ? 'إضافة مسار دراسي' : 'Add degree track'}
            </button>
          </div>
          <label className={labelClass}>
            <span>{isAr ? 'أبرز المجالات الدراسية' : 'Notable academic fields'}</span>
            <textarea
              rows={3}
              value={section.notableFieldsAr ?? ''}
              onChange={(e) => update({ ...section, notableFieldsAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظات إضافية على نظام التعليم' : 'Additional notes'}</span>
            <textarea
              rows={2}
              value={section.extraNotesAr ?? ''}
              onChange={(e) => update({ ...section, extraNotesAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-3">
        {section.introAr && <p>{section.introAr}</p>}
        {section.rows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-2">{isAr ? 'المسار' : 'Track'}</th>
                  <th className="p-2">{isAr ? 'المدة' : 'Duration'}</th>
                  <th className="p-2">{isAr ? 'اللغة' : 'Language'}</th>
                  <th className="p-2">{isAr ? 'الرسوم التقريبية' : 'Tuition'}</th>
                </tr>
              </thead>
              <tbody>
                {section.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="p-2 font-bold">{r.track}</td>
                    <td className="p-2">{r.duration}</td>
                    <td className="p-2">{r.language}</td>
                    <td className="p-2">{r.tuition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="destination-muted">{isAr ? 'لم تُضف مسارات دراسية بعد.' : 'No degree tracks recorded.'}</p>
        )}
        {section.notableFieldsAr && (
          <p className="rounded-xl bg-slate-50 p-3 text-xs">
            <strong>{isAr ? 'أبرز المجالات الدراسية: ' : 'Notable fields: '}</strong>
            {section.notableFieldsAr}
          </p>
        )}
        {section.extraNotesAr && <p className="text-xs text-slate-600">{section.extraNotesAr}</p>}
      </div>
    </DestinationCard>
  );
}

export function AdmissionDetailsCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.admissionDetails ?? { documentsAr: [] };
  const update = (next: NonNullable<StudyDestinationGuideSections['admissionDetails']>) =>
    onChange((prev) => ({ ...prev, admissionDetails: next }));

  return (
    <DestinationCard
      id="admission-details-v2"
      title={isAr ? '2. تفاصيل القبول ومواعيده (قالب v2)' : '2. Admission guidance & deadlines (v2)'}
      editor={
        <div className="space-y-3">
          <label className={labelClass}>
            <span>{isAr ? 'مقدمة القبول وشروط الدرجات' : 'Admission overview'}</span>
            <textarea
              rows={3}
              value={section.introAr ?? ''}
              onChange={(e) => update({ ...section, introAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'مواعيد القبول والتقديم' : 'Admission deadlines note'}</span>
            <textarea
              rows={3}
              value={section.deadlinesNoteAr ?? ''}
              onChange={(e) => update({ ...section, deadlinesNoteAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظات إضافية على القبول' : 'Extra admission notes'}</span>
            <textarea
              rows={3}
              value={section.extraNotesAr ?? ''}
              onChange={(e) => update({ ...section, extraNotesAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-2">
        {section.introAr ? (
          <p>{section.introAr}</p>
        ) : (
          <p className="destination-muted">{isAr ? 'لا توجد مقدمة قبول مسجلة.' : 'No admission intro.'}</p>
        )}
        {section.deadlinesNoteAr && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{section.deadlinesNoteAr}</p>
        )}
        {section.extraNotesAr && <p className="text-xs text-slate-600">{section.extraNotesAr}</p>}
      </div>
    </DestinationCard>
  );
}

export function TuitionByFieldCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.tuitionByField ?? { rows: [] };
  const update = (next: NonNullable<StudyDestinationGuideSections['tuitionByField']>) =>
    onChange((prev) => ({ ...prev, tuitionByField: next }));

  return (
    <DestinationCard
      id="tuition-by-field-v2"
      title={isAr ? '3. الرسوم الدراسية حسب المجالات (قالب v2)' : '3. Tuition fees by field (v2)'}
      editor={
        <div className="space-y-3">
          <label className={labelClass}>
            <span>{isAr ? 'مقدمة وتنويه الرسوم الدراسية' : 'Tuition intro'}</span>
            <textarea
              rows={3}
              value={section.introAr ?? ''}
              onChange={(e) => update({ ...section, introAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'عنوان عمود التكلفة (مع العملة)' : 'Cost column header'}</span>
            <input
              value={section.currencyHeaderAr ?? ''}
              onChange={(e) => update({ ...section, currencyHeaderAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <div className="space-y-2">
            {section.rows.map((row, idx) => (
              <div key={idx} className="destination-row-editor grid gap-2 sm:grid-cols-3">
                <label className={labelClass}>
                  <span>{isAr ? 'المجال الدراسي' : 'Field'}</span>
                  <input
                    value={row.field}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) => (i === idx ? { ...r, field: e.target.value } : r)),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>{isAr ? 'التكلفة السنوية التقريبية' : 'Annual cost'}</span>
                  <input
                    value={row.cost}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) => (i === idx ? { ...r, cost: e.target.value } : r)),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>{isAr ? 'ملاحظة (اختياري)' : 'Note (optional)'}</span>
                  <input
                    value={row.note ?? ''}
                    onChange={(e) =>
                      update({
                        ...section,
                        rows: section.rows.map((r, i) =>
                          i === idx ? { ...r, note: e.target.value || undefined } : r,
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => update({ ...section, rows: section.rows.filter((_, i) => i !== idx) })}
                >
                  {isAr ? 'إزالة المجال' : 'Remove'}
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                update({ ...section, rows: [...section.rows, { field: '', cost: '' }] })
              }
            >
              {isAr ? 'إضافة مجال دراسي' : 'Add field row'}
            </button>
          </div>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظة ختامية / أمثلة إضافية' : 'Footer notes'}</span>
            <textarea
              rows={3}
              value={section.footerNoteAr ?? ''}
              onChange={(e) => update({ ...section, footerNoteAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-3">
        {section.introAr && <p>{section.introAr}</p>}
        {section.rows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-2">{isAr ? 'المجال الدراسي' : 'Field'}</th>
                  <th className="p-2">{section.currencyHeaderAr || (isAr ? 'التكلفة التقريبية' : 'Approx. cost')}</th>
                </tr>
              </thead>
              <tbody>
                {section.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="p-2 font-bold">{r.field}</td>
                    <td className="p-2">
                      {r.cost}
                      {r.note ? ` — ${r.note}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="destination-muted">{isAr ? 'لم تُضف رسوم المجالات بعد.' : 'No field tuition recorded.'}</p>
        )}
        {section.footerNoteAr && <p className="text-xs text-slate-600">{section.footerNoteAr}</p>}
      </div>
    </DestinationCard>
  );
}

export function LivingBudgetNotesCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.livingBudget ?? { rows: [] };
  const update = (next: NonNullable<StudyDestinationGuideSections['livingBudget']>) =>
    onChange((prev) => ({ ...prev, livingBudget: next }));

  return (
    <DestinationCard
      id="living-budget-notes-v2"
      title={isAr ? '4. مقدمة وملاحظات الميزانية المعيشية (قالب v2)' : '4. Living budget intro & notes (v2)'}
      editor={
        <div className="space-y-3">
          <label className={labelClass}>
            <span>{isAr ? 'مقدمة تكاليف المعيشة والسكن' : 'Living budget intro'}</span>
            <textarea
              rows={3}
              value={section.introAr ?? ''}
              onChange={(e) => update({ ...section, introAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظات المدن الأعلى تكلفة وميزانية البداية' : 'Higher-cost cities & startup note'}</span>
            <textarea
              rows={3}
              value={section.footerNoteAr ?? ''}
              onChange={(e) => update({ ...section, footerNoteAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-2">
        {section.introAr && <p>{section.introAr}</p>}
        {section.footerNoteAr && (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{section.footerNoteAr}</p>
        )}
        {!section.introAr && !section.footerNoteAr && (
          <p className="destination-muted">{isAr ? 'لا توجد ملاحظات إضافية للميزانية.' : 'No living budget notes.'}</p>
        )}
      </div>
    </DestinationCard>
  );
}

export function VisaExtraNotesCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.visaDetails ?? {};
  return (
    <DestinationCard
      id="visa-extra-notes-v2"
      title={isAr ? '7. تفاصيل وإيضاحات إضافية للتأشيرة والإقامة (قالب v2)' : '7. Additional visa & residence details (v2)'}
      editor={
        <label className={labelClass}>
          <span>{isAr ? 'تفاصيل إضافية (مثل ما بعد الوصول أو إيضاحات الجنسيات)' : 'Additional visa details'}</span>
          <textarea
            rows={5}
            value={section.extraNotesAr ?? ''}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                visaDetails: { ...(prev.visaDetails ?? {}), extraNotesAr: e.target.value || undefined },
              }))
            }
            className={inputClass}
          />
        </label>
      }
    >
      {section.extraNotesAr ? (
        <p className="whitespace-pre-wrap">{section.extraNotesAr}</p>
      ) : (
        <p className="destination-muted">{isAr ? 'لا توجد تفاصيل إضافية للتأشيرة.' : 'No additional visa notes.'}</p>
      )}
    </DestinationCard>
  );
}

export function StudentCitiesGuideCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const cities = guide.studentCities ?? [];
  const setCities = (next: NonNullable<StudyDestinationGuideSections['studentCities']>) =>
    onChange((prev) => ({ ...prev, studentCities: next }));

  return (
    <DestinationCard
      id="student-cities-v2"
      title={isAr ? '8. خمس مدن طلابية بارزة (قالب v2)' : '8. Five notable student cities (v2)'}
      editor={
        <div className="space-y-3">
          {cities.map((city, idx) => (
            <div key={idx} className="destination-row-editor space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className={labelClass}>
                  <span>{isAr ? 'اسم المدينة' : 'City name'}</span>
                  <input
                    value={city.nameAr}
                    onChange={(e) =>
                      setCities(cities.map((c, i) => (i === idx ? { ...c, nameAr: e.target.value } : c)))
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  <span>{isAr ? 'الإقليم / الولاية / البلدية' : 'Region / Province'}</span>
                  <input
                    value={city.regionAr ?? ''}
                    onChange={(e) =>
                      setCities(
                        cities.map((c, i) =>
                          i === idx ? { ...c, regionAr: e.target.value || undefined } : c,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                </label>
              </div>
              <label className={labelClass}>
                <span>{isAr ? 'وصف المدينة والجامعات والمعيشة' : 'City description'}</span>
                <textarea
                  rows={3}
                  value={city.summaryAr}
                  onChange={(e) =>
                    setCities(cities.map((c, i) => (i === idx ? { ...c, summaryAr: e.target.value } : c)))
                  }
                  className={inputClass}
                />
              </label>
              <button type="button" onClick={() => setCities(cities.filter((_, i) => i !== idx))}>
                {isAr ? 'إزالة المدينة' : 'Remove city'}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setCities([...cities, { nameAr: '', regionAr: '', summaryAr: '' }])}
          >
            {isAr ? 'إضافة مدينة طلابية' : 'Add student city'}
          </button>
        </div>
      }
    >
      {cities.length > 0 ? (
        <div className="grid gap-2.5 md:grid-cols-2">
          {cities.map((c, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 font-extrabold text-[#142B5F]">
                <MapPin className="h-4 w-4 text-[#0E7C86]" />
                <span>{c.nameAr}</span>
                {c.regionAr && <span className="text-xs font-semibold text-slate-500">— {c.regionAr}</span>}
              </div>
              <p className="mt-1.5 text-xs text-slate-700">{c.summaryAr}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="destination-muted">{isAr ? 'لم تُضف المدن الطلابية التفصيلية بعد.' : 'No student cities recorded.'}</p>
      )}
    </DestinationCard>
  );
}

export function StudentLifeAndWorkCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.studentLifeAndWork ?? {};
  const update = (next: NonNullable<StudyDestinationGuideSections['studentLifeAndWork']>) =>
    onChange((prev) => ({ ...prev, studentLifeAndWork: next }));

  return (
    <DestinationCard
      id="student-life-work-v2"
      title={isAr ? '9. الحياة الطلابية والعمل أثناء الدراسة (قالب v2)' : '9. Student life & work rules (v2)'}
      editor={
        <div className="space-y-3">
          <label className={labelClass}>
            <span>{isAr ? 'ملخص الحياة الطلابية والخدمات' : 'Student life summary'}</span>
            <textarea
              rows={3}
              value={section.lifeSummaryAr ?? ''}
              onChange={(e) => update({ ...section, lifeSummaryAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'ضوابط العمل والتدريب أثناء الدراسة' : 'Work & internship rules'}</span>
            <textarea
              rows={3}
              value={section.workRulesAr ?? ''}
              onChange={(e) => update({ ...section, workRulesAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظات إضافية' : 'Extra notes'}</span>
            <textarea
              rows={2}
              value={section.extraNotesAr ?? ''}
              onChange={(e) => update({ ...section, extraNotesAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-2">
        {section.lifeSummaryAr && <p>{section.lifeSummaryAr}</p>}
        {section.workRulesAr && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <strong>{isAr ? 'العمل والتدريب: ' : 'Work rules: '}</strong>
            {section.workRulesAr}
          </div>
        )}
        {section.extraNotesAr && <p className="text-xs text-slate-600">{section.extraNotesAr}</p>}
        {!section.lifeSummaryAr && !section.workRulesAr && (
          <p className="destination-muted">{isAr ? 'لم تُسجل تفاصيل الحياة والعمل بعد.' : 'No details recorded.'}</p>
        )}
      </div>
    </DestinationCard>
  );
}

export function RecognitionAndPostGradCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.recognitionAndPostGrad ?? {};
  const update = (next: NonNullable<StudyDestinationGuideSections['recognitionAndPostGrad']>) =>
    onChange((prev) => ({ ...prev, recognitionAndPostGrad: next }));

  return (
    <DestinationCard
      id="recognition-postgrad-v2"
      title={isAr ? '10. الاعتراف بالشهادات وما بعد التخرج (قالب v2)' : '10. Degree recognition & post-graduation (v2)'}
      editor={
        <div className="space-y-3">
          <label className={labelClass}>
            <span>{isAr ? 'الاعتراف بالشهادات والمعادلة (CHSI / MQA / وزارات التعليم)' : 'Degree recognition & equivalency'}</span>
            <textarea
              rows={4}
              value={section.recognitionAr ?? ''}
              onChange={(e) => update({ ...section, recognitionAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span>{isAr ? 'العمل والإقامة بعد التخرج' : 'Post-graduation work & residency'}</span>
            <textarea
              rows={3}
              value={section.postGradWorkAr ?? ''}
              onChange={(e) => update({ ...section, postGradWorkAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-2">
        {section.recognitionAr && <p className="whitespace-pre-wrap">{section.recognitionAr}</p>}
        {section.postGradWorkAr && (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">{section.postGradWorkAr}</div>
        )}
        {!section.recognitionAr && !section.postGradWorkAr && (
          <p className="destination-muted">{isAr ? 'لم تُسجل تفاصيل الاعتراف وما بعد التخرج بعد.' : 'No recognition details recorded.'}</p>
        )}
      </div>
    </DestinationCard>
  );
}

export function ApplicationRoadmapCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const section = guide.applicationRoadmap ?? { steps: [] };
  const update = (next: NonNullable<StudyDestinationGuideSections['applicationRoadmap']>) =>
    onChange((prev) => ({ ...prev, applicationRoadmap: next }));

  return (
    <DestinationCard
      id="application-roadmap-v2"
      title={isAr ? '11. خطوات ومواعيد التقديم (قالب v2)' : '11. Application steps & timeline (v2)'}
      editor={
        <div className="space-y-3">
          {section.steps.map((step, idx) => (
            <div key={idx} className="destination-row-editor space-y-2">
              <div className="grid gap-2 sm:grid-cols-4">
                <label className={labelClass}>
                  <span>{isAr ? 'الرقم' : '#'}</span>
                  <input
                    type="number"
                    min={1}
                    value={step.stepNumber}
                    onChange={(e) =>
                      update({
                        ...section,
                        steps: section.steps.map((s, i) =>
                          i === idx ? { ...s, stepNumber: Number(e.target.value) || idx + 1 } : s,
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={`${labelClass} sm:col-span-3`}>
                  <span>{isAr ? 'عنوان الخطوة' : 'Step title'}</span>
                  <input
                    value={step.titleAr}
                    onChange={(e) =>
                      update({
                        ...section,
                        steps: section.steps.map((s, i) =>
                          i === idx ? { ...s, titleAr: e.target.value } : s,
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </label>
              </div>
              <label className={labelClass}>
                <span>{isAr ? 'الشرح التفصيلي' : 'Details'}</span>
                <textarea
                  rows={2}
                  value={step.detailAr}
                  onChange={(e) =>
                    update({
                      ...section,
                      steps: section.steps.map((s, i) =>
                        i === idx ? { ...s, detailAr: e.target.value } : s,
                      ),
                    })
                  }
                  className={inputClass}
                />
              </label>
              <button
                type="button"
                onClick={() => update({ ...section, steps: section.steps.filter((_, i) => i !== idx) })}
              >
                {isAr ? 'إزالة الخطوة' : 'Remove step'}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              update({
                ...section,
                steps: [
                  ...section.steps,
                  { stepNumber: section.steps.length + 1, titleAr: '', detailAr: '' },
                ],
              })
            }
          >
            {isAr ? 'إضافة خطوة تقديم' : 'Add step'}
          </button>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظة المواعيد والتخطيط المالي' : 'Timeline & planning note'}</span>
            <textarea
              rows={2}
              value={section.timelineNoteAr ?? ''}
              onChange={(e) => update({ ...section, timelineNoteAr: e.target.value || undefined })}
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-2">
        {section.steps.length > 0 ? (
          <ol className="space-y-1.5">
            {section.steps.map((step, i) => (
              <li key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <strong className="text-[#142B5F]">
                  {step.stepNumber}. {step.titleAr}:{' '}
                </strong>
                <span>{step.detailAr}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="destination-muted">{isAr ? 'لم تُضف خطوات التقديم بعد.' : 'No application steps recorded.'}</p>
        )}
        {section.timelineNoteAr && <p className="text-xs text-slate-600">{section.timelineNoteAr}</p>}
      </div>
    </DestinationCard>
  );
}

export function FaqGuideCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const items = guide.faqItems ?? [];
  const setItems = (next: NonNullable<StudyDestinationGuideSections['faqItems']>) =>
    onChange((prev) => ({ ...prev, faqItems: next }));

  return (
    <DestinationCard
      id="faq-guide-v2"
      title={isAr ? '12أ. الأسئلة الشائعة (قالب v2)' : '12a. Frequently asked questions (v2)'}
      editor={
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={idx} className="destination-row-editor space-y-2">
              <label className={labelClass}>
                <span>{isAr ? 'السؤال' : 'Question'}</span>
                <input
                  value={item.questionAr}
                  onChange={(e) =>
                    setItems(items.map((q, i) => (i === idx ? { ...q, questionAr: e.target.value } : q)))
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                <span>{isAr ? 'الإجابة' : 'Answer'}</span>
                <textarea
                  rows={2}
                  value={item.answerAr}
                  onChange={(e) =>
                    setItems(items.map((q, i) => (i === idx ? { ...q, answerAr: e.target.value } : q)))
                  }
                  className={inputClass}
                />
              </label>
              <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))}>
                {isAr ? 'إزالة السؤال' : 'Remove FAQ'}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setItems([...items, { questionAr: '', answerAr: '' }])}
          >
            {isAr ? 'إضافة سؤال شائع' : 'Add FAQ item'}
          </button>
        </div>
      }
    >
      {items.length > 0 ? (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-extrabold text-[#142B5F]">{item.questionAr}</div>
              <p className="mt-1 text-slate-700">{item.answerAr}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="destination-muted">{isAr ? 'لا توجد أسئلة شائعة مسجلة.' : 'No FAQ items recorded.'}</p>
      )}
    </DestinationCard>
  );
}

export function OfficialSourceGroupsCard({
  guide,
  onChange,
  isAr,
}: {
  guide: StudyDestinationGuideSections;
  onChange: GuideChange;
  isAr: boolean;
}) {
  const groups = guide.officialSourceGroups ?? [];
  const setGroups = (next: NonNullable<StudyDestinationGuideSections['officialSourceGroups']>) =>
    onChange((prev) => ({ ...prev, officialSourceGroups: next }));

  return (
    <DestinationCard
      id="official-source-groups-v2"
      title={isAr ? '12ب. مجموعات المصادر الرسمية وتنبيه المراجعة (قالب v2)' : '12b. Grouped official sources (v2)'}
      editor={
        <div className="space-y-4">
          {groups.map((group, gIdx) => (
            <div key={gIdx} className="destination-row-editor space-y-2">
              <label className={labelClass}>
                <span>{isAr ? 'اسم المجموعة (مثل: القبول والبرامج، المنح، التأشيرة)' : 'Group category'}</span>
                <input
                  value={group.categoryAr}
                  onChange={(e) =>
                    setGroups(
                      groups.map((g, i) => (i === gIdx ? { ...g, categoryAr: e.target.value } : g)),
                    )
                  }
                  className={inputClass}
                />
              </label>
              <div className="space-y-2 ps-2">
                {group.links.map((link, lIdx) => (
                  <div key={lIdx} className="grid gap-2 sm:grid-cols-2">
                    <input
                      placeholder={isAr ? 'اسم المصدر' : 'Source label'}
                      value={link.labelAr}
                      onChange={(e) =>
                        setGroups(
                          groups.map((g, i) =>
                            i === gIdx
                              ? {
                                  ...g,
                                  links: g.links.map((l, j) =>
                                    j === lIdx ? { ...l, labelAr: e.target.value } : l,
                                  ),
                                }
                              : g,
                          ),
                        )
                      }
                      className={inputClass}
                    />
                    <div className="flex gap-1.5">
                      <input
                        dir="ltr"
                        placeholder="https://..."
                        value={link.url}
                        onChange={(e) =>
                          setGroups(
                            groups.map((g, i) =>
                              i === gIdx
                                ? {
                                    ...g,
                                    links: g.links.map((l, j) =>
                                      j === lIdx ? { ...l, url: e.target.value } : l,
                                    ),
                                  }
                                : g,
                            ),
                          )
                        }
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setGroups(
                            groups.map((g, i) =>
                              i === gIdx
                                ? { ...g, links: g.links.filter((_, j) => j !== lIdx) }
                                : g,
                            ),
                          )
                        }
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setGroups(
                      groups.map((g, i) =>
                        i === gIdx ? { ...g, links: [...g.links, { labelAr: '', url: '' }] } : g,
                      ),
                    )
                  }
                >
                  {isAr ? 'إضافة رابط في المجموعة' : 'Add link'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setGroups(groups.filter((_, i) => i !== gIdx))}
              >
                {isAr ? 'إزالة المجموعة' : 'Remove group'}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setGroups([...groups, { categoryAr: '', links: [] }])}
          >
            {isAr ? 'إضافة مجموعة مصادر' : 'Add source group'}
          </button>
          <label className={labelClass}>
            <span>{isAr ? 'ملاحظة آخر مراجعة / ضبط الجودة' : 'Last reviewed note'}</span>
            <input
              value={guide.lastReviewedNoteAr ?? ''}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, lastReviewedNoteAr: e.target.value || undefined }))
              }
              className={inputClass}
            />
          </label>
        </div>
      }
    >
      <div className="space-y-2.5">
        {groups.length > 0 ? (
          groups.map((g, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-extrabold text-[#142B5F]">{g.categoryAr}</div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {g.links.map((l, j) => (
                  <a
                    key={j}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-[#0E7C86]"
                  >
                    <span>{l.labelAr}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </div>
          ))
        ) : (
          <p className="destination-muted">{isAr ? 'لا توجد مجموعات مصادر مصنفة.' : 'No grouped sources.'}</p>
        )}
        {guide.lastReviewedNoteAr && <p className="text-xs font-bold text-slate-600">{guide.lastReviewedNoteAr}</p>}
      </div>
    </DestinationCard>
  );
}

export function MarkdownTemplateImportBanner({
  countryIso2,
  canEdit,
  isAr,
  onApplyParsed,
}: {
  countryIso2: string;
  canEdit: boolean;
  isAr: boolean;
  onApplyParsed: (parsed: ParsedCountryTemplate) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedCountryTemplate | null>(null);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setParseError(null);
    try {
      const content = await file.text();
      const result = parseCountryTemplateMarkdown(content);
      setParsed(result);
      setFileName(file.name);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'PARSE_FAILED');
    }
  };

  const isoMismatch = parsed?.iso2 && parsed.iso2.toUpperCase() !== countryIso2.toUpperCase();

  return (
    <section className="destination-content-card border-[#0E7C86]/30 bg-gradient-to-l from-[#F6F8FA] to-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <FileUp className="mt-0.5 h-5 w-5 text-[#0E7C86]" />
          <div>
            <h3 className="font-extrabold text-[#142B5F]">
              {isAr
                ? 'استيراد قالب الدولة الرسمي (Markdown v2)'
                : 'Import official country template (Markdown v2)'}
            </h3>
            <p className="text-xs text-slate-600">
              {isAr
                ? 'ارفع ملف الدولة المعتمد (.md) ليتم تعبئة جميع الأقسام الـ 12 تلقائيًا دون نقص (الدرجات، القبول، الرسوم، المعيشة، التأشيرة، المدن الخمس، الحياة والعمل، الاعتراف، خطوات التقديم، الأسئلة الشائعة، والمصادر الرسمية). أما المنح والجامعات فتُربط تلقائيًا من قاعدة البيانات.'
                : 'Upload an official .md country guide to populate all 12 sections automatically. Scholarships and universities stay dynamically linked from the database.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,.txt"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] px-3.5 py-2 text-xs font-extrabold text-white"
          >
            <FileUp className="h-4 w-4 text-[#F2CD78]" />
            <span>{isAr ? 'اختر ملف الدولة (.md)' : 'Choose .md file'}</span>
          </button>
        </div>
      </div>

      {parseError && <p className="text-xs font-bold text-red-700">{parseError}</p>}

      {parsed && (
        <div className="space-y-3 rounded-xl border border-[#0E7C86]/25 bg-white p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#142B5F]">
              {isAr ? `تم تحليل الملف: ${fileName}` : `Parsed: ${fileName}`}
              {parsed.countryNameAr ? ` — ${parsed.countryNameAr}` : ''}
              {parsed.iso2 ? ` (${parsed.iso2})` : ''}
            </div>
            {isoMismatch && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-900">
                {isAr
                  ? `تنبيه: رمز الملف (${parsed.iso2}) يختلف عن الدولة المفتوحة (${countryIso2})`
                  : `Warning: file ISO2 (${parsed.iso2}) differs from current (${countryIso2})`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-700 sm:grid-cols-4">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <BookOpen className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.guideSections.degreeTracks?.rows.length ?? 0} {isAr ? 'مسارات دراسية' : 'degree tracks'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <WalletCards className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.guideSections.tuitionByField?.rows.length ?? 0} {isAr ? 'رسوم مجالات' : 'tuition rows'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <MapPin className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.guideSections.studentCities?.length ?? 0} {isAr ? 'مدن طلابية' : 'student cities'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <ListOrdered className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.guideSections.applicationRoadmap?.steps.length ?? 0} {isAr ? 'خطوات تقديم' : 'steps'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <HelpCircle className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.guideSections.faqItems?.length ?? 0} {isAr ? 'أسئلة شائعة' : 'FAQs'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.officialLinks.length} {isAr ? 'مصادر رسمية' : 'official links'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <Users className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.admissionHighlightsAr.length} {isAr ? 'متطلبات قبول' : 'admission items'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 p-2">
              <Compass className="h-3.5 w-3.5 text-[#0E7C86]" />
              {parsed.reviewedAt || '—'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onApplyParsed(parsed);
                setParsed(null);
                setFileName('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E7C86] px-4 py-2 text-xs font-extrabold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {isAr
                  ? 'تطبيق البيانات على جميع الأقسام الآن'
                  : 'Apply extracted data to all sections'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setParsed(null);
                setFileName('');
              }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export const GuideSectionIconMap = {
  Building2,
};
