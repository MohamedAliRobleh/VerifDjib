const URL_PATTERN = /\bhttps?:\/\/[^\s<>"]+/gi;

const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'is.gd',
  'cutt.ly',
  'shorturl.at',
  'goo.gl',
  'rebrand.ly'
]);

// A confirmer : domaines supposes officiels, a verifier aupres de D-Money, Djibouti Telecom et Waafi.
const OFFICIAL_DOMAINS = ['d-money.dj', 'dt.dj', 'waafi.com'];

// Extensions de domaine tres frequemment utilisees pour des campagnes d'arnaque/spam
// a l'echelle mondiale (peu de cout, peu de verification a l'enregistrement), quelle
// que soit la langue du message autour du lien. Un signal faible a lui seul (beaucoup
// de sites legitimes existent aussi sur ces extensions), d'ou un poids modere plutot
// qu'une alerte maximale.
const TLDS_ABUS_FREQUENT = new Set([
  'buzz', 'top', 'xyz', 'click', 'link', 'work', 'rest', 'cyou', 'sbs', 'cfd', 'quest', 'icu', 'cam'
]);

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function extractUrls(text) {
  return text.match(URL_PATTERN) || [];
}

function scoreOneUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { score: 0, reasons: [] };
  }

  const reasons = [];
  let score = 0;
  const hostname = parsed.hostname.toLowerCase();

  if (parsed.username) {
    score += 30;
    reasons.push({
      id: 'url_trompeuse',
      reason: `Le lien affiche "${parsed.username}" avant le vrai domaine "${hostname}" pour tromper.`,
      weight: 30
    });
  }

  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
    score += 40;
    reasons.push({
      id: 'url_ip',
      reason: 'Le lien pointe vers une adresse IP brute plutot quun nom de domaine.',
      weight: 40
    });
  }

  if (URL_SHORTENERS.has(hostname)) {
    score += 25;
    reasons.push({
      id: 'url_raccourcie',
      reason: `Le lien passe par un raccourcisseur d'URL (${hostname}) qui masque la vraie destination.`,
      weight: 25
    });
  }

  const tld = hostname.split('.').pop();
  if (TLDS_ABUS_FREQUENT.has(tld)) {
    score += 20;
    reasons.push({
      id: 'url_tld_suspect',
      reason: `Le lien utilise une extension (".${tld}") tres frequemment utilisee pour des campagnes d'arnaque.`,
      weight: 20
    });
  }

  const isExactOfficial = OFFICIAL_DOMAINS.includes(hostname);
  if (!isExactOfficial) {
    for (const official of OFFICIAL_DOMAINS) {
      const distance = levenshtein(hostname, official);
      if (distance > 0 && distance <= 2) {
        score += 45;
        reasons.push({
          id: 'url_imitation',
          reason: `Le domaine "${hostname}" ressemble fortement a "${official}" (a confirmer) sans en etre identique.`,
          weight: 45
        });
        break;
      }
    }
  }

  return { score: Math.min(score, 100), reasons };
}

export function scoreLinks(text) {
  const safeText = text || '';
  const urls = extractUrls(safeText);
  let total = 0;
  const reasons = [];
  for (const url of urls) {
    const result = scoreOneUrl(url);
    total += result.score;
    reasons.push(...result.reasons);
  }
  return { score: Math.min(total, 100), reasons, urls };
}
