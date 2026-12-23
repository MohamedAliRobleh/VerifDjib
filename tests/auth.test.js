import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDashboardKey } from '../lib/auth.js';

test('refuse l acces si DASHBOARD_KEY n est pas configuree', () => {
  const result = checkDashboardKey(undefined, 'nimporte-quoi');
  assert.equal(result, false);
});

test('refuse l acces si la cle fournie est vide ou absente', () => {
  assert.equal(checkDashboardKey('bonne-cle', undefined), false);
  assert.equal(checkDashboardKey('bonne-cle', ''), false);
});

test('refuse l acces si la cle fournie est fausse', () => {
  assert.equal(checkDashboardKey('bonne-cle', 'mauvaise-cle'), false);
});

test('accepte l acces si la cle correspond exactement', () => {
  assert.equal(checkDashboardKey('bonne-cle', 'bonne-cle'), true);
});

test('refuse si les cles ont des longueurs differentes', () => {
  assert.equal(checkDashboardKey('cle-longue-secrete', 'courte'), false);
});
