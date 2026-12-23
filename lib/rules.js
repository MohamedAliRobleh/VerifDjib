const RULES = [
  {
    id: 'demande_code',
    pattern: /\b(code secret|code confidentiel|code pin|\bpin\b|mot de passe|code otp|code de verification)\b/i,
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
    pattern: /\b(compte\s+\w*\s*(bloqu[ée]|suspendu)|carte\s+\w*\s*bloqu[ée]e?)\b/i,
    weight: 30,
    reason: 'Pretend que votre compte ou carte est bloque pour vous faire agir vite.'
  },
  {
    id: 'urgence',
    pattern: /\b(urgent|imm[ée]diatement|dans les?\s*\d+\s*(h|heures?|jours?)|dernier d[ée]lai)\b/i,
    weight: 15,
    reason: "Cree un sentiment d'urgence pour empecher de reflechir."
  },
  {
    id: 'demande_argent',
    pattern: /\b(transf[ée]rez?|envoyez?|payez?|versez?)\b[^.]{0,30}\b(argent|frais|fdj|francs?)\b/i,
    weight: 20,
    reason: "Demande d'envoyer de l'argent ou de payer des frais."
  },
  {
    id: 'marque_deformee',
    pattern: /\bd[\s-]?m[o0]n[ée]y{1,2}\b|\bwaaf[il1]\b/i,
    weight: 15,
    reason: 'Imite le nom d\'un operateur connu avec une orthographe deformee.'
  }
];

export function scoreRules(text) {
  const safeText = text || '';
  let score = 0;
  const reasons = [];
  for (const rule of RULES) {
    if (rule.pattern.test(safeText)) {
      score += rule.weight;
      reasons.push({ id: rule.id, reason: rule.reason, weight: rule.weight });
    }
  }
  return { score: Math.min(score, 100), reasons };
}
