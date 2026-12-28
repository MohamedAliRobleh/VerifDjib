import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../lib/password.js';

test('verifie un mot de passe correct face a son hachage', async () => {
  const hash = await hashPassword('mot-de-passe-correct');
  assert.equal(await verifyPassword('mot-de-passe-correct', hash), true);
});

test('rejette un mot de passe incorrect', async () => {
  const hash = await hashPassword('mot-de-passe-correct');
  assert.equal(await verifyPassword('autre-mot-de-passe', hash), false);
});

test('deux hachages du meme mot de passe sont differents (sel aleatoire)', async () => {
  const hash1 = await hashPassword('meme-mot-de-passe');
  const hash2 = await hashPassword('meme-mot-de-passe');
  assert.notEqual(hash1, hash2);
  assert.equal(await verifyPassword('meme-mot-de-passe', hash1), true);
  assert.equal(await verifyPassword('meme-mot-de-passe', hash2), true);
});
