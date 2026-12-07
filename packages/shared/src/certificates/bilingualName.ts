/**
 * Deterministic Arabic <-> English student name transliteration & bilingual
 * certificate name resolver.
 *
 * Explicit student-confirmed names (recipientNameAr / recipientNameEn) always
 * take priority. When only one script is available, this utility produces a
 * clean transliteration in the opposite script so bilingual certificates never
 * display English text in the Arabic line or Arabic text in the English line.
 */

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;
const LATIN_CHAR_RE = /[A-Za-z]/;

export function hasArabicScript(value?: string | null): boolean {
  return Boolean(value && ARABIC_CHAR_RE.test(value));
}

export function hasLatinScript(value?: string | null): boolean {
  return Boolean(value && LATIN_CHAR_RE.test(value));
}

function normalizeArabicToken(token: string): string {
  return token
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip harakat & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

/** Curated dictionary of common Arabic given & family names (normalized Arabic -> English). */
const AR_TO_EN_DICT: Record<string, string> = {
  محمد: 'Mohammed',
  احمد: 'Ahmed',
  محمود: 'Mahmoud',
  مصطفي: 'Mustafa',
  علي: 'Ali',
  عمر: 'Omar',
  عثمان: 'Othman',
  ابوبكر: 'Abu Bakr',
  خالد: 'Khaled',
  طارق: 'Tarek',
  كريم: 'Karim',
  رامي: 'Rami',
  سامي: 'Sami',
  وليد: 'Walid',
  ياسر: 'Yasser',
  يوسف: 'Youssef',
  ابراهيم: 'Ibrahim',
  اسماعيل: 'Ismail',
  اسحاق: 'Ishaq',
  يعقوب: 'Yaqoub',
  حسن: 'Hassan',
  حسين: 'Hussein',
  فيصل: 'Faisal',
  سعود: 'Saud',
  فهد: 'Fahad',
  سلمان: 'Salman',
  سلطان: 'Sultan',
  ناصر: 'Nasser',
  منصور: 'Mansour',
  بدر: 'Badr',
  زياد: 'Ziad',
  انس: 'Anas',
  حمزة: 'Hamza',
  حمزه: 'Hamza',
  بلال: 'Bilal',
  سعد: 'Saad',
  سعيد: 'Saeed',
  عادل: 'Adel',
  هشام: 'Hisham',
  مروان: 'Marwan',
  نبيل: 'Nabil',
  سمير: 'Samir',
  ايمن: 'Ayman',
  يحيي: 'Yahya',
  زكريا: 'Zakaria',
  عيسي: 'Issa',
  موسي: 'Mousa',
  داود: 'Dawoud',
  سليمان: 'Sulaiman',
  جميل: 'Gamil',
  جمال: 'Jamal',
  كمال: 'Kamal',
  جلال: 'Jalal',
  وجدان: 'Wegdan',
  صالح: 'Saleh',
  صلاح: 'Salah',
  ماجد: 'Majed',
  مازن: 'Mazen',
  معاذ: 'Moaz',
  عمار: 'Ammar',
  عامر: 'Amer',
  عمرو: 'Amr',
  عبدالله: 'Abdullah',
  عبدالرحمن: 'Abdulrahman',
  عبدالعزيز: 'Abdulaziz',
  عبدالكريم: 'Abdulkarim',
  عبدالملك: 'Abdulmalik',
  عبدالمجيد: 'Abdulmajid',
  عبدالسلام: 'Abdulsalam',
  عبداللطيف: 'Abdullatif',
  عبدالناصر: 'Abdulnasser',
  عبدالاله: 'Abdulilah',
  عبد: 'Abdul',
  الله: 'Allah',
  الرحمن: 'Alrahman',
  العزيز: 'Alaziz',
  فارس: 'Fares',
  مهند: 'Mohannad',
  معتز: 'Moataz',
  نواف: 'Nawaf',
  تركي: 'Turki',
  راشد: 'Rashed',
  رشيد: 'Rashid',
  باسم: 'Bassem',
  بسام: 'Bassam',
  حسام: 'Hossam',
  عصام: 'Essam',
  عماد: 'Emad',
  اياد: 'Eyad',
  رائد: 'Raed',
  فؤاد: 'Fouad',
  فادي: 'Fadi',
  شادي: 'Shadi',
  هادي: 'Hadi',
  مهدي: 'Mahdi',
  امين: 'Amin',
  امير: 'Amir',
  بكر: 'Bakr',
  زيد: 'Zaid',
  ليث: 'Laith',
  غيث: 'Ghaith',
  سيف: 'Saif',
  اسامة: 'Osama',
  اسامه: 'Osama',
  حذيفة: 'Hudaifa',
  قاسم: 'Qasem',
  هاشم: 'Hashem',
  سارة: 'Sarah',
  ساره: 'Sarah',
  فاطمة: 'Fatima',
  فاطمه: 'Fatima',
  عائشة: 'Aisha',
  عائشه: 'Aisha',
  زينب: 'Zainab',
  مريم: 'Maryam',
  نور: 'Nour',
  نورة: 'Noura',
  نوره: 'Noura',
  سلمي: 'Salma',
  ريم: 'Reem',
  هدي: 'Huda',
  امل: 'Amal',
  اية: 'Aya',
  ايه: 'Aya',
  ندي: 'Nada',
  ليلي: 'Layla',
  دينا: 'Dina',
  رنا: 'Rana',
  مني: 'Mona',
  علا: 'Ola',
  مها: 'Maha',
  هالة: 'Hala',
  هاله: 'Hala',
  روان: 'Rawan',
  لجين: 'Lujain',
  جني: 'Jana',
  لمي: 'Lama',
  شهد: 'Shahd',
  غادة: 'Ghada',
  غاده: 'Ghada',
  عبير: 'Abeer',
  اميرة: 'Amira',
  اميره: 'Amira',
  اسماء: 'Asmaa',
  خديجة: 'Khadija',
  خديجه: 'Khadija',
  رقية: 'Ruqayyah',
  هاجر: 'Hajar',
  شيماء: 'Shaimaa',
  دعاء: 'Duaa',
  اسراء: 'Israa',
  ايمان: 'Iman',
  حنان: 'Hanan',
  سمر: 'Samar',
  رهف: 'Rahaf',
  رغد: 'Raghad',
  يارا: 'Yara',
  لينا: 'Lina',
  الاء: 'Alaa',
  بشرى: 'Bushra',
  بشري: 'Bushra',
  السروري: 'Al-Srory',
  الحربي: 'Al-Harbi',
  القحطاني: 'Al-Qahtani',
  العتيبي: 'Al-Otaibi',
  الغامدي: 'Al-Ghamdi',
  الزهراني: 'Al-Zahrani',
  الشمري: 'Al-Shammari',
  الدوسري: 'Al-Dosari',
  السبيعي: 'Al-Subaie',
  الشهري: 'Al-Shehri',
  المالكي: 'Al-Malki',
  العمري: 'Al-Omari',
  المطيري: 'Al-Mutairi',
  العنزي: 'Al-Anazi',
  اليافعي: 'Al-Yafei',
  الحضرمي: 'Al-Hadrami',
  الصنعاني: 'Al-Sanaani',
  العدني: 'Al-Adani',
  التعزي: 'Al-Taizzi',
  الهاشمي: 'Al-Hashimi',
  الشريف: 'Al-Sharif',
  المنصور: 'Al-Mansour',
  السيد: 'Al-Sayed',
};

/** Reverse English -> Arabic dictionary (lowercase English -> proper Arabic). */
const EN_TO_AR_DICT: Record<string, string> = {
  mohammed: 'محمد',
  muhammad: 'محمد',
  mohamed: 'محمد',
  mohammad: 'محمد',
  ahmed: 'أحمد',
  ahmad: 'أحمد',
  mahmoud: 'محمود',
  mahmood: 'محمود',
  mustafa: 'مصطفى',
  mostafa: 'مصطفى',
  ali: 'علي',
  omar: 'عمر',
  umar: 'عمر',
  othman: 'عثمان',
  usman: 'عثمان',
  khaled: 'خالد',
  khalid: 'خالد',
  tarek: 'طارق',
  tariq: 'طارق',
  karim: 'كريم',
  kareem: 'كريم',
  rami: 'رامي',
  ramy: 'رامي',
  sami: 'سامي',
  samy: 'سامي',
  walid: 'وليد',
  waleed: 'وليد',
  yasser: 'ياسر',
  yasir: 'ياسر',
  youssef: 'يوسف',
  yusuf: 'يوسف',
  yousef: 'يوسف',
  ibrahim: 'إبراهيم',
  ebrahim: 'إبراهيم',
  ismail: 'إسماعيل',
  hassan: 'حسن',
  hasan: 'حسن',
  hussein: 'حسين',
  hussain: 'حسين',
  faisal: 'فيصل',
  faysal: 'فيصل',
  saud: 'سعود',
  fahad: 'فهد',
  fahd: 'فهد',
  salman: 'سلمان',
  sultan: 'سلطان',
  nasser: 'ناصر',
  nasir: 'ناصر',
  mansour: 'منصور',
  mansoor: 'منصور',
  badr: 'بدر',
  ziad: 'زياد',
  zyad: 'زياد',
  anas: 'أنس',
  hamza: 'حمزة',
  bilal: 'بلال',
  saad: 'سعد',
  saeed: 'سعيد',
  said: 'سعيد',
  adel: 'عادل',
  adil: 'عادل',
  hisham: 'هشام',
  marwan: 'مروان',
  nabil: 'نبيل',
  nabeel: 'نبيل',
  samir: 'سمير',
  sameer: 'سمير',
  ayman: 'أيمن',
  yahya: 'يحيى',
  zakaria: 'زكريا',
  issa: 'عيسى',
  eisa: 'عيسى',
  mousa: 'موسى',
  musa: 'موسى',
  dawoud: 'داود',
  sulaiman: 'سليمان',
  suleiman: 'سليمان',
  gamil: 'جميل',
  jamil: 'جميل',
  jameel: 'جميل',
  gameel: 'جميل',
  jamal: 'جمال',
  gamal: 'جمال',
  kamal: 'كمال',
  jalal: 'جلال',
  wegdan: 'وجدان',
  wijdan: 'وجدان',
  wejdan: 'وجدان',
  saleh: 'صالح',
  salih: 'صالح',
  salah: 'صلاح',
  majed: 'ماجد',
  majid: 'ماجد',
  mazen: 'مازن',
  moaz: 'معاذ',
  ammar: 'عمار',
  amer: 'عامر',
  amr: 'عمرو',
  abdullah: 'عبد الله',
  abdallah: 'عبد الله',
  abdulrahman: 'عبد الرحمن',
  abdelrahman: 'عبد الرحمن',
  abdulaziz: 'عبد العزيز',
  abdelaziz: 'عبد العزيز',
  abdulkarim: 'عبد الكريم',
  abdulmalik: 'عبد الملك',
  abdulmajid: 'عبد المجيد',
  abdulsalam: 'عبد السلام',
  fares: 'فارس',
  faris: 'فارس',
  mohannad: 'مهند',
  muhannad: 'مهند',
  moataz: 'معتز',
  nawaf: 'نواف',
  turki: 'تركي',
  rashed: 'راشد',
  rashid: 'رشيد',
  bassem: 'باسم',
  basem: 'باسم',
  bassam: 'بسام',
  hossam: 'حسام',
  husam: 'حسام',
  essam: 'عصام',
  isam: 'عصام',
  emad: 'عماد',
  imad: 'عماد',
  eyad: 'إياد',
  iyad: 'إياد',
  raed: 'رائد',
  fouad: 'فؤاد',
  fuad: 'فؤاد',
  fadi: 'فادي',
  shadi: 'شادي',
  hadi: 'هادي',
  mahdi: 'مهدي',
  amin: 'أمين',
  ameen: 'أمين',
  amir: 'أمير',
  ameer: 'أمير',
  bakr: 'بكر',
  zaid: 'زيد',
  zayd: 'زيد',
  laith: 'ليث',
  ghaith: 'غيث',
  saif: 'سيف',
  osama: 'أسامة',
  usama: 'أسامة',
  qasem: 'قاسم',
  qasim: 'قاسم',
  hashem: 'هاشم',
  hashim: 'هاشم',
  sarah: 'سارة',
  sara: 'سارة',
  fatima: 'فاطمة',
  fatma: 'فاطمة',
  aisha: 'عائشة',
  aysha: 'عائشة',
  zainab: 'زينب',
  zeinab: 'زينب',
  maryam: 'مريم',
  mariam: 'مريم',
  nour: 'نور',
  noor: 'نور',
  noura: 'نورة',
  nora: 'نورة',
  salma: 'سلمى',
  reem: 'ريم',
  huda: 'هدى',
  amal: 'أمل',
  aya: 'آية',
  ayah: 'آية',
  nada: 'ندى',
  layla: 'ليلى',
  laila: 'ليلى',
  leila: 'ليلى',
  dina: 'دينا',
  rana: 'رنا',
  mona: 'منى',
  muna: 'منى',
  ola: 'علا',
  maha: 'مها',
  hala: 'هالة',
  rawan: 'روان',
  lujain: 'لجين',
  jana: 'جنى',
  lama: 'لمى',
  shahd: 'شهد',
  ghada: 'غادة',
  abeer: 'عبير',
  amira: 'أميرة',
  ameera: 'أميرة',
  asmaa: 'أسماء',
  asma: 'أسماء',
  khadija: 'خديجة',
  khadijah: 'خديجة',
  ruqayyah: 'رقية',
  hajar: 'هاجر',
  shaimaa: 'شيماء',
  duaa: 'دعاء',
  israa: 'إسراء',
  esraa: 'إسراء',
  iman: 'إيمان',
  eman: 'إيمان',
  hanan: 'حنان',
  samar: 'سمر',
  rahaf: 'رهف',
  raghad: 'رغد',
  yara: 'يارا',
  lina: 'لينا',
  leena: 'لينا',
  alaa: 'آلاء',
  bushra: 'بشرى',
  alsrory: 'السروري',
  'al-srory': 'السروري',
  alsururi: 'السروري',
  alharbi: 'الحربي',
  'al-harbi': 'الحربي',
  alqahtani: 'القحطاني',
  'al-qahtani': 'القحطاني',
  alotaibi: 'العتيبي',
  'al-otaibi': 'العتيبي',
  alghamdi: 'الغامدي',
  'al-ghamdi': 'الغامدي',
  alzahrani: 'الزهراني',
  'al-zahrani': 'الزهراني',
  alshammari: 'الشمري',
  'al-shammari': 'الشمري',
  aldosari: 'الدوسري',
  'al-dosari': 'الدوسري',
  alsubaie: 'السبيعي',
  'al-subaie': 'السبيعي',
  alshehri: 'الشهري',
  'al-shehri': 'الشهري',
  almalki: 'المالكي',
  'al-malki': 'المالكي',
  alomari: 'العمري',
  'al-omari': 'العمري',
  almutairi: 'المطيري',
  'al-mutairi': 'المطيري',
  alanazi: 'العنزي',
  'al-anazi': 'العنزي',
  alyafei: 'اليافعي',
  'al-yafei': 'اليافعي',
  alhadrami: 'الحضرمي',
  'al-hadrami': 'الحضرمي',
  alsanaani: 'الصنعاني',
  'al-sanaani': 'الصنعاني',
  aladani: 'العدني',
  'al-adani': 'العدني',
  altaizzi: 'التعزي',
  'al-taizzi': 'التعزي',
  alhashimi: 'الهاشمي',
  'al-hashimi': 'الهاشمي',
  alsharif: 'الشريف',
  'al-sharif': 'الشريف',
  almansour: 'المنصور',
  'al-mansour': 'المنصور',
  alsayed: 'السيد',
  'al-sayed': 'السيد',
  student: 'طالب',
  learner: 'متدرّب',
};

const AR_LETTER_MAP: Record<string, string> = {
  ا: 'a',
  أ: 'a',
  إ: 'i',
  آ: 'aa',
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  ة: 'a',
  و: 'w',
  ؤ: 'u',
  ي: 'i',
  ى: 'a',
  ئ: 'i',
  ء: '',
};

function titleCaseWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function transliterateArabicToEnglish(arabicName: string): string {
  const cleaned = arabicName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  if (!hasArabicScript(cleaned)) return cleaned;

  const rawTokens = cleaned.split(' ');
  const out: string[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    const raw = rawTokens[i];
    const norm = normalizeArabicToken(raw);

    // Handle compound "عبد <name>"
    if (norm === 'عبد' && i + 1 < rawTokens.length) {
      const combined = normalizeArabicToken(raw + rawTokens[i + 1]);
      if (AR_TO_EN_DICT[combined]) {
        out.push(AR_TO_EN_DICT[combined]);
        i++;
        continue;
      }
    }

    if (AR_TO_EN_DICT[norm]) {
      out.push(AR_TO_EN_DICT[norm]);
      continue;
    }

    let prefix = '';
    let stem = norm;
    if (stem.startsWith('ال') && stem.length > 3) {
      prefix = 'Al-';
      stem = stem.slice(2);
      if (AR_TO_EN_DICT[stem]) {
        out.push(`${prefix}${AR_TO_EN_DICT[stem]}`);
        continue;
      }
    }

    let latin = '';
    for (let j = 0; j < stem.length; j++) {
      const ch = stem[j];
      if (ch === 'و' && j > 0) {
        latin += j === stem.length - 1 ? 'o' : 'ou';
      } else if (ch === 'ي' && j === 0) {
        latin += 'y';
      } else if (ch === 'ي' && j === stem.length - 1) {
        latin += 'i';
      } else {
        latin += AR_LETTER_MAP[ch] ?? ch;
      }
    }
    const formatted = titleCaseWord(latin.replace(/([a-z])\1{2,}/gi, '$1$1'));
    out.push(prefix ? `${prefix}${formatted}` : formatted);
  }

  return out.filter(Boolean).join(' ');
}

export function transliterateEnglishToArabic(englishName: string): string {
  const cleaned = englishName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  if (hasArabicScript(cleaned) && !hasLatinScript(cleaned)) return cleaned;

  const rawTokens = cleaned.split(' ');
  const out: string[] = [];

  for (const raw of rawTokens) {
    const lower = raw.toLowerCase().replace(/[^a-z-]/g, '');
    if (!lower) continue;

    if (EN_TO_AR_DICT[lower]) {
      out.push(EN_TO_AR_DICT[lower]);
      continue;
    }

    let prefix = '';
    let stem = lower;
    if ((stem.startsWith('al-') || stem.startsWith('el-')) && stem.length > 4) {
      prefix = 'ال';
      stem = stem.slice(3);
      if (EN_TO_AR_DICT[stem]) {
        out.push(`${prefix}${EN_TO_AR_DICT[stem]}`);
        continue;
      }
    } else if ((stem.startsWith('al') || stem.startsWith('el')) && stem.length > 4) {
      const candidate = stem.slice(2);
      if (EN_TO_AR_DICT[candidate]) {
        out.push(`ال${EN_TO_AR_DICT[candidate]}`);
        continue;
      }
    }

    let ar = '';
    let i = 0;
    while (i < stem.length) {
      const pair = stem.slice(i, i + 2);
      if (pair === 'sh') { ar += 'ش'; i += 2; continue; }
      if (pair === 'kh') { ar += 'خ'; i += 2; continue; }
      if (pair === 'gh') { ar += 'غ'; i += 2; continue; }
      if (pair === 'th') { ar += 'ث'; i += 2; continue; }
      if (pair === 'dh') { ar += 'ذ'; i += 2; continue; }
      if (pair === 'ph') { ar += 'ف'; i += 2; continue; }
      if (pair === 'ch') { ar += 'تش'; i += 2; continue; }
      if (pair === 'oo' || pair === 'ou') { ar += 'و'; i += 2; continue; }
      if (pair === 'ee' || pair === 'ea' || pair === 'ie') { ar += 'ي'; i += 2; continue; }
      if (pair === 'aa') { ar += 'ا'; i += 2; continue; }

      const ch = stem[i];
      const isStart = i === 0;
      const isEnd = i === stem.length - 1;
      const map: Record<string, string> = {
        a: isStart ? 'أ' : 'ا',
        b: 'ب',
        c: 'ك',
        d: 'د',
        e: isStart ? 'إ' : isEnd ? 'ي' : '',
        f: 'ف',
        g: 'ج',
        h: 'ه',
        i: isStart ? 'إ' : 'ي',
        j: 'ج',
        k: 'ك',
        l: 'ل',
        m: 'م',
        n: 'ن',
        o: 'و',
        p: 'ب',
        q: 'ق',
        r: 'ر',
        s: 'س',
        t: 'ت',
        u: isStart ? 'أ' : 'و',
        v: 'ف',
        w: 'و',
        x: 'كس',
        y: 'ي',
        z: 'ز',
        '-': '',
      };
      ar += map[ch] ?? ch;
      i++;
    }
    out.push(`${prefix}${ar}`);
  }

  return out.filter(Boolean).join(' ');
}

export interface BilingualStudentNameResult {
  ar: string;
  en: string;
  arAutoGenerated: boolean;
  enAutoGenerated: boolean;
}

/**
 * Guarantees a bilingual pair `{ ar, en }` for official certificates.
 * Explicit overrides always win; missing side is transliterated cleanly.
 */
export function resolveBilingualStudentName(input: {
  primaryName?: string | null;
  nameAr?: string | null;
  nameEn?: string | null;
}): BilingualStudentNameResult {
  const explicitAr = input.nameAr?.trim() || '';
  const explicitEn = input.nameEn?.trim() || '';
  const primary = input.primaryName?.trim() || '';

  let ar = explicitAr;
  let en = explicitEn;
  let arAutoGenerated = false;
  let enAutoGenerated = false;

  if (!ar && primary) {
    if (hasArabicScript(primary)) {
      ar = primary;
    } else if (hasLatinScript(primary)) {
      ar = transliterateEnglishToArabic(primary);
      arAutoGenerated = true;
    } else {
      ar = primary;
    }
  }

  if (!en && primary) {
    if (hasLatinScript(primary) && !hasArabicScript(primary)) {
      en = primary;
    } else if (hasArabicScript(primary)) {
      en = transliterateArabicToEnglish(primary);
      enAutoGenerated = true;
    } else {
      en = primary;
    }
  }

  if (!ar && en) {
    ar = transliterateEnglishToArabic(en);
    arAutoGenerated = true;
  }
  if (!en && ar) {
    en = transliterateArabicToEnglish(ar);
    enAutoGenerated = true;
  }

  return {
    ar: ar || 'اسم المتدرّب',
    en: en || 'Student Name',
    arAutoGenerated,
    enAutoGenerated,
  };
}
