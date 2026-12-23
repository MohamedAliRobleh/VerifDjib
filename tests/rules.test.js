import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreRules } from '../lib/rules.js';

test('detecte une demande de code confidentiel', () => {
  const result = scoreRules('Donnez-nous votre code secret pour debloquer votre compte');
  assert.ok(result.score >= 30, `score attendu >= 30, obtenu ${result.score}`);
  assert.ok(result.reasons.length > 0);
});

test('detecte un faux gain de loterie', () => {
  const result = scoreRules('Felicitations, vous avez gagne 500000 FDJ a la tombola');
  assert.ok(result.score >= 20);
});

test('detecte un message urgent de blocage de compte', () => {
  const result = scoreRules('Votre compte D-Money sera suspendu dans 24h, agissez immediatement');
  assert.ok(result.score >= 20);
});

test('ne declenche rien sur un message neutre', () => {
  const result = scoreRules('Bonjour, le rendez-vous est confirme pour demain a 10h');
  assert.equal(result.score, 0);
  assert.deepEqual(result.reasons, []);
});

test('le score est plafonne a 100', () => {
  const result = scoreRules(
    'URGENT code secret pin mot de passe felicitations vous avez gagne loterie tombola cadeau gratuit compte bloque suspendu carte bloquee transferer argent frais verser'
  );
  assert.ok(result.score <= 100);
});
