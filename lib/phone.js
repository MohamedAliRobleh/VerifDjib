// Format djiboutien approximatif : indicatif +253 puis 8 chiffres, ou 8 chiffres locaux.
// A confirmer aupres des operateurs (Djibouti Telecom, Waafi) pour les prefixes exacts.
const OPERATOR_KEYWORDS = /d[\s-]?money|waafi|djibouti\s*telecom|\bdt\b/i;

function normalize(numero) {
  return (numero || '').replace(/[\s.-]/g, '');
}

export function isLikelyDjiboutiNumber(numero) {
  const n = normalize(numero);
  if (/^\+253\d{8}$/.test(n)) return true;
  if (/^253\d{8}$/.test(n)) return true;
  if (/^\d{8}$/.test(n)) return true;
  return false;
}

export function scorePhone(text, numero) {
  if (!numero) {
    return { score: 0, reasons: [] };
  }

  const reasons = [];
  let score = 0;
  const isLocal = isLikelyDjiboutiNumber(numero);
  const claimsOperator = OPERATOR_KEYWORDS.test(text || '');

  if (!isLocal && claimsOperator) {
    score += 35;
    reasons.push({
      id: 'numero_etranger_operateur',
      reason: `Le message se presente comme un operateur djiboutien mais provient du numero "${numero}", qui ne ressemble pas a un numero local (a confirmer).`,
      weight: 35
    });
  } else if (!isLocal) {
    score += 10;
    reasons.push({
      id: 'numero_etranger',
      reason: `Le numero "${numero}" ne ressemble pas a un numero djiboutien local (a confirmer).`,
      weight: 10
    });
  }

  return { score: Math.min(score, 100), reasons };
}
