import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCsvField, rowsToCsv } from '../lib/csvSafe.js';

test('neutralise une formule commencant par =', () => {
  const value = sanitizeCsvField('=CMD(\'calc\')');
  assert.ok(value.startsWith("'"), `valeur obtenue: ${value}`);
});

test('neutralise les prefixes + - @ aussi', () => {
  assert.ok(sanitizeCsvField('+123').startsWith("'"));
  assert.ok(sanitizeCsvField('-123').startsWith("'"));
  assert.ok(sanitizeCsvField('@evil').startsWith("'"));
});

test('ne touche pas un texte normal', () => {
  assert.equal(sanitizeCsvField('77123456'), '77123456');
});

test('echappe les guillemets et virgules dans une cellule', () => {
  const value = sanitizeCsvField('texte, avec "guillemets"');
  assert.equal(value, '"texte, avec ""guillemets"""');
});

test('rowsToCsv produit un en-tete et des lignes separees par CRLF', () => {
  const csv = rowsToCsv(['numero', 'statut'], [['77123456', 'confirme']]);
  assert.ok(csv.startsWith('numero,statut\r\n'));
  assert.ok(csv.includes('77123456,confirme'));
});
