import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateVerifyPayload, validateReportPayload, validateCreateAgentPayload, ValidationError } from '../lib/validate.js';

test('accepte une charge utile de verification valide', () => {
  const result = validateVerifyPayload({ text: 'bonjour', numero: '77123456' });
  assert.equal(result.text, 'bonjour');
});

test('rejette un texte trop long', () => {
  const texteLong = 'a'.repeat(5000);
  assert.throws(() => validateVerifyPayload({ text: texteLong }), ValidationError);
});

test('rejette une charge sans texte ni numero', () => {
  assert.throws(() => validateVerifyPayload({}), ValidationError);
});

test('rejette un type non valide pour un champ', () => {
  assert.throws(() => validateVerifyPayload({ text: 12345 }), ValidationError);
});

test('valide un signalement avec motif', () => {
  const result = validateReportPayload({ numero: '77123456', motif: 'demande de code secret' });
  assert.equal(result.numero, '77123456');
});

test('rejette un signalement sans numero', () => {
  assert.throws(() => validateReportPayload({ motif: 'test' }), ValidationError);
});

test('valide une creation d agent avec identifiant et mot de passe corrects', () => {
  const result = validateCreateAgentPayload({ username: 'fatouma_ahmed', password: 'un-mot-de-passe-solide' });
  assert.equal(result.username, 'fatouma_ahmed');
  assert.equal(result.password, 'un-mot-de-passe-solide');
});

test('rejette un identifiant d agent avec des caracteres non autorises', () => {
  assert.throws(() => validateCreateAgentPayload({ username: 'fatouma ahmed!', password: 'un-mot-de-passe-solide' }), ValidationError);
});

test('rejette un identifiant d agent trop court', () => {
  assert.throws(() => validateCreateAgentPayload({ username: 'ab', password: 'un-mot-de-passe-solide' }), ValidationError);
});

test('rejette un mot de passe d agent trop court', () => {
  assert.throws(() => validateCreateAgentPayload({ username: 'fatouma', password: 'court' }), ValidationError);
});
