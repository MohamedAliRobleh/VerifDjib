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

test('le verdict suspect existe pour les cas intermediaires', () => {
  const result = detectMessage({
    text: 'Votre compte sera suspendu bientot, verifiez vos informations',
    numero: null
  });
  assert.ok(['suspect', 'danger'].includes(result.verdict));
});
