import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trainClassifier, classify } from '../lib/bayes.js';

const exemples = [
  { text: 'felicitation vous avez gagne un cadeau envoyez vos informations', label: 'arnaque' },
  { text: 'votre compte est bloque cliquez ici immediatement code secret', label: 'arnaque' },
  { text: 'urgent payez des frais pour debloquer votre colis', label: 'arnaque' },
  { text: 'bonjour le rendez-vous de demain est confirme a dix heures', label: 'legitime' },
  { text: 'votre facture mensuelle est disponible dans votre espace client', label: 'legitime' },
  { text: 'merci pour votre commande elle sera livree sous deux jours', label: 'legitime' }
];

test('le classifieur distingue arnaque et legitime apres entrainement', () => {
  const model = trainClassifier(exemples);
  const scam = classify(model, 'felicitation vous avez gagne un cadeau cliquez ici code secret');
  const ham = classify(model, 'votre rendez-vous de demain est confirme merci');
  assert.ok(scam.probability > 0.5, `probabilite arnaque obtenue ${scam.probability}`);
  assert.ok(ham.probability < 0.5, `probabilite arnaque obtenue ${ham.probability}`);
});

test('un texte vide ne fait pas planter le classifieur', () => {
  const model = trainClassifier(exemples);
  const result = classify(model, '');
  assert.ok(result.probability >= 0 && result.probability <= 1);
});

test('le lissage de Laplace evite les probabilites a zero ou un', () => {
  const model = trainClassifier(exemples);
  const result = classify(model, 'mot totalement inconnu du modele xyzxyz');
  assert.ok(result.probability > 0 && result.probability < 1);
});
