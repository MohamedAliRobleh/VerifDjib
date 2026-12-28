import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectMessage } from '../lib/detect.js';

test('un message d arnaque classique est juge dangereux', () => {
  const result = detectMessage({
    text: 'Felicitations, vous avez gagne 500000 FDJ. Donnez votre code secret pour debloquer le virement sur https://d-moneyy.dj/win',
    numero: '+2348012345678'
  });
  assert.equal(result.verdict, 'danger');
  assert.ok(result.score >= 60);
  assert.ok(result.advice.length > 0);
  assert.ok(result.reasons.length > 0);
});

test('un message neutre et legitime n alarme pas', () => {
  const result = detectMessage({
    text: 'Bonjour, votre rendez-vous chez le medecin est confirme pour demain a 10h.',
    numero: '77123456'
  });
  assert.equal(result.verdict, 'ok');
  assert.ok(result.score < 30);
});

test('un vrai code de verification envoye par le service reste juge ok', () => {
  const result = detectMessage({
    text: 'Votre code de verification est 482913. Ne le partagez avec personne.',
    numero: null
  });
  assert.equal(result.verdict, 'ok', `verdict obtenu ${result.verdict} (score ${result.score})`);
});

test('texte vide est gere sans erreur', () => {
  const result = detectMessage({ text: '', numero: null });
  assert.equal(result.verdict, 'ok');
});

test('un lien suspect fait remonter le verdict a suspect au minimum, meme si le score global reste bas', () => {
  const result = detectMessage({
    text: "Jwaye Nwel! Pwofite 5,000 G gratis! Klike pou resevwa pa w https://hvqzd.buzz/bUZJMB",
    numero: null
  });
  assert.equal(
    result.verdict,
    'suspect',
    `verdict obtenu ${result.verdict} (score ${result.score}) : un lien suspect doit toujours au moins alerter`
  );
  assert.ok(result.reasons.some((r) => r.includes('.buzz')));
});

test('un simple raccourcisseur d url suffit a lui seul a passer en suspect', () => {
  const result = detectMessage({ text: 'Regarde ca : https://bit.ly/abc123', numero: null });
  assert.equal(result.verdict, 'suspect', `verdict obtenu ${result.verdict} (score ${result.score})`);
});

test('un signal isole non lie a un lien reste ok mais le dit honnetement', () => {
  const result = detectMessage({
    text: 'Service Dmoneyy, bonne journee a tous',
    numero: null
  });
  assert.equal(result.verdict, 'ok', `verdict obtenu ${result.verdict} (score ${result.score})`);
  assert.ok(result.reasons.length > 0, 'un signal (marque deformee) devrait avoir ete detecte');
  assert.ok(
    !/aucun signe d.arnaque d[ée]tect[ée]/i.test(result.advice),
    `le message ne doit pas contredire les raisons affichees juste en dessous : "${result.advice}"`
  );
});

test('le verdict suspect existe pour les cas intermediaires', () => {
  const result = detectMessage({
    text: 'Votre compte sera suspendu bientot, verifiez vos informations',
    numero: null
  });
  assert.ok(['suspect', 'danger'].includes(result.verdict));
});

test('le numero explicitement fourni est propose pour le signalement', () => {
  const result = detectMessage({ text: 'Bonjour', numero: '77123456' });
  assert.equal(result.numeroSignalement, '77123456');
  assert.equal(result.numeroDetecteAutomatiquement, false);
});

test('un numero trouve dans le texte est propose pour le signalement quand aucun n est fourni', () => {
  const result = detectMessage({
    text: 'Envoyez le code au 77123456 avant ce soir',
    numero: null
  });
  assert.equal(result.numeroSignalement, '77123456');
  assert.equal(result.numeroDetecteAutomatiquement, true);
});

test('aucun numero propose si ni le champ ni le texte n en contiennent un', () => {
  const result = detectMessage({ text: 'Felicitations, vous avez gagne', numero: null });
  assert.equal(result.numeroSignalement, null);
  assert.equal(result.numeroDetecteAutomatiquement, false);
});

test('le numero fourni explicitement est prioritaire sur celui du texte', () => {
  const result = detectMessage({
    text: 'Envoyez au 77000000',
    numero: '77123456'
  });
  assert.equal(result.numeroSignalement, '77123456');
  assert.equal(result.numeroDetecteAutomatiquement, false);
});

test('un numero deja confirme par les moderateurs est toujours juge dangereux', () => {
  const result = detectMessage({
    text: 'Bonjour, tout va bien ?',
    numero: '77123456',
    confirmedNumbers: ['77123456']
  });
  assert.equal(result.verdict, 'danger');
  assert.equal(result.score, 100);
  assert.ok(result.reasons.some((r) => /deja.*confirme/i.test(r)));
});

test('la comparaison avec les numeros confirmes ignore les separateurs', () => {
  const result = detectMessage({
    text: 'Bonjour',
    numero: '77 12 34 56',
    confirmedNumbers: ['77123456']
  });
  assert.equal(result.verdict, 'danger');
});

test('un numero confirme trouve dans le texte (sans champ explicite) est aussi bloque', () => {
  const result = detectMessage({
    text: 'Contactez le 77123456 pour un remboursement',
    numero: null,
    confirmedNumbers: ['77123456']
  });
  assert.equal(result.verdict, 'danger');
});

test('un numero absent de la liste confirmee n est pas affecte', () => {
  const result = detectMessage({
    text: 'Bonjour, votre rendez-vous est confirme pour demain',
    numero: '77999999',
    confirmedNumbers: ['77123456']
  });
  assert.equal(result.verdict, 'ok');
});
