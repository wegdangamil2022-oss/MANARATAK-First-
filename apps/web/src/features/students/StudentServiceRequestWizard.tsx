import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  FileCheck2,
  FileText,
  GraduationCap,
  Loader2,
  Plane,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ApiClient as LiveApiClient,
  type PublicServiceCatalogItemDto,
  type StudentServiceRequestDto,
} from '../../api/client';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import { PreviewStudentApiClient } from './studentWorkspacePreviewApi';
import {
  SERVICE_SECTORS,
  UNIFIED_SERVICES_CATALOG,
  findUnifiedServiceByKey,
  getDepartmentsBySector,
  getRelatedUnifiedServices,
  getServicesBySector,
} from '../public-template/data/services';
import type { Service, ServiceAudience } from '../public-template/types';
import { StudentDocumentUpload } from './StudentDocumentUpload';
import { SummarySectionCard, type AcademicProfileDraft } from './StudentExpandedSections';

const ActiveApi = isLiveStudentAccountEnabled() ? LiveApiClient : PreviewStudentApiClient;

export interface ServiceWizardSourceContext {
  title: string;
  slug?: string;
  opportunityId?: string;
  cycleId?: string;
  opportunityKind?: 'SCHOLARSHIP' | 'UNIVERSITY_ADMISSION' | 'EXCHANGE' | 'FELLOWSHIP';
  kind: 'SCHOLARSHIP' | 'OPPORTUNITY' | 'SERVICE';
}

type SmartDocListItem = Awaited<ReturnType<typeof LiveApiClient.listMySmartDocuments>>[number];

type CreatedServiceRequestResult = StudentServiceRequestDto & {
  receiptMessageSent?: boolean;
  receiptMessageError?: string | null;
  v9ExtensionsAttached?: boolean;
  v9ExtensionsError?: string | null;
  draftDeleted?: boolean;
  subItems?: unknown[];
  applicationLink?: unknown;
  requirementReviews?: unknown[];
};

function makeWizardIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `srv-req-${crypto.randomUUID()}`;
  }
  return `srv-req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function StudentServiceRequestWizard({
  studentDisplayName,
  studentEmail,
  studentPhone,
  academicProfile,
  initialServiceKey,
  sourceContext,
  onClearSourceContext,
  onEditAcademicProfile,
  onEditAccountProfile,
  onCreated,
}: {
  studentDisplayName?: string;
  studentEmail?: string;
  studentPhone?: string | null;
  academicProfile?: Partial<AcademicProfileDraft> | null;
  initialServiceKey?: string | null;
  sourceContext?: ServiceWizardSourceContext | null;
  onClearSourceContext?: () => void;
  onEditAcademicProfile?: () => void;
  onEditAccountProfile?: () => void;
  onCreated?: (created: StudentServiceRequestDto, goToMessages: boolean) => void;
}) {
  const preselectedService = useMemo(() => {
    if (initialServiceKey) return findUnifiedServiceByKey(initialServiceKey) ?? null;
    if (sourceContext?.kind === 'SCHOLARSHIP') {
      return (
        UNIFIED_SERVICES_CATALOG.find((s) => s.code === 'SCH-01' || s.departmentId === 'SCH') ??
        UNIFIED_SERVICES_CATALOG[0]
      );
    }
    return null;
  }, [initialServiceKey, sourceContext]);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(() => (preselectedService ? 2 : 1));
  const [sector, setSector] = useState<ServiceAudience>(
    preselectedService?.audience ?? 'student',
  );
  const [departmentId, setDepartmentId] = useState<string>(
    preselectedService?.departmentId ?? '',
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const [selectedService, setSelectedService] = useState<Service | null>(preselectedService);

  // Server-side drafts (Clause 7.2)
  const [drafts, setDrafts] = useState<
    Array<{
      id: string;
      serviceKey: string | null;
      sourceType: string | null;
      sourceId: string | null;
      step: number;
      payload: Record<string, unknown>;
      updatedAt: string | null;
    }>
  >([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);

  // Step 2: Service-specific fields + official server schema & scholarship cycle selection
  const [serverService, setServerService] = useState<
    (PublicServiceCatalogItemDto & { id?: string; managedApplication?: boolean }) | null
  >(null);
  const [schemaValues, setSchemaValues] = useState<Record<string, string | number | boolean>>({});
  const [availableCycles, setAvailableCycles] = useState<
    Array<{ id: string; cycleKey: string; closesAt: string | null }>
  >([]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>(sourceContext?.cycleId || '');
  const [targetDestination, setTargetDestination] = useState(
    sourceContext?.title || academicProfile?.preferredCountries || '',
  );
  const [phoneContact, setPhoneContact] = useState(studentPhone || '');
  const [serviceNotes, setServiceNotes] = useState('');

  // Step 3: Real Smart Documents (explicit per-requirement binding + optional supporting docs) & Add-ons
  const [smartDocs, setSmartDocs] = useState<SmartDocListItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [requirementDocMap, setRequirementDocMap] = useState<
    Record<string, { documentId: string; assetId: string | null }>
  >({});
  const [extraDocIds, setExtraDocIds] = useState<string[]>([]);
  const [selectedAddOnSlugs, setSelectedAddOnSlugs] = useState<string[]>([]);

  // Step 4: Consent & stable idempotent submission with honest partial-failure recovery
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<CreatedServiceRequestResult | null>(null);
  const submitIdemKeyRef = useRef<string>(makeWizardIdempotencyKey());

  useEffect(() => {
    if (studentPhone && !phoneContact) {
      setPhoneContact(studentPhone);
    }
  }, [studentPhone, phoneContact]);

  useEffect(() => {
    if (sourceContext?.cycleId) {
      setSelectedCycleId(sourceContext.cycleId);
    }
    if (sourceContext?.title && !targetDestination) {
      setTargetDestination(sourceContext.title);
    }
  }, [sourceContext, targetDestination]);

  // Fetch canonical published server service schema & managedApplication flag when live
  useEffect(() => {
    if (!selectedService || !isLiveStudentAccountEnabled()) {
      setServerService(null);
      return;
    }
    let active = true;
    const key = selectedService.slug || selectedService.ownerId || selectedService.id;
    LiveApiClient.getServiceBySlug(key, 'ar')
      .then((dto) => {
        if (active) setServerService(dto as PublicServiceCatalogItemDto & { id?: string; managedApplication?: boolean });
      })
      .catch(() => {
        if (active) setServerService(null);
      });
    return () => {
      active = false;
    };
  }, [selectedService]);

  // Fetch official OPEN scholarship application cycles ONLY for SCHOLARSHIP opportunities
  useEffect(() => {
    const oppId = sourceContext?.opportunityId;
    const isScholarshipOpp =
      sourceContext?.opportunityKind === 'SCHOLARSHIP' ||
      (!sourceContext?.opportunityKind && sourceContext?.kind === 'SCHOLARSHIP');
    if (!oppId || !isScholarshipOpp) {
      setAvailableCycles([]);
      return;
    }
    let active = true;
    ActiveApi.getScholarshipApplicationCycles(oppId)
      .then((res) => {
        if (!active) return;
        const nowMs = Date.now();
        const openCycles = (res?.cycles ?? []).filter((c) => {
          if (!c.closesAt) return true;
          const closesMs = new Date(c.closesAt).getTime();
          return Number.isFinite(closesMs) && closesMs > nowMs;
        });
        setAvailableCycles(openCycles);
        setSelectedCycleId((prev) => {
          if (prev && openCycles.some((c) => c.id === prev)) return prev;
          return openCycles[0]?.id || '';
        });
      })
      .catch(() => {
        if (active) setAvailableCycles([]);
      });
    return () => {
      active = false;
    };
  }, [sourceContext?.opportunityId, sourceContext?.kind, sourceContext?.opportunityKind, sourceContext?.cycleId]);

  useEffect(() => {
    let active = true;
    void ActiveApi.listMyServiceDrafts()
      .then((list) => {
        if (active) setDrafts(list ?? []);
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setVisibleCount(24);
  }, [sector, departmentId, searchTerm]);

  useEffect(() => {
    if (preselectedService) {
      setSelectedService(preselectedService);
      setSector(preselectedService.audience);
      setDepartmentId(preselectedService.departmentId || '');
      setStep(2);
    }
  }, [preselectedService]);

  useEffect(() => {
    if (step !== 3) return;
    let active = true;
    setLoadingDocs(true);
    ActiveApi.listMySmartDocuments()
      .then((list) => {
        if (!active) return;
        setSmartDocs((list ?? []).filter((d) => d.isActiveVersion));
      })
      .catch(() => {
        if (active) setSmartDocs([]);
      })
      .finally(() => {
        if (active) setLoadingDocs(false);
      });
    return () => {
      active = false;
    };
  }, [step]);

  const departments = useMemo(() => getDepartmentsBySector(sector), [sector]);

  const filteredServices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const pool = q ? UNIFIED_SERVICES_CATALOG : getServicesBySector(sector);
    return pool.filter((svc) => {
      if (!q && departmentId && svc.departmentId !== departmentId) return false;
      if (!q) return true;
      return (
        svc.title.toLowerCase().includes(q) ||
        svc.shortDescription.toLowerCase().includes(q) ||
        (svc.code?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sector, departmentId, searchTerm]);

  const relatedAddOns = useMemo(
    () => (selectedService ? getRelatedUnifiedServices(selectedService).slice(0, 3) : []),
    [selectedService],
  );

  const catalogRequirements = useMemo(() => {
    const serverReqs = serverService?.requiredInputsOrDocuments ?? [];
    const baseReqs = serverReqs.length > 0 ? serverReqs : selectedService?.requirements ?? [];
    return baseReqs.map((label, idx) => ({
      key: `req_${idx + 1}`,
      label,
      source: (sourceContext?.kind === 'SCHOLARSHIP' ? 'OFFICIAL_SOURCE' : 'SERVICE') as
        | 'OFFICIAL_SOURCE'
        | 'SERVICE',
      required: true,
    }));
  }, [serverService?.requiredInputsOrDocuments, selectedService?.requirements, sourceContext?.kind]);

  const totalAttachedDocsCount = useMemo(() => {
    const ids = new Set<string>();
    for (const binding of Object.values(requirementDocMap)) {
      if (binding?.documentId) ids.add(binding.documentId);
    }
    for (const id of extraDocIds) {
      if (id) ids.add(id);
    }
    return ids.size;
  }, [requirementDocMap, extraDocIds]);

  const toggleExtraDoc = (docId: string) => {
    setExtraDocIds((prev) =>
      prev.includes(docId) ? prev.filter((x) => x !== docId) : [...prev, docId],
    );
  };

  const toggleAddOn = (slug: string) => {
    setSelectedAddOnSlugs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug],
    );
  };

  const handleSaveDraft = async () => {
    if (savingDraft) return;
    setSavingDraft(true);
    setDraftNotice(null);
    try {
      const saved = await ActiveApi.saveMyServiceDraft({
        id: activeDraftId ?? undefined,
        serviceKey: selectedService?.slug ?? selectedService?.code ?? null,
        sourceType: sourceContext?.kind ?? null,
        sourceId: sourceContext?.opportunityId ?? sourceContext?.slug ?? null,
        step,
        payload: {
          targetDestination,
          phoneContact,
          serviceNotes,
          selectedCycleId,
          schemaValues,
          requirementDocMap,
          extraDocIds,
          selectedAddOnSlugs,
          serviceTitle: selectedService?.title ?? null,
        },
      });
      if (saved?.id) {
        setActiveDraftId(saved.id);
        setDrafts((prev) => [saved, ...prev.filter((d) => d.id !== saved.id)]);
      }
      setDraftNotice('تم حفظ المسودة في حسابك ويمكنك استئنافها لاحقاً من أي جهاز.');
    } catch (err) {
      setDraftNotice(err instanceof Error ? err.message : 'تعذر حفظ المسودة حالياً.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleResumeDraft = (draft: (typeof drafts)[number]) => {
    const svc = draft.serviceKey ? findUnifiedServiceByKey(draft.serviceKey) ?? null : null;
    if (svc) {
      setSelectedService(svc);
      setSector(svc.audience);
      setDepartmentId(svc.departmentId || '');
    }
    const p = draft.payload || {};
    if (typeof p.targetDestination === 'string') setTargetDestination(p.targetDestination);
    if (typeof p.phoneContact === 'string') setPhoneContact(p.phoneContact);
    if (typeof p.serviceNotes === 'string') setServiceNotes(p.serviceNotes);
    if (typeof p.selectedCycleId === 'string') setSelectedCycleId(p.selectedCycleId);
    if (p.schemaValues && typeof p.schemaValues === 'object' && !Array.isArray(p.schemaValues)) {
      setSchemaValues(p.schemaValues as Record<string, string | number | boolean>);
    }
    if (p.requirementDocMap && typeof p.requirementDocMap === 'object' && !Array.isArray(p.requirementDocMap)) {
      setRequirementDocMap(
        p.requirementDocMap as Record<string, { documentId: string; assetId: string | null }>,
      );
    }
    if (Array.isArray(p.extraDocIds)) {
      setExtraDocIds(p.extraDocIds.filter((x): x is string => typeof x === 'string'));
    }
    if (Array.isArray(p.selectedAddOnSlugs)) {
      setSelectedAddOnSlugs(p.selectedAddOnSlugs.filter((x): x is string => typeof x === 'string'));
    }
    setActiveDraftId(draft.id);
    const nextStep = Math.min(4, Math.max(1, Number(draft.step) || 2)) as 1 | 2 | 3 | 4;
    setStep(svc ? (nextStep === 1 ? 2 : nextStep) : 1);
    submitIdemKeyRef.current = makeWizardIdempotencyKey();
  };

  const handleDeleteDraft = async (draftId: string) => {
    try {
      await ActiveApi.deleteMyServiceDraft(draftId);
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      if (activeDraftId === draftId) setActiveDraftId(null);
    } catch {
      // ignore
    }
  };

  const handleConfirmSubmit = async () => {
    if (!selectedService || !consentChecked || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      // Build strictly schema-declared requestParameters so ServiceSafety.ts never rejects unknown keys
      const schemaParams: Record<string, unknown> = {};
      for (const field of serverService?.inputSchema ?? []) {
        const val = schemaValues[field.key];
        if (val !== undefined && val !== '') {
          schemaParams[field.key] =
            field.type === 'NUMBER'
              ? Number(val)
              : field.type === 'BOOLEAN'
                ? Boolean(val)
                : String(val);
        }
      }

      const selectedAddOnObjs = relatedAddOns.filter((s) => selectedAddOnSlugs.includes(s.slug));
      const structuredAddOns = selectedAddOnObjs.map((s) => ({
        serviceId: s.ownerId || s.slug,
        serviceTitle: s.title,
        manaratakFeeMinor: 0,
        externalFeeMinor: 0,
        currencyCode: 'USD',
        pricingMode: 'QUOTE_REQUIRED' as const,
      }));

      // Explicit per-requirement Smart Document bindings (ZERO positional array-index guessing!)
      const structuredRequirements = catalogRequirements.map((reqItem) => {
        const bound = requirementDocMap[reqItem.key];
        return {
          key: reqItem.key,
          label: reqItem.label,
          source: reqItem.source,
          required: reqItem.required,
          documentId: bound?.documentId ?? null,
          assetId: bound?.assetId ?? null,
        };
      });

      const linkedAssetIds = Array.from(
        new Set<string>([
          ...Object.values(requirementDocMap)
            .map((b) => b?.assetId || b?.documentId)
            .filter((x): x is string => Boolean(x)),
          ...extraDocIds,
        ]),
      );

      const oppId = sourceContext?.opportunityId?.trim() || undefined;
      const isManagedApplication =
        serverService?.managedApplication === true ||
        (!serverService && sourceContext?.kind === 'SCHOLARSHIP');
      const opportunityKind =
        sourceContext?.opportunityKind ??
        (sourceContext?.kind === 'SCHOLARSHIP' ? 'SCHOLARSHIP' : undefined);

      const created = await ActiveApi.createMyStudentServiceRequest({
        serviceId: serverService?.id || selectedService.ownerId || selectedService.slug,
        serviceTitle: selectedService.title,
        ...(oppId && isManagedApplication ? { applicationOpportunityId: oppId } : {}),
        ...(oppId && !isManagedApplication ? { relatedOpportunityId: oppId } : {}),
        ...(selectedCycleId.trim() ? { cycleId: selectedCycleId.trim() } : {}),
        ...(opportunityKind ? { opportunityKind } : {}),
        consent: true,
        idempotencyKey: submitIdemKeyRef.current,
        ...(Object.keys(schemaParams).length > 0 ? { requestParameters: schemaParams } : {}),
        wizardMetadata: {
          serviceCode: selectedService.code || selectedService.slug,
          sector: selectedService.audience,
          ...(sourceContext?.title ? { sourceTitle: sourceContext.title } : {}),
          ...(sourceContext?.slug ? { sourceSlug: sourceContext.slug } : {}),
          ...(targetDestination.trim() ? { targetDestination: targetDestination.trim() } : {}),
          ...(phoneContact.trim() ? { phoneContact: phoneContact.trim() } : {}),
          ...(serviceNotes.trim() ? { notes: serviceNotes.trim() } : {}),
        },
        ...(structuredAddOns.length > 0 ? { addOnServices: structuredAddOns } : {}),
        ...(structuredRequirements.length > 0 ? { requirements: structuredRequirements } : {}),
        ...(linkedAssetIds.length > 0 ? { linkedAssetIds } : {}),
        ...(activeDraftId ? { draftId: activeDraftId } : {}),
      });

      const hasPartialFailure =
        created.v9ExtensionsAttached === false || created.receiptMessageSent === false;

      if (!hasPartialFailure && activeDraftId) {
        if (!created.draftDeleted) {
          void ActiveApi.deleteMyServiceDraft(activeDraftId).catch(() => undefined);
        }
        setDrafts((prev) => prev.filter((d) => d.id !== activeDraftId));
        setActiveDraftId(null);
      }

      setCreatedResult(created);

      // Clause 7.2 & Reliability: Only auto-redirect when BOTH extensions & receipt succeeded!
      if (!hasPartialFailure) {
        onClearSourceContext?.();
        if (onCreated) {
          onCreated(created, true);
        }
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'تعذر إرسال طلب الخدمة حالياً. يمكنك إعادة المحاولة بأمان دون تكرار الطلب.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    const extFailed = createdResult.v9ExtensionsAttached === false;
    const receiptFailed = createdResult.receiptMessageSent === false;
    const hasPartialIssue = extFailed || receiptFailed;

    return (
      <SummarySectionCard
        title={hasPartialIssue ? 'تم تسجيل الطلب مع تنبيه استكمال' : 'تم استلام طلبك بنجاح'}
        icon={hasPartialIssue ? AlertTriangle : CheckCircle2}
        metaLabel={`#${createdResult.publicId}`}
      >
        <div
          className={`rounded-xl border p-4 text-center space-y-2.5 ${
            hasPartialIssue
              ? 'border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/25'
              : 'border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/80'
          }`}
        >
          <span
            className={`mx-auto grid h-10 w-10 place-items-center rounded-2xl text-white shadow-xs ${
              hasPartialIssue ? 'bg-amber-600' : 'bg-[#0E7C86]'
            }`}
          >
            {hasPartialIssue ? (
              <AlertTriangle className="h-5 w-5 text-white" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-white" aria-hidden="true" />
            )}
          </span>
          <h4 className="text-[13px] font-bold text-[#142B5F] dark:text-white">
            تم تسجيل طلب «{selectedService?.title}»
          </h4>
          {hasPartialIssue ? (
            <div className="space-y-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
              <p>
                الرقم المرجعي:{' '}
                <strong className="tabular-nums">{createdResult.publicId}</strong> — الطلب مسجّل بالفعل في النظام،
                لكن لم تكتمل إحدى الخطوات التابعة:
              </p>
              {extFailed && (
                <p>
                  • تعذر إكمال ربط الملحقات (الخدمات الفرعية / المتطلبات / ملف التقديم):{' '}
                  {createdResult.v9ExtensionsError || 'خطأ مؤقت'}.
                </p>
              )}
              {receiptFailed && (
                <p>
                  • تعذر إرسال رسالة الاستلام التلقائية إلى «مراسلاتي»:{' '}
                  {createdResult.receiptMessageError || 'خطأ مؤقت'}.
                </p>
              )}
              <p className="text-[10px]">
                تم الاحتفاظ ببياناتك وبمفتاح منع التكرار — يمكنك إعادة المحاولة الآن لإكمال الربط والرسالة دون إنشاء طلب مكرر.
              </p>
            </div>
          ) : (
            <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
              الرقم المرجعي:{' '}
              <strong className="text-[#142B5F] dark:text-[#DFC276] tabular-nums">
                {createdResult.publicId}
              </strong>{' '}
              · تم إرسال رسالة استلام تلقائية إلى محادثتك الدائمة في «مراسلاتي».
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {hasPartialIssue && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmSubmit()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-3.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${submitting ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>إعادة إكمال الربط والرسالة بأمان (دون تكرار الطلب)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClearSourceContext?.();
                onCreated?.(createdResult, true);
              }}
              className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3.5 text-[11px] font-bold text-white cursor-pointer"
            >
              <span>متابعة في مراسلاتي</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClearSourceContext?.();
                onCreated?.(createdResult, false);
              }}
              className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-[#142B5F]/20 dark:border-white/20 bg-white dark:bg-[#10264A] px-3.5 text-[11px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
            >
              <span>عرض في طلباتي</span>
            </button>
          </div>
        </div>
      </SummarySectionCard>
    );
  }

  const stepLabels = [
    { num: 1 as const, label: '1. الخدمة' },
    { num: 2 as const, label: '2. البيانات' },
    { num: 3 as const, label: '3. المستندات' },
    { num: 4 as const, label: '4. المراجعة' },
  ];

  return (
    <SummarySectionCard
      title="طلب خدمة من الكتالوج الموحد"
      icon={BriefcaseBusiness}
      metaLabel={`${UNIFIED_SERVICES_CATALOG.length} خدمة معتمدة`}
    >
      {/* 4-Stage Progress Indicator (V9.0 Section 7.2) */}
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-1">
        {stepLabels.map((s) => {
          const active = step === s.num;
          const completed = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              disabled={s.num > 1 && !selectedService}
              onClick={() => {
                if (s.num === 1 || selectedService) setStep(s.num);
              }}
              className={`rounded-lg py-1.5 px-1 text-[9.5px] sm:text-[10.5px] font-bold truncate cursor-pointer transition-colors disabled:opacity-45 ${
                active
                  ? 'bg-[#142B5F] text-white shadow-2xs'
                  : completed
                    ? 'bg-[#0E7C86]/15 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {sourceContext && (
        <div className="mb-3 rounded-xl border border-[#DFC276]/45 bg-[#FCFAF3] dark:bg-[#0B1529] px-3 py-2 flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-bold text-[#142B5F] dark:text-[#DFC276] truncate">
            {sourceContext.opportunityKind === 'UNIVERSITY_ADMISSION'
              ? 'قبول جامعي'
              : sourceContext.opportunityKind === 'EXCHANGE'
                ? 'تبادل أكاديمي'
                : sourceContext.opportunityKind === 'FELLOWSHIP'
                  ? 'زمالة'
                  : sourceContext.kind === 'SCHOLARSHIP'
                    ? 'منحة دراسية'
                    : 'مصدر الطلب'}
            : {sourceContext.title}
          </span>
          {onClearSourceContext && (
            <button
              type="button"
              onClick={onClearSourceContext}
              className="shrink-0 text-[#0E7C86] font-bold hover:underline cursor-pointer"
            >
              تغيير
            </button>
          )}
        </div>
      )}

      {draftNotice && (
        <div className="mb-2.5 rounded-xl border border-[#0E7C86]/35 bg-[#0E7C86]/10 px-3 py-1.5 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
          {draftNotice}
        </div>
      )}

      {/* Resumable Server Drafts Banner (Step 1) */}
      {step === 1 && drafts.length > 0 && (
        <div className="mb-3 rounded-xl border border-[#DFC276]/50 bg-[#FCFAF3] dark:bg-[#0B1529] p-2.5 space-y-1.5">
          <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#DFC276]">
            مسودات محفوظة غير مكتملة ({drafts.length})
          </span>
          <div className="space-y-1">
            {drafts.slice(0, 3).map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-1.5 text-[10.5px]"
              >
                <div className="min-w-0">
                  <strong className="block truncate text-[#142B5F] dark:text-white">
                    {typeof d.payload?.serviceTitle === 'string'
                      ? d.payload.serviceTitle
                      : d.serviceKey || 'مسودة طلب خدمة'}
                  </strong>
                  <span className="text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                    المرحلة {d.step} من 4
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleResumeDraft(d)}
                    className="rounded-lg bg-[#0E7C86] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                  >
                    استئناف
                  </button>
                  <button
                    type="button"
                    aria-label="حذف المسودة"
                    onClick={() => void handleDeleteDraft(d.id)}
                    className="grid h-6.5 w-6.5 place-items-center rounded-lg border border-[#142B5F]/15 text-[#5C707C] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 1: Canonical 3-Sector / 23-Department / 166-Service Catalog */}
      {step === 1 && (
        <div className="space-y-3">
          {/* 3 Canonical Sectors */}
          <div className="grid grid-cols-3 gap-1.5">
            {SERVICE_SECTORS.map((sec) => {
              const active = sector === sec.id;
              const Icon =
                sec.id === 'student'
                  ? GraduationCap
                  : sec.id === 'travel'
                    ? Plane
                    : BriefcaseBusiness;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setSector(sec.id);
                    setDepartmentId('');
                  }}
                  className={`rounded-xl border p-2 text-center flex flex-col items-center gap-1 cursor-pointer transition-all ${
                    active
                      ? 'border-[#142B5F] bg-[#142B5F] text-white shadow-2xs'
                      : 'border-[#142B5F]/12 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#DCE7F0] hover:border-[#0E7C86]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] sm:text-[11px] font-bold leading-tight">
                    {sec.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Department filter */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="relative">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث في 166 خدمة بالاسم أو الرمز..."
                className="w-full h-9 rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 pr-8 pl-3 text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
              />
              <Search className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#0E7C86]" />
            </div>

            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              aria-label="تصفية حسب القسم"
              className="w-full h-9 rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 text-[11px] font-bold text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
            >
              <option value="">جميع أقسام القطاع ({departments.length} قسماً)</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.title}
                </option>
              ))}
            </select>
          </div>

          {/* Services Grid */}
          <div className="max-h-80 overflow-y-auto grid gap-2 sm:grid-cols-2 pr-0.5">
            {filteredServices.slice(0, visibleCount).map((svc) => {
              const isSelected = selectedService?.slug === svc.slug;
              return (
                <button
                  key={svc.slug}
                  type="button"
                  onClick={() => {
                    setSelectedService(svc);
                    submitIdemKeyRef.current = makeWizardIdempotencyKey();
                    setStep(2);
                  }}
                  className={`rounded-xl border p-2.5 text-right flex flex-col justify-between gap-1.5 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#0E7C86] bg-[#0E7C86]/8 dark:bg-[#0E7C86]/15'
                      : 'border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45'
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
                        <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <h4 className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug line-clamp-2">
                        {svc.title}
                      </h4>
                    </div>
                    <p className="mt-1 text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] line-clamp-2">
                      {svc.shortDescription}
                    </p>
                  </div>
                  <div className="pt-1.5 border-t border-[#142B5F]/8 flex items-center justify-between text-[9.5px] font-bold">
                    <span className="text-[#0E7C86] dark:text-[#38C6D4]">
                      {svc.priceLabel || 'يُحدد لاحقاً'}
                    </span>
                    <span className="text-[#142B5F] dark:text-[#DFC276]">اختيار ←</span>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredServices.length > visibleCount && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 24)}
                className="mn-workspace-btn-sm rounded-lg border border-[#0E7C86]/35 bg-white dark:bg-[#10264A] px-4 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer"
              >
                عرض المزيد من الخدمات ({filteredServices.length - visibleCount} متبقية)
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Prefilled Account & Academic Data + Service-Specific Fields Only */}
      {step === 2 && selectedService && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-white">
                {selectedService.title}
              </h4>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer shrink-0"
              >
                تغيير الخدمة
              </button>
            </div>
            <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
              {selectedService.shortDescription}
            </p>
            <div className="pt-1 flex flex-wrap gap-2 text-[10px] font-bold text-[#142B5F] dark:text-[#DCE7F0]">
              <span>التسعير: {selectedService.priceLabel || 'يحتاج عرض سعر'}</span>
              {selectedService.turnaround && <span>· المدة المتوقعة: {selectedService.turnaround}</span>}
            </div>
          </div>

          {/* Prefilled Account Identity & Academic Profile */}
          <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#142B5F] dark:text-white">
                بياناتك المستدعاة تلقائياً من الحساب (بدون إعادة إدخال)
              </span>
              <div className="flex items-center gap-2 text-[10px] font-bold">
                {onEditAccountProfile && (
                  <button
                    type="button"
                    onClick={onEditAccountProfile}
                    className="text-[#0E7C86] hover:underline cursor-pointer"
                  >
                    تعديل الحساب
                  </button>
                )}
                {onEditAcademicProfile && (
                  <button
                    type="button"
                    onClick={onEditAcademicProfile}
                    className="text-[#0E7C86] hover:underline cursor-pointer"
                  >
                    تعديل ملفي الأكاديمي
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10.5px]">
              <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1.5">
                <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">الاسم المسجل</span>
                <strong className="text-[#142B5F] dark:text-white">{studentDisplayName || '—'}</strong>
              </div>
              <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1.5">
                <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">البريد الإلكتروني</span>
                <strong dir="ltr" className="block truncate text-[#142B5F] dark:text-white">{studentEmail || '—'}</strong>
              </div>
              {academicProfile?.qualification && (
                <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1.5">
                  <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">المؤهل</span>
                  <strong className="text-[#142B5F] dark:text-white">{academicProfile.qualification}</strong>
                </div>
              )}
              {academicProfile?.targetDegree && (
                <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1.5">
                  <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">المرحلة المستهدفة</span>
                  <strong className="text-[#142B5F] dark:text-white">{academicProfile.targetDegree}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Official Scholarship Cycle Selector when coming from a scholarship */}
          {availableCycles.length > 0 && (
            <label className="block rounded-xl border border-[#DFC276]/50 bg-[#FCFAF3] dark:bg-[#0B1529] p-3">
              <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#DFC276] mb-1">
                دورة التقديم الرسمية للمنحة (تُربط بسجل تقديمك بدقة)
              </span>
              <select
                value={selectedCycleId}
                onChange={(e) => setSelectedCycleId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-white dark:bg-[#10264A] px-2.5 text-[11px] font-bold text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
              >
                {availableCycles.map((cyc) => (
                  <option key={cyc.id} value={cyc.id}>
                    {cyc.cycleKey}
                    {cyc.closesAt ? ` — إغلاق ${cyc.closesAt.slice(0, 10)}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Server-defined Dynamic Schema Inputs (ONLY these go into requestParameters) */}
          {(serverService?.inputSchema ?? []).length > 0 && (
            <div className="rounded-xl border border-[#0E7C86]/25 bg-white dark:bg-[#10264A] p-3 space-y-2">
              <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white">
                حقول نموذج الخدمة المعتمد
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {(serverService?.inputSchema ?? []).map((field) => (
                  <label key={field.key} className="block">
                    <span className="block text-[10px] font-bold text-[#142B5F] dark:text-white mb-1">
                      {field.key} {field.required ? '*' : ''}
                    </span>
                    {field.type === 'BOOLEAN' ? (
                      <input
                        type="checkbox"
                        checked={Boolean(schemaValues[field.key])}
                        onChange={(e) =>
                          setSchemaValues((prev) => ({ ...prev, [field.key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[#0E7C86]"
                      />
                    ) : (
                      <input
                        type={field.type === 'NUMBER' ? 'number' : 'text'}
                        required={field.required}
                        value={String(schemaValues[field.key] ?? '')}
                        onChange={(e) =>
                          setSchemaValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-1.5 text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                      />
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Service-Specific Inputs Only */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                الجهة / المنحة / الدولة المستهدفة (خاص بالخدمة)
              </span>
              <input
                type="text"
                value={targetDestination}
                onChange={(e) => setTargetDestination(e.target.value)}
                placeholder="مثال: منحة الحكومة الصينية أو جامعة معينة"
                className="w-full rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
              />
            </label>
            <label className="block">
              <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                رقم واتساب / هاتف للتواصل السريع (اختياري)
              </span>
              <input
                type="tel"
                dir="ltr"
                value={phoneContact}
                onChange={(e) => setPhoneContact(e.target.value)}
                placeholder="+967 ..."
                className="w-full rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
              />
            </label>
          </div>
          <label className="block">
            <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
              تفاصيل إضافية أو تعليمات خاصة بالطلب
            </span>
            <textarea
              rows={3}
              value={serviceNotes}
              onChange={(e) => setServiceNotes(e.target.value)}
              placeholder="أوضح أي تفاصيل خاصة بالتخصص، الموعد المطلوب، أو أسئلة تود التأكد منها..."
              className="w-full rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>السابق</span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveDraft()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/35 px-2.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                <span>{savingDraft ? 'جارٍ الحفظ...' : 'حفظ مسودة'}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3.5 text-[11px] font-bold text-white cursor-pointer"
              >
                <span>التالي: المستندات والمتطلبات</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Explicit Per-Requirement Smart Document Binding + Supporting Docs + Add-on Services */}
      {step === 3 && selectedService && (
        <div className="space-y-3">
          {/* Official Requirements with EXPLICIT per-requirement Smart Document binding */}
          <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[11.5px] font-bold text-[#142B5F] dark:text-white">
                ربط كل متطلب بمستنده الصحيح من «مستنداتي الذكية»
              </h4>
              {loadingDocs && <span className="text-[10px] text-[#5C707C]">جارٍ التحميل...</span>}
            </div>
            {catalogRequirements.length > 0 ? (
              <div className="space-y-2">
                {catalogRequirements.map((reqItem) => {
                  const bound = requirementDocMap[reqItem.key];
                  const boundDoc = bound
                    ? smartDocs.find((d) => d.id === bound.documentId) ?? null
                    : null;
                  return (
                    <div
                      key={reqItem.key}
                      className="rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2 text-[10.5px] font-bold text-[#142B5F] dark:text-white">
                        <span className="flex items-start gap-1.5">
                          <FileCheck2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E7C86]" />
                          <span>{reqItem.label}</span>
                        </span>
                        <span className="shrink-0 text-[9.5px] text-[#0E7C86] dark:text-[#38C6D4]">
                          {bound ? 'مربوط بمستند' : 'يمكن إرفاقه لاحقاً'}
                        </span>
                      </div>
                      <select
                        aria-label={`اختر مستنداً لمتطلب ${reqItem.label}`}
                        value={bound?.documentId ?? ''}
                        onChange={(e) => {
                          const docId = e.target.value;
                          if (!docId) {
                            setRequirementDocMap((prev) => {
                              const next = { ...prev };
                              delete next[reqItem.key];
                              return next;
                            });
                            return;
                          }
                          const chosen = smartDocs.find((d) => d.id === docId);
                          setRequirementDocMap((prev) => ({
                            ...prev,
                            [reqItem.key]: {
                              documentId: docId,
                              assetId: chosen?.assetId ?? null,
                            },
                          }));
                        }}
                        className="w-full h-8 rounded-lg border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529] px-2 text-[10.5px] font-semibold text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                      >
                        <option value="">— سأرفقه لاحقاً أو عبر مراسلاتي —</option>
                        {smartDocs.map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {doc.title} (v{doc.version}
                            {doc.relationType === 'TRANSLATED'
                              ? ' · مترجم'
                              : doc.relationType === 'CERTIFIED'
                                ? ' · مصدّق'
                                : ' · أصل'}
                            {doc.validityStatus === 'EXPIRED'
                              ? ' · منتهي الصلاحية'
                              : doc.validityStatus === 'EXPIRING_SOON'
                                ? ' · قريب الانتهاء'
                                : ''}
                            )
                          </option>
                        ))}
                      </select>
                      {boundDoc?.validityStatus === 'EXPIRED' && (
                        <p className="text-[9.5px] font-bold text-rose-700 dark:text-rose-300">
                          تنبيه: صلاحية المستند المختار منتهية؛ يُنصح باستبداله بإصدار أحدث من «مستنداتي».
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                تُراجع المتطلبات التفصيلية مع مستشار منارتك بعد الاستلام الأولي للطلب.
              </p>
            )}
          </div>

          {/* Optional Additional Supporting Smart Documents + Direct Upload into Smart Documents */}
          <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-3 space-y-2">
            <h4 className="text-[11.5px] font-bold text-[#142B5F] dark:text-white">
              مستندات داعمة إضافية من «مستنداتي» أو رفع مستند جديد
            </h4>
            {loadingDocs ? (
              <p className="text-[10.5px] text-[#5C707C]">جارٍ تحميل مستنداتك الذكية...</p>
            ) : smartDocs.length === 0 ? (
              <p className="text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                لا توجد مستندات محفوظة في مكتبتك حالياً. ارفع مستنداً الآن ليُحفظ تلقائياً في «مستنداتي الذكية» ويصبح متاحاً للربط أعلاه.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {smartDocs.map((doc) => {
                  const checked = extraDocIds.includes(doc.id);
                  return (
                    <label
                      key={doc.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#0E7C86] bg-[#0E7C86]/10'
                          : 'border-[#142B5F]/10 bg-[#F6F8FA] dark:bg-[#0B1529]/70'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExtraDoc(doc.id)}
                          className="h-4 w-4 accent-[#0E7C86]"
                        />
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#0E7C86]" />
                        <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                          {doc.title} (v{doc.version})
                        </span>
                      </span>
                      <span className="shrink-0 text-[9.5px] font-bold text-[#0E7C86]">
                        {doc.validityStatus === 'EXPIRED' ? 'منتهي الصلاحية' : 'متوفر في مستنداتي'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-[#142B5F]/8">
              <StudentDocumentUpload
                onUploaded={async (uploaded) => {
                  try {
                    const createdDoc = await ActiveApi.createMySmartDocument({
                      assetId: uploaded.id,
                      documentType: 'OTHER',
                      title: uploaded.metadata?.originalFilename || uploaded.reference || 'مستند جديد',
                      relationType: 'ORIGINAL',
                    });
                    const refreshed = await ActiveApi.listMySmartDocuments().catch(() => []);
                    setSmartDocs(refreshed.filter((d) => d.isActiveVersion));
                    if (createdDoc?.id) {
                      setExtraDocIds((prev) =>
                        prev.includes(createdDoc.id) ? prev : [...prev, createdDoc.id],
                      );
                    }
                  } catch {
                    setExtraDocIds((prev) => (prev.includes(uploaded.id) ? prev : [...prev, uploaded.id]));
                  }
                }}
              />
            </div>
          </div>

          {/* Optional Add-on Services (never auto-added without explicit consent) */}
          {relatedAddOns.length > 0 && (
            <div className="rounded-xl border border-[#DFC276]/45 bg-[#FCFAF3] dark:bg-[#0B1529] p-3 space-y-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
                <h4 className="text-[11px] font-bold text-[#142B5F] dark:text-white">
                  خدمات مساندة اختيارية (تُضاف فقط بموافقتك)
                </h4>
              </div>
              <div className="space-y-1.5">
                {relatedAddOns.map((addon) => {
                  const checked = selectedAddOnSlugs.includes(addon.slug);
                  return (
                    <label
                      key={addon.slug}
                      className="flex items-start gap-2 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] p-2 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddOn(addon.slug)}
                        className="mt-0.5 h-4 w-4 accent-[#0E7C86]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10.5px] font-bold text-[#142B5F] dark:text-white">
                          {addon.title}
                        </p>
                        <span className="text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                          {addon.priceLabel || 'يُحدد لاحقاً'}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>السابق</span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveDraft()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/35 px-2.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                <span>{savingDraft ? 'جارٍ الحفظ...' : 'حفظ مسودة'}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3.5 text-[11px] font-bold text-white cursor-pointer"
              >
                <span>التالي: المراجعة والتأكيد</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Review & Explicit Consent */}
      {step === 4 && selectedService && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-2 text-[11px]">
            <h4 className="text-[12px] font-bold text-[#142B5F] dark:text-white">
              ملخص الطلب قبل الإرسال
            </h4>
            <div className="grid gap-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#5C707C] dark:text-[#9BB4C7]">الخدمة المختارة:</span>
                <strong className="text-[#142B5F] dark:text-white">{selectedService.title}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5C707C] dark:text-[#9BB4C7]">مقدم الطلب:</span>
                <strong className="text-[#142B5F] dark:text-white">{studentDisplayName || 'حساب الطالب'}</strong>
              </div>
              {targetDestination && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C707C] dark:text-[#9BB4C7]">الوجهة / المصدر:</span>
                  <strong className="text-[#142B5F] dark:text-white">{targetDestination}</strong>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#5C707C] dark:text-[#9BB4C7]">المستندات المرفقة:</span>
                <strong className="text-[#0E7C86] dark:text-[#38C6D4]">{totalAttachedDocsCount} مستند</strong>
              </div>
              {selectedAddOnSlugs.length > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C707C] dark:text-[#9BB4C7]">الخدمات الإضافية:</span>
                  <strong className="text-[#0E7C86] dark:text-[#38C6D4]">{selectedAddOnSlugs.length} خدمة</strong>
                </div>
              )}
              <div className="flex justify-between gap-2 pt-1.5 border-t border-[#142B5F]/10">
                <span className="text-[#5C707C] dark:text-[#9BB4C7]">رسوم منارتك:</span>
                <strong className="text-[#142B5F] dark:text-[#DFC276]">
                  {selectedService.priceLabel || 'يحتاج عرض سعر معتمد لاحقاً'}
                </strong>
              </div>
            </div>
            <p className="text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
              رسوم الجهات الخارجية (مثل رسوم الجامعات أو السفارات أو الاختبارات) منفصلة عن رسوم منارتك. إذا كانت الخدمة تحتاج عرض سعر، فإن إرسال الطلب لا يُعد موافقة على مبلغ غير معلوم، ويُعرض السعر النهائي لموافقتك أولاً.
            </p>
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-[#0E7C86]/30 bg-white dark:bg-[#10264A] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0E7C86]"
            />
            <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white leading-relaxed">
              أؤكد صحة البيانات المرسلة وأوافق على إتاحة المستندات المحددة لفريق تنفيذ الخدمات في منارتك لغرض مراجعة وتنفيذ هذا الطلب وفق سياسة الخصوصية.
            </span>
          </label>

          {submitError && (
            <div role="alert" className="rounded-xl border border-rose-300/60 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2 text-[10.5px] font-bold text-rose-800 dark:text-rose-200">
              {submitError}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>السابق</span>
            </button>
            <button
              type="button"
              disabled={!consentChecked || submitting}
              onClick={() => void handleConfirmSubmit()}
              className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[11px] font-bold text-white cursor-pointer disabled:opacity-45"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#DFC276]" aria-hidden="true" />
              )}
              <span>تأكيد وإرسال الطلب</span>
            </button>
          </div>
        </div>
      )}
    </SummarySectionCard>
  );
}
