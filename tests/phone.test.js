import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorePhone, isLikelyDjiboutiNumber } from '../lib/phone.js';

test('un numero djiboutien plausible est reconnu', () => {
  assert.equal(isLikelyDjiboutiNumber('+25377123456'), true);
  assert.equal(isLikelyDjiboutiNumber('77123456'), true);
});

test('un numero non djiboutien n est pas reconnu comme local', () => {
  assert.equal(isLikelyDjiboutiNumber('+2348012345678'), false);
});

test('un message pretendant venir d un operateur depuis un numero etranger est suspect', () => {
  const result = scorePhone('Message D-Money officiel', '+2348012345678');
  assert.ok(result.score >= 25);
});

test('aucun signal si pas de numero fourni', () => {
  const result = scorePhone('Bonjour', null);
  assert.equal(result.score, 0);
});
