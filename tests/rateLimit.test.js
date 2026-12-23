import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../lib/rateLimit.js';

test('autorise les requetes sous la limite', () => {
  const limiter = createRateLimiter({ max: 3, windowMs: 1000 });
  assert.equal(limiter.check('1.2.3.4').allowed, true);
  assert.equal(limiter.check('1.2.3.4').allowed, true);
  assert.equal(limiter.check('1.2.3.4').allowed, true);
});

test('bloque au dela de la limite', () => {
  const limiter = createRateLimiter({ max: 2, windowMs: 1000 });
  limiter.check('5.6.7.8');
  limiter.check('5.6.7.8');
  const result = limiter.check('5.6.7.8');
  assert.equal(result.allowed, false);
});

test('les compteurs sont independants par cle', () => {
  const limiter = createRateLimiter({ max: 1, windowMs: 1000 });
  limiter.check('a');
  const resultA = limiter.check('a');
  const resultB = limiter.check('b');
  assert.equal(resultA.allowed, false);
  assert.equal(resultB.allowed, true);
});

test('la fenetre expire et redonne acces', async () => {
  const limiter = createRateLimiter({ max: 1, windowMs: 50 });
  limiter.check('c');
  await new Promise((resolve) => setTimeout(resolve, 60));
  const result = limiter.check('c');
  assert.equal(result.allowed, true);
});
