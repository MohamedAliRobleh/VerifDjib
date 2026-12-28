import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scoreRules } from './rules.js';
import { scoreLinks } from './links.js';
import { scorePhone, extractNumeroFromText, normalize } from './phone.js';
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
  ok: "Aucun signe d'arnaque detecte, mais restez prudent avec toute demande de code ou d'argent.",
  // Verdict "ok" (sous le seuil "suspect"), mais au moins un signal isole a quand
  // meme ete detecte (ex: lien suspect dans un texte que le reste du moteur ne
  // comprend pas, comme une langue non geree) : ne jamais affirmer "aucun signe"
  // alors qu'un element est liste juste en dessous, ce qui serait contradictoire.
  ok_avec_signal:
    "Aucun signe fort d'arnaque dans l'ensemble du message, mais un element isole a retenu notre attention (voir ci-dessous) : restez prudent."
};

export function detectMessage({ text, numero, confirmedNumbers = [] } = {}) {
  const safeText = text || '';
  // Normalise une seule fois ici (abreviations SMS, contractions) et partage le
  // resultat entre les regles et le classifieur bayesien, qui en ont tous deux
  // besoin, pour eviter de refaire le meme travail deux fois par message.
  const normalized = normalizeText(safeText);

  const rules = scoreRules(normalized);
  const links = scoreLinks(safeText);
  const phone = scorePhone(safeText, numero);
  const bayes = classify(bayesModel, normalized);

  let score = Math.min(
    100,
    Math.round(rules.score + links.score * 0.6 + phone.score * 0.6 + bayes.probability * 40)
  );

  let verdict = 'ok';
  if (score >= DANGER_THRESHOLD) verdict = 'danger';
  else if (score >= SUSPECT_THRESHOLD) verdict = 'suspect';

  // Cliquer un lien est une action instantanee et irreversible, contrairement a un
  // texte qu'on peut continuer a juger : un lien juge suspect (raccourcisseur,
  // imitation de marque, extension a risque, astuce @...) fait donc remonter le
  // verdict a "suspect" au minimum, meme si le score global agrege reste sous le
  // seuil (ex : texte dans une langue que le reste du moteur ne comprend pas).
  if (verdict === 'ok' && links.reasons.length > 0) verdict = 'suspect';

  const reasons = [...rules.reasons, ...links.reasons, ...phone.reasons].sort(
    (a, b) => b.weight - a.weight
  );

  let advice = verdict === 'ok' && reasons.length > 0 ? ADVICE.ok_avec_signal : ADVICE[verdict];

  // Numero a proposer pour un signalement en un clic : celui donne explicitement
  // par l'utilisateur en priorite, sinon celui trouve a l'interieur du message
  // lui-meme (ex: "envoyez le code au 77123456"), pour eviter de le retaper.
  const numeroExtrait = numero ? null : extractNumeroFromText(safeText);
  const numeroDetecteAutomatiquement = Boolean(numeroExtrait);
  const numeroSignalement = numero || numeroExtrait || null;

  const reasonTexts = reasons.map((r) => r.reason);

  // Un numero deja confirme arnaque par un moderateur (tableau de bord) protege
  // immediatement tous les citoyens qui verifient ensuite un message le mentionnant :
  // l'autorite du moderateur l'emporte toujours sur l'analyse heuristique du texte.
  const estDejaConfirme =
    numeroSignalement && confirmedNumbers.some((n) => normalize(n) === normalize(numeroSignalement));

  if (estDejaConfirme) {
    verdict = 'danger';
    score = 100;
    advice = ADVICE.danger;
    reasonTexts.unshift(
      `Ce numero (${numeroSignalement}) a deja ete confirme comme arnaque par les autorites : ne repondez pas et signalez tout nouveau message de sa part.`
    );
  }

  return {
    score,
    verdict,
    advice,
    numeroSignalement,
    numeroDetecteAutomatiquement,
    reasons: reasonTexts,
    details: {
      ruleScore: rules.score,
      linkScore: links.score,
      phoneScore: phone.score,
      bayesProbability: Number(bayes.probability.toFixed(3)),
      urls: links.urls
    }
  };
}
