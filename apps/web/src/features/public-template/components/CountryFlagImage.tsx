import React, { useState } from 'react';
import { Globe2 } from 'lucide-react';

/**
 * Complete ISO-3166-1 alpha-2 resolver supporting Arabic names (with/without hamza/tamarbuta),
 * English names, common aliases, ISO-3 codes, and regional-indicator flag emojis.
 * Flags are served statically as crisp 1x1 SVGs from `/flags/{iso2}.svg`.
 */
const COUNTRY_ALIAS_TO_ISO2: Record<string, string> = {
  // Arab World
  'السعودية': 'sa', 'السعوديه': 'sa', 'المملكة العربية السعودية': 'sa', 'saudi': 'sa', 'saudi arabia': 'sa', 'ksa': 'sa', 'sau': 'sa',
  'اليمن': 'ye', 'الجمهورية اليمنية': 'ye', 'yemen': 'ye', 'yem': 'ye',
  'مصر': 'eg', 'جمهورية مصر العربية': 'eg', 'egypt': 'eg', 'egy': 'eg',
  'الإمارات': 'ae', 'الامارات': 'ae', 'الإمارات العربية المتحدة': 'ae', 'الامارات العربية المتحدة': 'ae', 'uae': 'ae', 'united arab emirates': 'ae', 'emirates': 'ae', 'are': 'ae', 'dubai': 'ae',
  'قطر': 'qa', 'qatar': 'qa', 'qat': 'qa',
  'الكويت': 'kw', 'kuwait': 'kw', 'kwt': 'kw',
  'البحرين': 'bh', 'bahrain': 'bh', 'bhr': 'bh',
  'عمان': 'om', 'عُمان': 'om', 'سلطنة عمان': 'om', 'سلطنة عُمان': 'om', 'oman': 'om', 'omn': 'om',
  'الأردن': 'jo', 'الاردن': 'jo', 'jordan': 'jo', 'jor': 'jo',
  'لبنان': 'lb', 'lebanon': 'lb', 'lbn': 'lb',
  'سوريا': 'sy', 'سورية': 'sy', 'syria': 'sy', 'syr': 'sy',
  'العراق': 'iq', 'iraq': 'iq', 'irq': 'iq',
  'فلسطين': 'ps', 'palestine': 'ps', 'pse': 'ps',
  'المغرب': 'ma', 'morocco': 'ma', 'mar': 'ma',
  'الجزائر': 'dz', 'algeria': 'dz', 'dza': 'dz',
  'تونس': 'tn', 'tunisia': 'tn', 'tun': 'tn',
  'ليبيا': 'ly', 'libya': 'ly', 'lby': 'ly',
  'السودان': 'sd', 'sudan': 'sd', 'sdn': 'sd',
  'موريتانيا': 'mr', 'mauritania': 'mr', 'mrt': 'mr',
  'الصومال': 'so', 'somalia': 'so', 'som': 'so',
  'جيبوتي': 'dj', 'djibouti': 'dj', 'dji': 'dj',
  'جزر القمر': 'km', 'comoros': 'km', 'com': 'km',

  // Major Study Abroad & Global Destinations
  'الصين': 'cn', 'china': 'cn', 'chn': 'cn', 'prc': 'cn', 'csc': 'cn', 'beijing': 'cn', 'shanghai': 'cn',
  'المملكة المتحدة': 'gb', 'المملكه المتحده': 'gb', 'بريطانيا': 'gb', 'إنجلترا': 'gb', 'انجلترا': 'gb', 'uk': 'gb', 'united kingdom': 'gb', 'britain': 'gb', 'great britain': 'gb', 'england': 'gb', 'gbr': 'gb', 'london': 'gb',
  'أيرلندا': 'ie', 'ايرلندا': 'ie', 'إيرلندا': 'ie', 'جمهورية أيرلندا': 'ie', 'ireland': 'ie', 'irl': 'ie', 'dublin': 'ie', 'دبلن': 'ie',
  'الولايات المتحدة': 'us', 'الولايات المتحده': 'us', 'الولايات المتحدة الأمريكية': 'us', 'أمريكا': 'us', 'امريكا': 'us', 'usa': 'us', 'united states': 'us', 'united states of america': 'us', 'america': 'us',
  'كندا': 'ca', 'canada': 'ca', 'can': 'ca',
  'أستراليا': 'au', 'استراليا': 'au', 'australia': 'au', 'aus': 'au',
  'نيوزيلندا': 'nz', 'new zealand': 'nz', 'nzl': 'nz',
  'ألمانيا': 'de', 'المانيا': 'de', 'germany': 'de', 'deu': 'de', 'daad': 'de',
  'فرنسا': 'fr', 'france': 'fr', 'fra': 'fr',
  'إيطاليا': 'it', 'ايطاليا': 'it', 'italy': 'it', 'ita': 'it',
  'إسبانيا': 'es', 'اسبانيا': 'es', 'spain': 'es', 'esp': 'es',
  'هولندا': 'nl', 'netherlands': 'nl', 'holland': 'nl', 'nld': 'nl',
  'السويد': 'se', 'sweden': 'se', 'swe': 'se',
  'النرويج': 'no', 'norway': 'no', 'nor': 'no',
  'الدنمارك': 'dk', 'denmark': 'dk', 'dnk': 'dk',
  'فنلندا': 'fi', 'finland': 'fi', 'fin': 'fi',
  'سويسرا': 'ch', 'switzerland': 'ch', 'che': 'ch',
  'النمسا': 'at', 'austria': 'at', 'aut': 'at',
  'بلجيكا': 'be', 'belgium': 'be', 'bel': 'be',
  'البرتغال': 'pt', 'portugal': 'pt', 'prt': 'pt',
  'اليونان': 'gr', 'greece': 'gr', 'grc': 'gr',
  'بولندا': 'pl', 'poland': 'pl', 'pol': 'pl',
  'التشيك': 'cz', 'جمهورية التشيك': 'cz', 'czech': 'cz', 'czechia': 'cz', 'czech republic': 'cz', 'cze': 'cz',
  'المجر': 'hu', 'هنغاريا': 'hu', 'hungary': 'hu', 'hun': 'hu',
  'رومانيا': 'ro', 'romania': 'ro', 'rou': 'ro',
  'بلغاريا': 'bg', 'bulgaria': 'bg', 'bgr': 'bg',
  'كرواتيا': 'hr', 'croatia': 'hr', 'hrv': 'hr',
  'سلوفاكيا': 'sk', 'slovakia': 'sk', 'svk': 'sk',
  'سلوفينيا': 'si', 'slovenia': 'si', 'svn': 'si',
  'صربيا': 'rs', 'serbia': 'rs', 'srb': 'rs',
  'البوسنة': 'ba', 'البوسنة والهرسك': 'ba', 'bosnia': 'ba', 'bih': 'ba',
  'ألبانيا': 'al', 'البانيا': 'al', 'albania': 'al', 'alb': 'al',
  'مقدونيا': 'mk', 'north macedonia': 'mk', 'mkd': 'mk',
  'الجبل الأسود': 'me', 'montenegro': 'me', 'mne': 'me',
  'قبرص': 'cy', 'cyprus': 'cy', 'cyp': 'cy',
  'مالطا': 'mt', 'malta': 'mt', 'mlt': 'mt',
  'لوكسمبورغ': 'lu', 'luxembourg': 'lu', 'lux': 'lu',
  'آيسلندا': 'is', 'أيسلندا': 'is', 'ايسلندا': 'is', 'iceland': 'is', 'isl': 'is',
  'إستونيا': 'ee', 'استونيا': 'ee', 'estonia': 'ee', 'est': 'ee',
  'لاتفيا': 'lv', 'latvia': 'lv', 'lva': 'lv',
  'ليتوانيا': 'lt', 'lithuania': 'lt', 'ltu': 'lt',
  'أوكرانيا': 'ua', 'اوكرانيا': 'ua', 'ukraine': 'ua', 'ukr': 'ua',
  'روسيا': 'ru', 'russia': 'ru', 'russian federation': 'ru', 'rus': 'ru',
  'بيلاروسيا': 'by', 'روسيا البيضاء': 'by', 'belarus': 'by', 'blr': 'by',
  'مولدوفا': 'md', 'moldova': 'md', 'mda': 'md',
  'جورجيا': 'ge', 'georgia': 'ge', 'geo': 'ge',
  'أرمينيا': 'am', 'ارمينيا': 'am', 'armenia': 'am', 'arm': 'am',
  'أذربيجان': 'az', 'اذربيجان': 'az', 'azerbaijan': 'az', 'aze': 'az',

  // Asia & Eurasia
  'تركيا': 'tr', 'turkey': 'tr', 'turkiye': 'tr', 'türkiye': 'tr', 'tur': 'tr',
  'ماليزيا': 'my', 'malaysia': 'my', 'mys': 'my',
  'اليابان': 'jp', 'japan': 'jp', 'jpn': 'jp',
  'كوريا الجنوبية': 'kr', 'كوريا': 'kr', 'south korea': 'kr', 'korea': 'kr', 'republic of korea': 'kr', 'kor': 'kr',
  'كوريا الشمالية': 'kp', 'north korea': 'kp', 'prk': 'kp',
  'سنغافورة': 'sg', 'سنغافوره': 'sg', 'singapore': 'sg', 'sgp': 'sg',
  'إندونيسيا': 'id', 'اندونيسيا': 'id', 'indonesia': 'id', 'idn': 'id',
  'تايلاند': 'th', 'تايلند': 'th', 'thailand': 'th', 'tha': 'th',
  'فيتنام': 'vn', 'vietnam': 'vn', 'vnm': 'vn',
  'الفلبين': 'ph', 'philippines': 'ph', 'phl': 'ph',
  'بروناي': 'bn', 'brunei': 'bn', 'brn': 'bn',
  'الهند': 'in', 'india': 'in', 'ind': 'in',
  'باكستان': 'pk', 'pakistan': 'pk', 'pak': 'pk',
  'بنغلاديش': 'bd', 'بنجلاديش': 'bd', 'bangladesh': 'bd', 'bgd': 'bd',
  'سريلانكا': 'lk', 'sri lanka': 'lk', 'lka': 'lk',
  'نيبال': 'np', 'nepal': 'np', 'npl': 'np',
  'إيران': 'ir', 'ايران': 'ir', 'iran': 'ir', 'irn': 'ir',
  'أفغانستان': 'af', 'افغانستان': 'af', 'afghanistan': 'af', 'afg': 'af',
  'كازاخستان': 'kz', 'kazakhstan': 'kz', 'kaz': 'kz',
  'أوزبكستان': 'uz', 'اوزبكستان': 'uz', 'uzbekistan': 'uz', 'uzb': 'uz',
  'قيرغيزستان': 'kg', 'kyrgyzstan': 'kg', 'kgz': 'kg',
  'طاجيكستان': 'tj', 'tajikistan': 'tj', 'tjk': 'tj',
  'تركمانستان': 'tm', 'turkmenistan': 'tm', 'tkm': 'tm',
  'منغوليا': 'mn', 'mongolia': 'mn', 'mng': 'mn',
  'تايوان': 'tw', 'taiwan': 'tw', 'twn': 'tw',
  'هونغ كونغ': 'hk', 'hong kong': 'hk', 'hkg': 'hk',
  'ماكاو': 'mo', 'macau': 'mo', 'macao': 'mo', 'mac': 'mo',
  'كمبوديا': 'kh', 'cambodia': 'kh', 'khm': 'kh',
  'ميانمار': 'mm', 'myanmar': 'mm', 'mmr': 'mm',
  'لاوس': 'la', 'laos': 'la', 'lao': 'la',
  'المالديف': 'mv', 'maldives': 'mv', 'mdv': 'mv',
  'بوتان': 'bt', 'bhutan': 'bt', 'btn': 'bt',

  // Americas
  'المكسيك': 'mx', 'mexico': 'mx', 'mex': 'mx',
  'البرازيل': 'br', 'brazil': 'br', 'bra': 'br',
  'الأرجنتين': 'ar', 'الارجنتين': 'ar', 'argentina': 'ar', 'arg': 'ar',
  'تشيلي': 'cl', 'chile': 'cl', 'chl': 'cl',
  'كولومبيا': 'co', 'colombia': 'co', 'col': 'co',
  'بيرو': 'pe', 'peru': 'pe', 'per': 'pe',
  'فنزويلا': 've', 'venezuela': 've', 'ven': 've',
  'الإكوادور': 'ec', 'الاكوادور': 'ec', 'ecuador': 'ec', 'ecu': 'ec',
  'الأوروغواي': 'uy', 'uruguay': 'uy', 'ury': 'uy',
  'باراغواي': 'py', 'paraguay': 'py', 'pry': 'py',
  'بوليفيا': 'bo', 'bolivia': 'bo', 'bol': 'bo',
  'كوبا': 'cu', 'cuba': 'cu', 'cub': 'cu',
  'بنما': 'pa', 'panama': 'pa', 'pan': 'pa',
  'كوستاريكا': 'cr', 'costa rica': 'cr', 'cri': 'cr',
  'غواتيمالا': 'gt', 'guatemala': 'gt', 'gtm': 'gt',
  'جامايكا': 'jm', 'jamaica': 'jm', 'jam': 'jm',
  'جمهورية الدومينيكان': 'do', 'dominican republic': 'do', 'dom': 'do',

  // Africa
  'جنوب أفريقيا': 'za', 'جنوب افريقيا': 'za', 'south africa': 'za', 'zaf': 'za',
  'نيجيريا': 'ng', 'nigeria': 'ng', 'nga': 'ng',
  'كينيا': 'ke', 'kenya': 'ke', 'ken': 'ke',
  'إثيوبيا': 'et', 'اثيوبيا': 'et', 'ethiopia': 'et', 'eth': 'et',
  'غانا': 'gh', 'ghana': 'gh', 'gha': 'gh',
  'تنزانيا': 'tz', 'tanzania': 'tz', 'tza': 'tz',
  'أوغندا': 'ug', 'اوغندا': 'ug', 'uganda': 'ug', 'uga': 'ug',
  'رواندا': 'rw', 'rwanda': 'rw', 'rwa': 'rw',
  'السنغال': 'sn', 'senegal': 'sn', 'sen': 'sn',
  'الكاميرون': 'cm', 'cameroon': 'cm', 'cmr': 'cm',
  'ساحل العاج': 'ci', 'ivory coast': 'ci', 'cote divoire': 'ci', 'civ': 'ci',
  'مالي': 'ml', 'mali': 'ml', 'mli': 'ml',
  'النيجر': 'ne', 'niger': 'ne', 'ner': 'ne',
  'تشاد': 'td', 'chad': 'td', 'tcd': 'td',
  'إريتريا': 'er', 'اريتريا': 'er', 'eritrea': 'er', 'eri': 'er',
  'أنغولا': 'ao', 'انغولا': 'ao', 'angola': 'ao', 'ago': 'ao',
  'موزمبيق': 'mz', 'mozambique': 'mz', 'moz': 'mz',
  'زيمبابوي': 'zw', 'zimbabwe': 'zw', 'zwe': 'zw',
  'زامبيا': 'zm', 'zambia': 'zm', 'zmb': 'zm',
  'ناميبيا': 'na', 'namibia': 'na', 'nam': 'na',
  'بوتسوانا': 'bw', 'botswana': 'bw', 'bwa': 'bw',
  'مدغشقر': 'mg', 'madagascar': 'mg', 'mdg': 'mg',
  'موريشيوس': 'mu', 'mauritius': 'mu', 'mus': 'mu',
  'الكونغو': 'cd', 'congo': 'cd', 'cod': 'cd',
  'الغابون': 'ga', 'gabon': 'ga', 'gab': 'ga',
  'بنين': 'bj', 'benin': 'bj', 'ben': 'bj',
  'توغو': 'tg', 'togo': 'tg', 'tgo': 'tg',
  'بوركينا فاسو': 'bf', 'burkina faso': 'bf', 'bfa': 'bf',
  'غينيا': 'gn', 'guinea': 'gn', 'gin': 'gn',
  'سيراليون': 'sl', 'sierra leone': 'sl', 'sle': 'sl',
  'ليبيريا': 'lr', 'liberia': 'lr', 'lbr': 'lr',
  'غامبيا': 'gm', 'gambia': 'gm', 'gmb': 'gm',
  'مالاوي': 'mw', 'malawi': 'mw', 'mwi': 'mw',
  'سيشل': 'sc', 'seychelles': 'sc', 'syc': 'sc',
  'الرأس الأخضر': 'cv', 'cape verde': 'cv', 'cpv': 'cv',
  'جنوب السودان': 'ss', 'south sudan': 'ss', 'ssd': 'ss',

  // Regions / Unions
  'الاتحاد الأوروبي': 'eu', 'الاتحاد الاوروبي': 'eu', 'أوروبا': 'eu', 'اوروبا': 'eu', 'european union': 'eu', 'europe': 'eu', 'erasmus': 'eu',
};

function normalizeLookupText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const NORMALIZED_ALIAS_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const [key, code] of Object.entries(COUNTRY_ALIAS_TO_ISO2)) {
    map[normalizeLookupText(key)] = code;
  }
  return map;
})();

function iso2FromFlagEmoji(emoji?: string): string | null {
  if (!emoji) return null;
  const chars = Array.from(emoji.trim());
  if (chars.length < 2) return null;
  const c0 = chars[0].codePointAt(0) ?? 0;
  const c1 = chars[1].codePointAt(0) ?? 0;
  if (c0 >= 0x1f1e6 && c0 <= 0x1f1ff && c1 >= 0x1f1e6 && c1 <= 0x1f1ff) {
    return String.fromCharCode(c0 - 0x1f1e6 + 97, c1 - 0x1f1e6 + 97);
  }
  return null;
}

export function resolveCountryIso2(input: {
  iso2Code?: string;
  countryName?: string;
  countryId?: string;
  flagEmoji?: string;
}): string | null {
  const direct = (input.iso2Code || '').trim().toLowerCase();
  if (/^[a-z]{2}$/.test(direct)) return direct === 'uk' ? 'gb' : direct;

  const fromEmoji = iso2FromFlagEmoji(input.flagEmoji);
  if (fromEmoji) return fromEmoji;

  const candidates = [input.countryName, input.countryId]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => normalizeLookupText(v));

  // 1. Exact lookup
  for (const cand of candidates) {
    if (NORMALIZED_ALIAS_MAP[cand]) return NORMALIZED_ALIAS_MAP[cand];
    if (/^[a-z]{2}$/.test(cand)) return cand === 'uk' ? 'gb' : cand;
  }

  // 2. Substring match (longest alias first to avoid false positives like 'om' or 'in')
  const combined = candidates.join(' ');
  const sortedKeys = Object.keys(NORMALIZED_ALIAS_MAP)
    .filter((k) => k.length >= 3)
    .sort((a, b) => b.length - a.length);
  for (const alias of sortedKeys) {
    if (combined.includes(alias)) {
      return NORMALIZED_ALIAS_MAP[alias];
    }
  }

  // 3. Token boundary match for 2-letter / short codes (uk, us, eu, ie, cn, de, sa, ae)
  const tokens = combined.split(/[^a-z\u0600-\u06FF]+/).filter(Boolean);
  for (const token of tokens) {
    if (NORMALIZED_ALIAS_MAP[token]) return NORMALIZED_ALIAS_MAP[token];
  }

  return null;
}

export const CountryFlagImage: React.FC<{
  countryId?: string;
  countryName: string;
  flagEmoji?: string;
  flagUrl?: string;
  iso2Code?: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}> = ({
  countryId = '',
  countryName,
  flagEmoji,
  flagUrl,
  iso2Code,
  className = 'w-full h-full object-cover rounded-full',
  loading = 'lazy',
}) => {
  const [staticFailed, setStaticFailed] = useState(false);
  const [customFailed, setCustomFailed] = useState(false);

  const resolvedIso2 = resolveCountryIso2({ iso2Code, countryName, countryId, flagEmoji });

  // 1. Prefer custom explicit URL if provided and valid
  if (flagUrl && /^(https?:\/\/|\/)/i.test(flagUrl) && !customFailed) {
    return (
      <img
        src={flagUrl}
        alt={countryName}
        loading={loading}
        decoding="async"
        className={className}
        onError={() => setCustomFailed(true)}
      />
    );
  }

  // 2. Canonical Cloudflare Edge static 1x1 world SVG flag (/flags/{iso2}.svg)
  if (resolvedIso2 && !staticFailed) {
    return (
      <img
        src={`/flags/${resolvedIso2}.svg`}
        alt={countryName}
        loading={loading}
        decoding="async"
        className={className}
        onError={() => setStaticFailed(true)}
      />
    );
  }

  if (flagEmoji) {
    return <span className="text-xl sm:text-2xl leading-none">{flagEmoji}</span>;
  }

  return <Globe2 className="w-5 h-5 text-[#142B5F] dark:text-[#38C6D4]" />;
};
