import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreLinks } from '../lib/links.js';

test('aucun lien ne donne un score nul', () => {
  const result = scoreLinks('Bonjour comment allez-vous');
  assert.equal(result.score, 0);
});

test('un raccourcisseur d url est suspect', () => {
  const result = scoreLinks('Cliquez ici: https://bit.ly/abc123');
  assert.ok(result.score >= 20);
});

test('une adresse IP brute est tres suspecte', () => {
  const result = scoreLinks('Allez sur http://192.168.1.5/dmoney');
  assert.ok(result.score >= 35);
});

test('un domaine imitant d-money.dj est signale', () => {
  const result = scoreLinks('Verifiez votre compte sur https://d-moneyy.dj/login');
  assert.ok(result.score >= 30, `score obtenu ${result.score}`);
});

test('le domaine officiel exact n est pas penalise pour imitation', () => {
  const result = scoreLinks('Plus d infos sur https://d-money.dj/aide');
  assert.equal(result.score, 0);
});

test('une url avec @ dans l hote est tres suspecte', () => {
  const result = scoreLinks('Lien: https://d-money.dj@evil.example.com/');
  assert.ok(result.score >= 30);
});

test('un domaine aleatoire sur une extension tres utilisee pour l arnaque est signale', () => {
  const result = scoreLinks('Klike pou resevwa pa w https://hvqzd.buzz/bUZJMB/fr-fr?1025958827902979193&s=wa&');
  assert.ok(result.score >= 15, `score obtenu ${result.score}`);
  assert.ok(result.reasons.some((r) => r.id === 'url_tld_suspect'));
});

test('une extension courante (.com) n est pas penalisee pour l extension seule', () => {
  const result = scoreLinks('Plus d infos sur https://exemple.com/aide');
  assert.ok(!result.reasons.some((r) => r.id === 'url_tld_suspect'));
});
