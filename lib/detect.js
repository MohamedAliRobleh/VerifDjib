import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scoreRules } from './rules.js';
import { scoreLinks } from './links.js';
import { scorePhone } from './phone.js';
import { trainClassifier, classify } from './bayes.js';
import { normalizeText } from './normalize.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const trainingPath = path.join(__dirname, '..', 'data', 'training-messages.json');
const trainingData = JSON.parse(fs.readFileSync(trainingPath, 'utf-8'));
const bayesModel = trainClassifier(trainingData.exemples);

const DANGER_THRESHOLD = 60;
const SUSPECT_THRESHOLD = 30;

const ADVICE = {
  danger: "Ne repondez pas et ne cliquez sur aucun lien : ce message presente plusieurs signes clairs d'arnaque.",
  suspect: 'Restez prudent : ce message a des signes suspects. Ne partagez jamais de code ou de mot de passe.',
  ok: "Aucun signe d'arnaque detecte, mais restez prudent avec toute demande de code ou d'argent."
};

export function detectMessage({ text, numero } = {}) {
  const safeText = text || '';
  // Normalise une seule fois ici (abreviations SMS, contractions) et partage le
  // resultat entre les regles et le classifieur bayesien, qui en ont tous deux
  // besoin, pour eviter de refaire le meme travail deux fois par message.
  const normalized = normalizeText(safeText);

  const rules = scoreRules(normalized);
  const links = scoreLinks(safeText);
  const phone = scorePhone(safeText, numero);
  const bayes = classify(bayesModel, normalized);

  const score = Math.min(
    100,
    Math.round(rules.score + links.score * 0.6 + phone.score * 0.6 + bayes.probability * 40)
  );

  let verdict = 'ok';
  if (score >= DANGER_THRESHOLD) verdict = 'danger';
  else if (score >= SUSPECT_THRESHOLD) verdict = 'suspect';

  const reasons = [...rules.reasons, ...links.reasons, ...phone.reasons].sort(
    (a, b) => b.weight - a.weight
  );

  return {
    score,
    verdict,
    advice: ADVICE[verdict],
    reasons: reasons.map((r) => r.reason),
    details: {
      ruleScore: rules.score,
      linkScore: links.score,
      phoneScore: phone.score,
      bayesProbability: Number(bayes.probability.toFixed(3)),
      urls: links.urls
    }
  };
}
