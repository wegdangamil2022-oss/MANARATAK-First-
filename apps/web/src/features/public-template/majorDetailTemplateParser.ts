import type { Major } from './types';

function norm(value: string | undefined): string {
  return (value ?? '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/^\s*\d+[.)،:-]?\s*/, '')
    .replace(/[؟?]/g, '')
    .trim()
    .toLowerCase();
}

export function stripFacultyPrefix(value?: string): string {
  if (!value?.trim()) return '';
  let cleaned = value.trim();
  if (/الكلية\s+أو\s+المجال\s+الأكاديمي\s+الأقرب|المجال\s+الأكاديمي\s+الأقرب|^تخصص\s+أكاديمي$|^غير\s+مصنف$/u.test(cleaned)) {
    return '';
  }
  cleaned = cleaned
    .replace(/[،,؛]\s*(?:و?غالبًا|وقد|أو|ضمن|بالتعاون|عادةً?|بحسب|ويطرح|مع\s+إمكان).*$/u, '')
    .replace(/\s+(?:بحسب|ضمن|بالتعاون|وفق)\s+.*$/u, '')
    .replace(/\s+أو\s+.*$/u, '')
    .replace(/^(?:كلي[ةه]\s+|Faculty\s+of\s+|College\s+of\s+)/i, '')
    .replace(/[،,;؛.]+$/g, '')
    .trim();
  if (!cleaned || ['الكلية', 'غير مصنف', 'تخصص أكاديمي'].includes(cleaned)) return '';
  return cleaned;
}

function cleanInlineMarkdown(value: string): string {
  return value
    .replace(/^>\s*/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^---+\s*$/gm, '')
    .trim();
}

function parseMarkdownRows(content: string): string[][] {
  const rows: string[][] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) continue;
    const rawCells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (!rawCells.length) continue;
    // Skip Markdown table separator rows (e.g. |---|---|---|) BEFORE cleaning inline markdown
    if (rawCells.every((cell) => /^[:\s-]+$/.test(cell))) continue;
    const cells = rawCells.map((cell) => cleanInlineMarkdown(cell));
    if (cells.every((cell) => !cell)) continue;
    rows.push(cells);
  }
  return rows;
}

function parseKeyValueTable(content: string): Map<string, string> {
  const map = new Map<string, string>();
  const rows = parseMarkdownRows(content);
  for (let idx = 0; idx < rows.length; idx += 1) {
    const [rawKey, rawVal] = rows[idx];
    if (!rawKey || !rawVal) continue;
    const keyNorm = norm(rawKey);
    if (idx === 0 && ['العنصر', 'الحقل', 'البند'].some((h) => norm(h) === keyNorm)) continue;
    if (!map.has(keyNorm)) {
      map.set(keyNorm, rawVal);
    }
  }
  return map;
}

function parseBulletItems(content: string): string[] {
  const items: string[] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^---+$/.test(line)) continue;
    const bullet = line.match(/^(?:[-•*]|\d+[.)])\s+(.+)$/);
    if (bullet?.[1]) {
      const cleaned = cleanInlineMarkdown(bullet[1]);
      if (cleaned) items.push(cleaned);
    }
  }
  return items;
}

function parseProse(content: string): string {
  const paragraphs = content
    .split(/\r?\n\s*\r?\n/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !/^---+$/.test(line) && !line.startsWith('|'))
        .map((line) => cleanInlineMarkdown(line))
        .join(' '),
    )
    .map((p) => p.trim())
    .filter(Boolean);
  return paragraphs.join('\n\n');
}

function splitProseSentences(content: string): string[] {
  const bullets = parseBulletItems(content);
  if (bullets.length > 0) return bullets;
  const prose = parseProse(content);
  if (!prose) return [];
  const parts = prose
    .split(/(?<=[.؟!])\s+|\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : [prose];
}

function extractDurationPhrase(text: string): string | undefined {
  const rangeMatch = text.match(/(?:لمدة|مدته[ا]?)\s*(\d+\s*(?:إلى|الى|-|–)\s*\d+\s*(?:سنوات|سنة))/);
  if (rangeMatch?.[1]) return rangeMatch[1].trim();
  const numMatch = text.match(/(?:لمدة|مدته[ا]?)\s*(\d+\s*(?:سنوات|سنة|أشهر|شهور))/);
  if (numMatch?.[1]) return numMatch[1].trim();
  if (/(?:لمدة|مدته[ا]?)\s*سنتين/.test(text)) return 'سنتان';
  if (/(?:لمدة|مدته[ا]?)\s*سنة(?:\s+واحدة)?(?![\u0621-\u064A])/.test(text)) return 'سنة واحدة';
  return undefined;
}

/**
 * Enriches a mapped Major with structured template fields parsed from its published
 * `contentSections` (covering Bachelor, Master, Doctorate, and Fellowship dossiers).
 */
export function enrichMajorFromContentSections(major: Major): Major {
  const sections = major.contentSections ?? [];
  const next: Major = { ...major };

  // Strip leading "كلية " from initial fields as well
  if (next.academicField) next.academicField = stripFacultyPrefix(next.academicField);
  if (next.category && next.category !== 'غير مصنف' && next.category !== 'تخصص أكاديمي') {
    next.category = stripFacultyPrefix(next.category);
  }
  if (next.professionalOrResearchField) {
    next.professionalOrResearchField = stripFacultyPrefix(next.professionalOrResearchField);
  }

  if (!sections.length) return next;

  for (const section of sections) {
    const key = norm(section.sectionKey);
    const title = norm(section.title);
    const content = (section.content ?? '').trim();
    if (!content) continue;

    // Skip internal audit/provenance tables except extracting official external URLs if present
    if (
      key === 'sources' ||
      key.includes('المصادر-والتحقق') ||
      title.includes('المصادر والتحقق') ||
      title.includes('المصادر ونطاق الاعتماد')
    ) {
      const urlMatch = content.match(/https:\/\/[^\s|)>]+/i);
      if (urlMatch?.[0] && !urlMatch[0].includes('uis.unesco.org')) {
        next.officialInstitutionalUrl = next.officialInstitutionalUrl || urlMatch[0];
      }
      continue;
    }

    // 1. Basic Information Table (Bachelor / Master / Doctorate / Fellowship)
    if (
      key.startsWith('01-') ||
      title.includes('معلومات التخصص الاساسيه') ||
      title.includes('معلومات تخصص الماجستير الاساسيه') ||
      title.includes('معلومات تخصص الدكتوراه الاساسيه') ||
      title.includes('معلومات الزماله الاساسيه')
    ) {
      const kv = parseKeyValueTable(content);
      const getVal = (...labels: string[]) => {
        for (const label of labels) {
          const found = kv.get(norm(label));
          if (found) return found;
        }
        return undefined;
      };

      const refCode = getVal('الرمز المرجعي');
      if (refCode) next.code = refCode;

      const arName = getVal('الاسم بالعربية', 'اسم التخصص بالعربية');
      if (arName && !next.name) next.name = arName;

      const enName = getVal('الاسم بالإنجليزية');
      if (enName && (!next.nameEn || next.nameEn === next.name)) next.nameEn = enName;

      const rawFieldVal = getVal(
        'الكلية أو المجال الأكاديمي',
        'المجال الأكاديمي',
        'المجال المهني أو البحثي',
        'الكلية',
      );
      if (rawFieldVal) {
        const cleanField = stripFacultyPrefix(rawFieldVal);
        if (cleanField) {
          next.academicField = cleanField;
          if (!next.category || next.category === 'تخصص أكاديمي' || next.category === 'غير مصنف') {
            next.category = cleanField;
          }
        }
      }

      const profField = getVal('المجال المهني أو البحثي');
      if (profField) {
        const cleanProf = stripFacultyPrefix(profField);
        if (cleanProf) next.professionalOrResearchField = cleanProf;
      }

      const assoc = getVal('التخصص الأساسي المرتبط', 'التخصص المرتبط', 'التخصصات المرتبطة');
      if (assoc) next.associatedMajor = assoc;

      const relMasters = getVal('تخصصات الماجستير المرتبطة');
      if (relMasters) next.relatedMasterMajors = relMasters;

      const degLevelLabel = getVal('مستوى الدرجة');
      if (degLevelLabel) next.degreeLevelDisplay = degLevelLabel;

      const progTypes = getVal('أنواع البرنامج', 'نوع الدكتوراه', 'نوع البرنامج');
      if (progTypes) next.programTypes = progTypes;

      const felType = getVal('نوع الزمالة');
      if (felType) next.fellowshipType = felType;

      const commonDeg = getVal(
        'الدرجة الشائعة',
        'نوع الدرجة الشائعة',
        'الدرجات الشائعة',
        'أسماء الدرجات الشائعة',
      );
      if (commonDeg) next.commonDegrees = commonDeg;

      const dur = getVal(
        'المدة الشائعة للدراسة',
        'المدة الشائعة',
        'المدة الشائعة الاسترشادية',
        'مدة الدراسة',
        'المدة وطبيعة التوفر',
      );
      if (dur) next.duration = dur;

      const modes = getVal(
        'أنماط الدراسة العامة',
        'أنماط الدراسة',
        'مسار الدخول الشائع',
        'مسار الدخول الشائع في الدليل',
        'مسار الدخول الشائع في الدليل المرجعي',
        'مرحلة الدخول المرجعية',
        'مرحلة الدخول الشائعة حسب الفهرس',
      );
      if (modes) next.studyModes = modes;

      const trainingNature = getVal('طبيعة التدريب');
      if (trainingNature) next.natureOfStudy = trainingNature;

      const licensingReq = getVal('متطلب الترخيص العام', 'متطلب الترخيص');
      if (licensingReq) next.licensingRequirement = licensingReq;

      const avail = getVal('طبيعة توفر التخصص', 'طبيعة التوفر');
      if (avail) next.availabilityNature = avail;

      const shortDesc = getVal('الوصف المختصر', 'وصف مختصر');
      if (shortDesc) next.description = shortDesc;
      continue;
    }

    // Fellowship concise identity section
    if (key === 'identity' || title === norm('هوية الزمالة')) {
      const prose = parseProse(content);
      if (prose) {
        next.description = prose;
        if (!next.fellowshipType && /سريري|إكلينيكي/.test(prose)) {
          next.fellowshipType = 'زمالة تدريبية سريرية';
        }
        if (!next.duration) {
          const d = extractDurationPhrase(prose);
          if (d) next.duration = d;
        }
      }
      continue;
    }

    // 2. Overview / Nature & Objective
    if (
      key.startsWith('02-') ||
      key === 'overview' ||
      title.includes('نبذه عن التخصص') ||
      title.includes('نبذه عن تخصص الماجستير') ||
      title.includes('طبيعه الدكتوراه وهدفها') ||
      title.includes('طبيعه الزماله')
    ) {
      const prose = parseProse(content);
      if (prose) next.aboutMajor = prose;
      continue;
    }

    // 3. Program Types (Master) / Doctorate Types / Fellowship Type Details
    if (key.includes('انواع-الدكتوراه') || title.includes('انواع الدكتوراه الشايعه')) {
      const items = parseBulletItems(content);
      if (items.length) next.doctorateTypes = items;
      continue;
    }
    if (key.includes('انواع-البرنامج') || title.includes('انواع البرنامج الشايعه')) {
      const items = parseBulletItems(content);
      if (items.length) next.masterProgramTypesList = items;
      continue;
    }
    if (key.includes('نوع-الزماله') || title === norm('نوع الزمالة')) {
      const items = splitProseSentences(content);
      if (items.length) next.fellowshipTypeDetails = items;
      continue;
    }

    // 4. Academic Backgrounds & Entry Pathways (Master & Doctorate)
    if (
      key.includes('تخصصات-بكالوريوس-مرتبطه') ||
      (key.includes('الخلفيات-الاكاديميه') && key.includes('تخصصات-الماجستير-المرتبطه')) ||
      key === 'entry_backgrounds' ||
      key === 'entry_paths' ||
      title.includes('تخصصات بكالوريوس مرتبطه مباشره') ||
      title === norm('تخصصات الماجستير المرتبطة')
    ) {
      const items = parseBulletItems(content);
      if (items.length) next.targetBackgrounds = items;
      continue;
    }
    if (key.includes('تخصصات-قريبه-قد-تقبل') || title.includes('تخصصات قريبه قد تقبل')) {
      const items = parseBulletItems(content);
      if (items.length) next.closeBackgrounds = items;
      continue;
    }
    if (key.includes('مقررات-استدراكيه') || title.includes('تخصصات قد تحتاج مقررات استدراكيه')) {
      const items = parseBulletItems(content);
      if (items.length) next.remedialBackgrounds = items;
      continue;
    }
    if (key.includes('المتطلبات-التاسيسيه') || title.includes('المتطلبات التاسيسيه او الاستدراكيه')) {
      const items = parseBulletItems(content);
      if (items.length) next.foundationPrerequisites = items;
      continue;
    }
    if (key.includes('الدخول-المباشر') || title.includes('الدخول المباشر بعد البكالوريوس')) {
      const items = parseBulletItems(content);
      if (items.length) next.directEntryInfo = items;
      continue;
    }
    if (key.includes('الخبره-او-الترخيص') || title.includes('الخبره او الترخيص المطلوب')) {
      const items = parseBulletItems(content);
      if (items.length) next.experienceOrLicensing = items;
      continue;
    }

    // Fellowship Target Audience, Prior Qualifications, Duration & Pattern, Training Sub-blocks
    if (key.includes('الفيه-المستهدفه') || key.includes('الفئه-المستهدفه') || title.includes('الفيه المستهدفه') || title.includes('الفئه المستهدفه')) {
      const items = splitProseSentences(content);
      if (items.length) next.targetAudience = items;
      continue;
    }
    if (
      key === 'requirements' ||
      key.includes('الموهلات-السابقه') ||
      title.includes('متطلبات الالتحاق') ||
      title.includes('الموهلات السابقه')
    ) {
      const noteSplit = content.split(/\*\*تنبيه(?:\s+توضيحي)?\s*:?\*\*|ملاحظة\s*:/);
      const items = splitProseSentences(noteSplit[0] ?? content);
      if (items.length) next.previousQualifications = items;
      if (noteSplit[1]?.trim()) {
        const note = parseProse(noteSplit[1]);
        if (note) next.previousQualificationsNote = note;
      }
      continue;
    }
    if (key.includes('المده-ونمط-التدريب') || title.includes('المده ونمط التدريب')) {
      const items = splitProseSentences(content);
      if (items.length) next.durationAndPattern = items;
      continue;
    }
    if (key.includes('مكونات-التدريب') || title === norm('مكونات التدريب')) {
      const blocks = content.split(/^#{2,3}\s+/m).filter((b) => b.trim());
      if (blocks.length > 1) {
        for (const block of blocks) {
          const [headingLine, ...rest] = block.split(/\r?\n/);
          const hNorm = norm(headingLine);
          const body = rest.join('\n');
          const items = splitProseSentences(body);
          if (!items.length) continue;
          if (hNorm.includes('الدورانات') || hNorm.includes('السريريه')) next.rotationsAndClinical = items;
          else if (hNorm.includes('الاجراءات') || hNorm.includes('التقنيات')) next.supervisedProcedures = items;
          else if (hNorm.includes('البحث') || hNorm.includes('الجوده')) next.researchAndQuality = items;
        }
      } else {
        const items = splitProseSentences(content);
        if (items.length) next.rotationsAndClinical = items;
      }
      continue;
    }
    if (key.includes('الدورانات-والخبره-السريريه') || title.includes('الدورانات والخبره السريريه')) {
      const items = splitProseSentences(content);
      if (items.length) next.rotationsAndClinical = items;
      continue;
    }
    if (key.includes('الاجراءات-او-التقنيات') || title.includes('الاجراءات او التقنيات تحت الاشراف')) {
      const items = splitProseSentences(content);
      if (items.length) next.supervisedProcedures = items;
      continue;
    }
    if (key.includes('البحث-وتحسين-الجوده') || title.includes('البحث وتحسين الجوده')) {
      const items = splitProseSentences(content);
      if (items.length) next.researchAndQuality = items;
      continue;
    }
    if (key.includes('الكفاءات-المستهدفه') || title.includes('الكفاءات المستهدفه')) {
      const items = splitProseSentences(content);
      if (items.length) next.targetCompetencies = items;
      continue;
    }
    if (key.includes('التخصصات-الدقيقه-او-المسارات') || title.includes('التخصصات الدقيقه او المسارات')) {
      const items = splitProseSentences(content);
      if (items.length) next.subSpecialties = items;
      continue;
    }
    if (key.includes('الاشراف-وبييه-التدريب') || title.includes('الاشراف وبييه التدريب')) {
      const items = splitProseSentences(content);
      if (items.length) next.supervisionAndEnvironment = items;
      continue;
    }
    if (key.includes('التقييم-ومتطلبات-الاكمال') || title.includes('التقييم ومتطلبات الاكمال')) {
      const items = splitProseSentences(content);
      if (items.length) next.assessmentAndCompletionRequirements = items;
      continue;
    }
    if (key.includes('الشهاده-او-الصفه-الناتجه') || title.includes('الشهاده او الصفه الناتجه')) {
      const items = splitProseSentences(content);
      if (items.length) next.resultingCertificate = items;
      continue;
    }
    if (key.includes('نطاق-الممارسه-والترخيص') || title.includes('نطاق الممارسه والترخيص')) {
      const prose = parseProse(content);
      if (prose) next.practiceScopeAndLicensing = prose;
      continue;
    }
    if (
      key.includes('العلاقه-بالاقامه') ||
      title.includes('العلاقه بالاقامه والبورد والدكتوراه')
    ) {
      const rows = parseMarkdownRows(content);
      const dataRows = rows.filter(
        (r, i) => r.length >= 2 && !(i === 0 && norm(r[0]).includes('المسار')),
      );
      if (dataRows.length) {
        next.relationToResidencyBoardPhD = dataRows.map((r) => ({
          pathway: r[0] ?? '',
          relation: r[1] ?? '',
        }));
      }
      continue;
    }
    if (key.includes('الزمالات-المشابهه') || title.includes('الزمالات المشابهه')) {
      const rows = parseMarkdownRows(content);
      const dataRows = rows.filter(
        (r, i) => r.length >= 2 && !(i === 0 && norm(r[0]).includes('الزماله')),
      );
      if (dataRows.length) {
        next.similarFellowships = dataRows.map((r) => ({
          name: r[0] ?? '',
          difference: r[1] ?? '',
        }));
      }
      continue;
    }

    // 5. Doctorate Stages
    if (key.includes('مراحل-برنامج-الدكتوراه') || key === 'program_stages' || title.includes('مراحل برنامج الدكتوراه')) {
      const items = parseBulletItems(content);
      if (items.length) next.programStages = items;
      continue;
    }

    // 6. Curriculum & Study Content (Bachelor / Master / Doctorate / Fellowship)
    if (
      key === 'study_content' ||
      key === norm('03-ماذا-يدرس-الطالب؟') ||
      title === norm('محتوى الدراسة') ||
      title === norm('ماذا يدرس الطالب؟')
    ) {
      const bullets = parseBulletItems(content);
      if (bullets.length) {
        next.whatYouWillStudy = bullets;
      } else {
        const prose = parseProse(content);
        if (prose) next.natureOfStudy = prose;
      }
      continue;
    }
    if (key.includes('المواد-التاسيسيه') || key === 'foundation_courses' || title.includes('المواد التاسيسيه')) {
      const items = parseBulletItems(content);
      if (items.length) next.foundationSubjects = items;
      continue;
    }
    if (
      key.includes('المواد-الاساسيه') ||
      key === 'core_courses' ||
      key === 'curriculum' ||
      key.includes('المقررات-الاساسيه') ||
      title.includes('المواد الاساسيه') ||
      title.includes('المقررات الاساسيه')
    ) {
      const practicalSplit = content.split(/\*\*الجانب العملي\s*:?\*\*|الجانب العملي\s*:/);
      const corePart = practicalSplit[0] ?? content;
      const coreItems = parseBulletItems(corePart);
      if (coreItems.length) next.coreSubjects = coreItems;

      if (practicalSplit[1]?.trim()) {
        const pBullets = parseBulletItems(practicalSplit[1]);
        if (pBullets.length) {
          next.practicalSide = pBullets;
        } else {
          const pProse = parseProse(practicalSplit[1]);
          if (pProse) next.practicalSideProse = pProse;
        }
      }
      continue;
    }
    if (key.includes('المقررات-الاختياريه') || title.includes('المقررات الاختياريه')) {
      const items = parseBulletItems(content);
      if (items.length) next.electiveSubjects = items;
      continue;
    }
    if (
      key === 'practical_training' ||
      key.includes('الجانب-العملي') ||
      title.includes('التدريب العملي') ||
      title.includes('الجانب العملي')
    ) {
      const bullets = parseBulletItems(content);
      if (bullets.length) {
        next.practicalSide = bullets;
      } else {
        const prose = parseProse(content);
        if (prose && !next.practicalSideProse) next.practicalSideProse = prose;
      }
      continue;
    }
    if (key === 'benefits' || title.includes('التدريب والمزايا')) {
      const prose = parseProse(content);
      if (prose) {
        next.fellowshipTrainingBenefits = prose;
        if (!next.duration) {
          const d = extractDurationPhrase(prose);
          if (d) next.duration = d;
        }
      }
      const bullets = parseBulletItems(content);
      if (bullets.length) next.rotationsAndClinical = bullets;
      continue;
    }
    if (key.includes('المعرفه-النظريه-المتقدمه') || title.includes('المعرفه النظريه المتقدمه')) {
      const items = parseBulletItems(content);
      if (items.length) next.advancedTheory = items;
      continue;
    }
    if (key.includes('مناهج-البحث') || key === 'research_methods' || title.includes('مناهج البحث والتحليل')) {
      const items = parseBulletItems(content);
      if (items.length) next.researchMethodologies = items;
      continue;
    }
    if (key.includes('الاخلاقيات-والنزاهه') || title.includes('الاخلاقيات والنزاهه العلميه')) {
      const items = parseBulletItems(content);
      if (items.length) next.ethicsAndIntegrity = items;
      continue;
    }

    // 7. Subspecialties / Research Areas / Tracks
    if (
      key.includes('المسارات-والتخصصات-الدقيقه') ||
      key.includes('مجالات-البحث-والتخصصات-الدقيقه') ||
      key === 'tracks' ||
      key === 'research_fields' ||
      title.includes('المسارات والتخصصات الدقيقه') ||
      title.includes('مجالات البحث والتخصصات الدقيقه')
    ) {
      const items = parseBulletItems(content);
      if (items.length) next.subSpecialties = items;
      continue;
    }

    // 8. Master Graduation Components / Doctorate Milestones
    if (key.includes('مكونات-التخرج') || key === 'completion_requirements' || title.includes('مكونات التخرج')) {
      const items = parseBulletItems(content);
      if (items.length) next.graduationRequirements = items;
      continue;
    }
    if (key.includes('الامتحان-التاهيلي') || key === 'milestones' || title.includes('الامتحان التاهيلي او الشامل')) {
      const prose = parseProse(content);
      if (prose) next.qualifyingExamInfo = prose;
      continue;
    }
    if (key.includes('مقترح-البحث') || title.includes('مقترح البحث ومرحله الترشح')) {
      const prose = parseProse(content);
      if (prose) next.researchProposalInfo = prose;
      continue;
    }
    if (key.includes('الاطروحه-والمساهمه') || key === 'dissertation' || title.includes('الاطروحه والمساهمه الاصليه')) {
      const prose = parseProse(content);
      if (prose) next.originalContributionInfo = prose;
      continue;
    }
    if (key.includes('الاشراف-والبييه') || title.includes('الاشراف والبييه البحثيه')) {
      const items = parseBulletItems(content);
      if (items.length) next.supervisionEnvironment = items;
      continue;
    }
    if (key.includes('متطلبات-البحث-والنشر') || title.includes('متطلبات البحث والنشر والتدريس')) {
      const items = parseBulletItems(content);
      if (items.length) next.researchPublishingTeaching = items;
      continue;
    }

    // 9. Skills
    if (
      key.includes('المهارات-') ||
      key === 'skills' ||
      key === 'advanced_skills' ||
      key === 'research_skills' ||
      title.includes('المهارات التخصصيه') ||
      title.includes('المهارات المتقدمه') ||
      title.includes('المهارات البحثيه')
    ) {
      const items = parseBulletItems(content);
      if (items.length) next.acquiredSkills = items;
      continue;
    }

    // 10. Work Fields & Related Jobs
    if (key.includes('مجالات-العمل') || title.includes('مجالات العمل بعد')) {
      const items = parseBulletItems(content);
      if (items.length) next.workFields = items;
      continue;
    }
    if (key.includes('اهم-الوظايف') || key === 'career_links' || title.includes('اهم الوظايف المرتبطه')) {
      const rows = parseMarkdownRows(content);
      const dataRows = rows.filter(
        (r, i) =>
          r.length >= 2 &&
          Boolean(r[0]?.trim()) &&
          !(i === 0 && norm(r[0]).includes('الوظيفه')),
      );
      if (dataRows.length) {
        next.relatedJobs = dataRows.map((r) => ({
          job: r[0] ?? '',
          entry: r[1] ?? '',
          matchRate: r[1] ?? '',
          notes: r[2] ?? 'ـ',
        }));
      }
      continue;
    }

    // 11. Postgraduate / Postdoctoral / Subsequent Pathways
    if (
      key.includes('اهم-تخصصات-الماجستير-المرتبطه') ||
      key.includes('الدكتوراه-المرتبطه') ||
      key === 'postgraduate_paths' ||
      key === 'doctoral_paths' ||
      title.includes('اهم تخصصات الماجستير المرتبطه') ||
      title === norm('الدكتوراه المرتبطة')
    ) {
      const items = parseBulletItems(content);
      if (items.length) next.postgraduateOpportunities = items;
      continue;
    }
    if (
      key === norm('08-فرص-الدراسات-العليا') ||
      key.includes('فرص-الدراسات-العليا') ||
      title === norm('فرص الدراسات العليا')
    ) {
      const prose = parseProse(content);
      if (prose) next.postgraduateOpportunitiesIntro = prose;
      continue;
    }
    if (key.includes('الزمالات-او-الاعتمادات') || title.includes('الزمالات او الاعتمادات المهنيه')) {
      const items = parseBulletItems(content);
      if (items.length) next.professionalCertifications = items;
      continue;
    }
    if (key.includes('ما-بعد-الدكتوراه') || title.includes('ما بعد الدكتوراه والمسارات اللاحقه')) {
      const items = parseBulletItems(content);
      if (items.length) next.postDoctoralOpportunities = items;
      continue;
    }

    // 12. Similar Majors / Bachelor Relation Table
    if (
      key.includes('التخصصات-المشابهه') ||
      key.includes('الدكتوراه-المشابهه') ||
      key === 'related_majors' ||
      title.includes('التخصصات المشابهه') ||
      title.includes('الدكتوراه المشابهه')
    ) {
      const rows = parseMarkdownRows(content);
      const dataRows = rows.filter(
        (r, i) =>
          r.length >= 2 &&
          Boolean(r[0]?.trim()) &&
          !(i === 0 && (norm(r[0]).includes('التخصص') || norm(r[1]).includes('الفرق'))),
      );
      if (dataRows.length) {
        next.similarMajors = dataRows.map((r) => ({
          name: r[0] ?? '',
          difference: r[1] ?? '',
        }));
      }
      continue;
    }
    if (key.includes('العلاقه-بتخصصات-البكالوريوس') || key === 'bachelor_links' || title.includes('العلاقه بتخصصات البكالوريوس')) {
      const rows = parseMarkdownRows(content);
      const dataRows = rows.filter(
        (r, i) =>
          r.length >= 2 &&
          Boolean(r[0]?.trim()) &&
          !(i === 0 && norm(r[0]).includes('نوع العلاقه')),
      );
      if (dataRows.length) {
        next.bachelorRelationRows = dataRows.map((r) => ({
          relationType: r[0] ?? '',
          majors: r[1] ?? '',
        }));
      }
      continue;
    }

    // 13. Academic & Professional Notice / Alert
    if (
      key === 'academic_notice' ||
      key.includes('التنبيه-') ||
      title.includes('التنبيه المهني') ||
      title.includes('التنبيه الاكاديمي')
    ) {
      const prose = parseProse(content);
      if (prose) {
        next.academicAlert = prose;
        next.professionalRegulatoryAlert = next.professionalRegulatoryAlert || prose;
      }
      continue;
    }
  }

  // Clean duplicate nameEn when identical to Arabic name
  if (next.nameEn && next.name && next.nameEn.trim() === next.name.trim()) {
    next.nameEn = '';
  }

  return next;
}
