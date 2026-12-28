import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorePhone, isLikelyDjiboutiNumber, extractNumeroFromText } from '../lib/phone.js';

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

test('extrait un numero djiboutien colle sans separateur dans le texte', () => {
  assert.equal(extractNumeroFromText('Envoyez le code au 77123456 avant ce soir'), '77123456');
});

test('extrait un numero djiboutien avec des separateurs dans le texte', () => {
  assert.equal(extractNumeroFromText('Appelez le 77 12 34 56 pour confirmer'), '77123456');
});

test('extrait un numero avec indicatif +253 dans le texte', () => {
  assert.equal(extractNumeroFromText('Contact : +253 77 12 34 56'), '+25377123456');
});

test('ne trouve aucun numero si le texte n en contient pas', () => {
  assert.equal(extractNumeroFromText('Felicitations, vous avez gagne un prix'), null);
});

test('ignore une suite de chiffres qui ne ressemble pas a un numero djiboutien', () => {
  assert.equal(extractNumeroFromText('Le montant est de 123456789012 francs'), null);
});

test('aucun numero sur un texte vide', () => {
  assert.equal(extractNumeroFromText(''), null);
  assert.equal(extractNumeroFromText(null), null);
});
