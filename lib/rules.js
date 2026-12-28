const MOTS_CODE =
  /\b(code secret|code confidentiel|code pin|pin|mot de passe|code otp|code de verification|code re[cç]u)\b/i;
const VERBES_SOLLICITATION = [
  'donnez',
  'donner',
  'donne',
  'envoyez',
  'envoyer',
  'communiquez',
  'communiquer',
  'partagez',
  'partager',
  'indiquez',
  'indiquer',
  'transmettez',
  'transmettre',
  'confirmez',
  'confirmer'
];
const VERBE_SOLLICITATION_RE = new RegExp(`\\b(${VERBES_SOLLICITATION.join('|')})\\b`, 'gi');
const NEGATION_RE = /\b(ne|n['’]|jamais|pas)\b/i;

// Scam classique du "faux remboursement" en mobile money : un SMS pretend qu'une
// erreur de transfert ou un blocage ouvre droit a un remboursement, et demande de
// composer un code USSD (ex: *123*1234#) pour le recevoir. En realite, composer ce
// code declenche souvent un vrai transfert sortant. Le code USSD seul ne suffit pas
// (consulter son solde via *123# est un usage normal) : il faut le narratif suspect
// (remboursement/erreur/blocage/annulation) en plus pour declencher la regle.
const USSD_CODE_RE = /\*\d+\*[^#\s]{0,20}#/;
const VERBE_COMPOSITION_RE = /\b(composez|composer|tapez|appelez|faites)\b/i;
const NARRATIF_REMBOURSEMENT_RE = /\b(remboursement|rembours[ée]e?|erreur de transfert|annul(?:e|ee|ation)|transaction annul[ée]e|bloqu[ée]e?)\b/i;

function detecteCodeUssdSuspect(text) {
  return USSD_CODE_RE.test(text) && VERBE_COMPOSITION_RE.test(text) && NARRATIF_REMBOURSEMENT_RE.test(text);
}

// Capte les orthographes deformees d'une marque connue (ex: "waaf1", "dmoneyy")
// sans penaliser l'orthographe correcte, que des messages tout a fait legitimes
// emploient naturellement en citant la marque par son vrai nom.
const MARQUE_DEFORMEE_RE = /\bd[\s._-]?m[o0]n[ée]y{1,2}\b|\bwaaf[il1]{1,2}\b/gi;
const FORMES_CORRECTES = new Set(['dmoney', 'waafi']);

function detecteMarqueDeformee(text) {
  for (const correspondance of text.matchAll(MARQUE_DEFORMEE_RE)) {
    const brut = correspondance[0].toLowerCase().replace(/[\s._-]/g, '');
    if (!FORMES_CORRECTES.has(brut)) return true;
  }
  return false;
}

// Un vrai code envoye par un service ("Votre code est 482913") ne doit pas
// declencher cette regle ; seule une demande explicite ("donnez votre code",
// "merci de nous le transmettre") le doit. On cherche un verbe de sollicitation
// n'importe ou dans le message (pas seulement juste avant/apres le mot-code, pour
// capter aussi les formulations plus longues), sauf s'il est precede d'une
// negation ("ne ... jamais partager") qui en fait un conseil, pas une demande.
function detecteDemandeDeCode(text) {
  if (!MOTS_CODE.test(text)) return false;

  VERBE_SOLLICITATION_RE.lastIndex = 0;
  let match;
  while ((match = VERBE_SOLLICITATION_RE.exec(text))) {
    const debutFenetre = Math.max(0, match.index - 25);
    const precedent = text.slice(debutFenetre, match.index);
    if (!NEGATION_RE.test(precedent)) {
      return true;
    }
  }
  return false;
}

const RULES = [
  {
    id: 'demande_code',
    test: detecteDemandeDeCode,
    weight: 35,
    reason: 'Demande un code secret, un PIN ou un mot de passe : un service officiel ne le demande jamais.'
  },
  {
    id: 'gain_loterie',
    pattern: /\b(vous avez gagn[ée]|f[ée]licitations?|loterie|tombola|cadeau gratuit)\b/i,
    weight: 25,
    reason: "Annonce un gain ou un cadeau inattendu, signe classique d'arnaque."
  },
  {
    id: 'compte_bloque',
    pattern: /\bcompte\b[^.]{0,30}\b(bloqu[ée]e?|suspendu)\b|\bcarte\b[^.]{0,30}\bbloqu[ée]e?\b/i,
    weight: 30,
    reason: 'Pretend que votre compte ou carte est bloque pour vous faire agir vite.'
  },
  {
    id: 'urgence',
    pattern: /\b(urgent|urgence|imm[ée]diatement|maintenant|dans les?\s*\d+\s*(h|heures?|jours?)|dernier d[ée]lai)\b/i,
    weight: 15,
    reason: "Cree un sentiment d'urgence pour empecher de reflechir."
  },
  {
    id: 'code_ussd',
    test: detecteCodeUssdSuspect,
    weight: 35,
    reason: 'Demande de composer un code USSD (*...#) suite a un pretendu remboursement ou blocage : une vraie transaction mobile money ne se confirme jamais ainsi par SMS.'
  },
  {
    id: 'demande_argent',
    pattern: /\b(transf[ée]rez?|envoyez?|payez?|versez?)\b[^.]{0,30}\b(argent|frais|fdj|francs?)\b/i,
    weight: 20,
    reason: "Demande d'envoyer de l'argent ou de payer des frais."
  },
  {
    id: 'marque_deformee',
    test: detecteMarqueDeformee,
    weight: 15,
    reason: 'Imite le nom d\'un operateur connu avec une orthographe deformee.'
  }
];

// Attend un texte deja normalise (lib/normalize.js) : detect.js normalise une
// seule fois en amont et partage le resultat avec le classifieur bayesien.
export function scoreRules(text) {
  const safeText = text || '';
  let score = 0;
  const reasons = [];
  for (const rule of RULES) {
    const matches = rule.test ? rule.test(safeText) : rule.pattern.test(safeText);
    if (matches) {
      score += rule.weight;
      reasons.push({ id: rule.id, reason: rule.reason, weight: rule.weight });
    }
  }
  return { score: Math.min(score, 100), reasons };
}
