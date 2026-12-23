import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText } from '../lib/normalize.js';

test('developpe les abreviations SMS courantes en mots entiers', () => {
  const result = normalizeText('bjr, svp envoyez le cte stp, mrc bcp pr votre rdv');
  assert.match(result, /\bbonjour\b/);
  assert.match(result, /\bcompte\b/);
  assert.match(result, /\bmerci\b/);
  assert.match(result, /\bpour\b/);
});

test('ne modifie pas un mot qui contient juste les memes lettres sans etre l abreviation', () => {
  // "vs" doit devenir "vous", mais pas a l'interieur d'un autre mot comme "avs" ou "vsx".
  const result = normalizeText('je visse la planche avs un tournevis');
  assert.doesNotMatch(result, /\bvous\b/);
});

test('separe les contractions sans apostrophe les plus courantes', () => {
  const result = normalizeText('agissez durgence pour eviter de perdre votre cadeau');
  assert.match(result, /\burgence\b/);
});

test('reste insensible a la casse', () => {
  const result = normalizeText('BJR, SVP');
  assert.match(result, /bonjour/i);
});

test('ne plante pas sur un texte vide ou nul', () => {
  assert.equal(normalizeText(''), '');
  assert.equal(normalizeText(null), '');
});
