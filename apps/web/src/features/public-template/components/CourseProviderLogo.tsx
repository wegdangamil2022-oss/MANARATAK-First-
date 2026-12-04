import React, { useState } from 'react';

const PLATFORM_LOGO_MATCHERS: Array<{ match: RegExp; file: string; bgClass?: string }> = [
  { match: /\bcursa\b/i, file: 'cursa.png' },
  { match: /microsoft/i, file: 'microsoft.png' },
  { match: /salesforce|trailhead/i, file: 'salesforce.png' },
  { match: /freecodecamp|free code camp/i, file: 'freecodecamp.png', bgClass: 'bg-[#0A0A23]' },
  { match: /openlearn|open university/i, file: 'openlearn.png' },
  { match: /escola virtual|ev\.g/i, file: 'evg.png' },
  { match: /simplilearn|skillup/i, file: 'simplilearn.png' },
  { match: /thai\s*mooc/i, file: 'thaimooc.png' },
  { match: /google/i, file: 'google.png' },
  { match: /codesignal/i, file: 'codesignal.png' },
  { match: /avasus/i, file: 'avasus.png' },
  { match: /\bfao\b/i, file: 'fao.png' },
  { match: /aprenda mais/i, file: 'aprendamais.png' },
  { match: /\bama\b|ed hub/i, file: 'ama.png' },
  { match: /capac[ií]tate/i, file: 'capacitate.png' },
  { match: /elsevier/i, file: 'elsevier.png' },
  { match: /medscape/i, file: 'medscape.png' },
  { match: /\bsap\b/i, file: 'sap.png' },
  { match: /linkedin/i, file: 'linkedin.png' },
  { match: /\bforage\b/i, file: 'forage.png' },
  { match: /eu academy|europa/i, file: 'eu-academy.png' },
  { match: /moodle/i, file: 'moodle.png' },
  { match: /futurelearn/i, file: 'futurelearn.png' },
  { match: /\bibm\b/i, file: 'ibm.png' },
  { match: /tesda/i, file: 'tesda.png' },
  { match: /eduopen/i, file: 'eduopen.png' },
  { match: /stanford/i, file: 'stanford.png' },
  { match: /saylor/i, file: 'saylor.png' },
  { match: /hubspot/i, file: 'hubspot.png' },
  { match: /boston university/i, file: 'boston-u.png' },
  { match: /openhpi/i, file: 'openhpi.png' },
  { match: /nextgenu/i, file: 'nextgenu.png' },
  { match: /open\s*vhb/i, file: 'openvhb.png' },
  { match: /\bfema\b/i, file: 'fema.png' },
  { match: /atlassian/i, file: 'atlassian.png' },
  { match: /stepik/i, file: 'stepik.png' },
  { match: /\bkaya\b/i, file: 'kaya.png' },
  { match: /maharatech|مهارة تك/i, file: 'maharatech.png' },
  { match: /unicef/i, file: 'unicef.png' },
  { match: /una-sus/i, file: 'unasus.png' },
  { match: /\bpaho\b/i, file: 'paho.png' },
  { match: /pru[eé]bat/i, file: 'pruebat.png' },
  { match: /fun\s*mooc/i, file: 'funmooc.png' },
  { match: /mycme/i, file: 'mycme.png' },
  { match: /atingi/i, file: 'atingi.png' },
  { match: /upgrad/i, file: 'upgrad.png' },
  { match: /global health/i, file: 'globalhealth.png' },
  { match: /dartmouth/i, file: 'dartmouth.png' },
  { match: /polimi/i, file: 'polimi.png' },
  { match: /\biaea\b/i, file: 'iaea.png' },
  { match: /\bwto\b/i, file: 'wto.png' },
  { match: /unodc/i, file: 'unodc.png' },
  { match: /itcilo/i, file: 'itcilo.png' },
  { match: /cisco/i, file: 'cisco.png' },
  { match: /semrush/i, file: 'semrush.png' },
  { match: /informea|unep/i, file: 'informea.png' },
  { match: /m[eé]xicox/i, file: 'mexicox.png' },
  { match: /hillsdale/i, file: 'hillsdale.png' },
  { match: /neo4j/i, file: 'neo4j.png' },
  { match: /\bsas\b/i, file: 'sas.png' },
  { match: /\bnau\b/i, file: 'nau.png' },
  { match: /undp/i, file: 'undp.png' },
  { match: /wolfram/i, file: 'wolfram.png' },
  { match: /acumen/i, file: 'acumen.png' },
  { match: /mongodb/i, file: 'mongodb.png' },
  { match: /\biom\b/i, file: 'iom.png' },
  { match: /lincs/i, file: 'lincs.png' },
  { match: /federica/i, file: 'federica.png' },
  { match: /oracle/i, file: 'oracle.png' },
  { match: /wipo/i, file: 'wipo.png' },
  { match: /santander/i, file: 'santander.png' },
  { match: /celonis/i, file: 'celonis.png' },
  { match: /matlab|mathworks/i, file: 'matlab.png' },
  { match: /hackerrank/i, file: 'hackerrank.png' },
  { match: /helsinki|mooc\.fi/i, file: 'helsinki.png' },
  { match: /qualys/i, file: 'qualys.png' },
  { match: /\baws\b/i, file: 'aws.png' },
  { match: /kaggle/i, file: 'kaggle.png' },
  { match: /harvard/i, file: 'harvard.png' },
  { match: /hugging\s*face/i, file: 'huggingface.png' },
  { match: /\byale\b/i, file: 'yale.png' },
  { match: /coursera/i, file: 'coursera.png' },
  { match: /\bedx\b/i, file: 'edx.png' },
  { match: /snowflake/i, file: 'snowflake.png' },
  { match: /\besri\b/i, file: 'esri.png' },
  { match: /\bpmi\b/i, file: 'pmi.png' },
  { match: /notion/i, file: 'notion.png' },
  { match: /redis/i, file: 'redis.png' },
  { match: /\bwho\b/i, file: 'who.png' },
  { match: /\bmake\b/i, file: 'make.png' },
  { match: /alteryx/i, file: 'alteryx.png' },
  { match: /dataiku/i, file: 'dataiku.png' },
  { match: /workato/i, file: 'workato.png' },
  { match: /unesco/i, file: 'unesco.png' },
  { match: /\bcdc\b/i, file: 'cdc.png' },
  { match: /openssf/i, file: 'openssf.png' },
];

function resolvePlatformLogo(provider: string): { file: string; bgClass?: string } | null {
  const clean = (provider || '').trim();
  if (!clean) return null;
  for (const entry of PLATFORM_LOGO_MATCHERS) {
    if (entry.match.test(clean)) return { file: entry.file, bgClass: entry.bgClass };
  }
  return null;
}

const BRANDED_SVG_PALETTES: Array<{ match: RegExp; bg: string; fg: string; label: string; sub?: string }> = [
  { match: /uipath/i, bg: '#FA4616', fg: '#FFFFFF', label: 'UiPath' },
  { match: /sena/i, bg: '#39A900', fg: '#FFFFFF', label: 'SENA' },
  { match: /e-?latih/i, bg: '#005A9C', fg: '#FFFFFF', label: 'e-LATiH' },
  { match: /sebrae/i, bg: '#0062AD', fg: '#FFFFFF', label: 'SEBRAE' },
  { match: /k-?mooc/i, bg: '#1D4ED8', fg: '#FFFFFF', label: 'K-MOOC' },
  { match: /edraak|إدراك/i, bg: '#1887C8', fg: '#FFFFFF', label: 'إدراك', sub: 'EDRAAK' },
  { match: /hp\s*life/i, bg: '#0096D6', fg: '#FFFFFF', label: 'HP', sub: 'LIFE' },
  { match: /fortinet/i, bg: '#EE3124', fg: '#FFFFFF', label: 'FORTI' },
  { match: /ifrc/i, bg: '#D52B1E', fg: '#FFFFFF', label: 'IFRC' },
  { match: /linux/i, bg: '#003778', fg: '#FFFFFF', label: 'LINUX' },
  { match: /world bank|ifc/i, bg: '#002244', fg: '#38BDF8', label: 'WB', sub: 'OLC' },
  { match: /ec-council/i, bg: '#B91C1C', fg: '#FFFFFF', label: 'EC-C' },
  { match: /bradesco/i, bg: '#CC092F', fg: '#FFFFFF', label: 'EV', sub: 'BRAD' },
  { match: /johns hopkins/i, bg: '#002D72', fg: '#FFFFFF', label: 'JHU' },
  { match: /unitar/i, bg: '#009EDB', fg: '#FFFFFF', label: 'UNITAR' },
  { match: /\bitu\b/i, bg: '#0072BC', fg: '#FFFFFF', label: 'ITU' },
  { match: /jmooc/i, bg: '#1E3A8A', fg: '#FFFFFF', label: 'JMOOC' },
  { match: /adbi/i, bg: '#005DAA', fg: '#FFFFFF', label: 'ADBI' },
  { match: /sence/i, bg: '#0039A6', fg: '#FFFFFF', label: 'SENCE' },
  { match: /niya|nigerian youth/i, bg: '#008751', fg: '#FFFFFF', label: 'NiYA' },
  { match: /un\s|united nations|cc:e-learn|un women|unssc/i, bg: '#009EDB', fg: '#FFFFFF', label: 'UN' },
];

export const CourseProviderLogo: React.FC<{ provider: string; className?: string }> = ({
  provider,
  className = 'w-full h-full',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const logo = resolvePlatformLogo(provider);

  if (logo && !imgFailed) {
    return (
      <div
        className={`${className} ${logo.bgClass || 'bg-white'} flex items-center justify-center rounded-full overflow-hidden`}
      >
        <img
          src={`/logos/platforms/${logo.file}`}
          alt={provider}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover rounded-full"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  for (const item of BRANDED_SVG_PALETTES) {
    if (item.match.test(provider || '')) {
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="50" cy="50" r="50" fill={item.bg} />
          <text
            x="50"
            y={item.sub ? '52' : '57'}
            textAnchor="middle"
            fill={item.fg}
            fontSize={item.label.length > 5 ? '17' : item.label.length > 3 ? '21' : '26'}
            fontWeight="900"
            fontFamily="'Cairo', sans-serif"
          >
            {item.label}
          </text>
          {item.sub && (
            <text
              x="50"
              y="74"
              textAnchor="middle"
              fill={item.fg}
              fillOpacity="0.88"
              fontSize="11"
              fontWeight="800"
              fontFamily="'Cairo', sans-serif"
            >
              {item.sub}
            </text>
          )}
        </svg>
      );
    }
  }

  const words = (provider || 'CO')
    .replace(/[()—–-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^(the|of|for|and|in|on|by)$/i.test(w));
  const badgeText =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : (words[0] || 'CO').slice(0, 3).toUpperCase();

  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="mnFallbackGrad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#142B5F" />
          <stop offset="100%" stopColor="#0E7C86" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="50" fill="url(#mnFallbackGrad)" />
      <circle cx="50" cy="50" r="43" stroke="#DFC276" strokeWidth="1.5" strokeOpacity="0.45" />
      <text
        x="50"
        y="58"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={badgeText.length > 2 ? '22' : '26'}
        fontWeight="900"
        fontFamily="'Cairo', sans-serif"
      >
        {badgeText}
      </text>
    </svg>
  );
};
