import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectMessage } from '../lib/detect.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const evalPath = path.join(__dirname, '..', 'data', 'eval-messages.json');
const { exemples } = JSON.parse(fs.readFileSync(evalPath, 'utf-8'));

function predictionLabel(verdict) {
  return verdict === 'ok' ? 'legitime' : 'arnaque';
}

let vraisPositifs = 0;
let fauxPositifs = 0;
let vraisNegatifs = 0;
let fauxNegatifs = 0;
const erreurs = [];

for (const exemple of exemples) {
  const result = detectMessage({ text: exemple.text, numero: exemple.numero });
  const predit = predictionLabel(result.verdict);

  if (exemple.label === 'arnaque' && predit === 'arnaque') vraisPositifs += 1;
  else if (exemple.label === 'legitime' && predit === 'arnaque') fauxPositifs += 1;
  else if (exemple.label === 'legitime' && predit === 'legitime') vraisNegatifs += 1;
  else if (exemple.label === 'arnaque' && predit === 'legitime') fauxNegatifs += 1;

  if (predit !== exemple.label) {
    erreurs.push({ texte: exemple.text, attendu: exemple.label, obtenu: predit, verdict: result.verdict, score: result.score });
  }
}

const total = exemples.length;
const correct = vraisPositifs + vraisNegatifs;
const precision = vraisPositifs + fauxPositifs > 0 ? vraisPositifs / (vraisPositifs + fauxPositifs) : 0;
const rappel = vraisPositifs + fauxNegatifs > 0 ? vraisPositifs / (vraisPositifs + fauxNegatifs) : 0;
const tauxFauxPositifs = fauxPositifs + vraisNegatifs > 0 ? fauxPositifs / (fauxPositifs + vraisNegatifs) : 0;

console.log('--- Evaluation locale VerifDjib ---');
console.log(`Jeu de test : data/eval-messages.json (${total} exemples fictifs, jamais utilises pour l'entrainement)`);
console.log('');
console.log(`Score brut : ${correct}/${total} corrects`);
console.log(`Precision  : ${(precision * 100).toFixed(1)}%`);
console.log(`Rappel     : ${(rappel * 100).toFixed(1)}%`);
console.log(`Faux positifs (legitime juge arnaque) : ${fauxPositifs} (taux ${(tauxFauxPositifs * 100).toFixed(1)}%)`);
console.log(`Faux negatifs (arnaque juge legitime)  : ${fauxNegatifs}`);

if (erreurs.length > 0) {
  console.log('');
  console.log('Erreurs :');
  for (const erreur of erreurs) {
    console.log(`  - attendu=${erreur.attendu} obtenu=${erreur.obtenu} (verdict=${erreur.verdict}, score=${erreur.score}) :: "${erreur.texte}"`);
  }
}

console.log('');
console.log(
  "IMPORTANT : ce score vient d'un petit jeu de test ecrit en interne par l'equipe VerifDjib."
);
console.log("Ce n'est PAS une mesure de terrain ni un chiffre a presenter comme tel a un partenaire.");
