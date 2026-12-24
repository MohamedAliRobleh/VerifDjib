import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { computeInfobipSignature, verifyInfobipSignature } from '../lib/infobipSignature.js';

function referenceSignature(secret, rawBody) {
  return crypto.createHmac('sha256', secret).update(Buffer.from(rawBody, 'utf-8')).digest('hex');
}

test('la signature calculee correspond a HMAC-SHA256 hexadecimal du corps brut', () => {
  const secret = 'un-secret-de-test';
  const rawBody = '{"results":[{"channel":"WHATSAPP"}]}';
  const expected = referenceSignature(secret, rawBody);
  const actual = computeInfobipSignature(secret, rawBody);
  assert.equal(actual, expected);
});

test('verifyInfobipSignature accepte une signature correcte', () => {
  const secret = 'un-secret-de-test';
  const rawBody = '{"results":[{"channel":"WHATSAPP"}]}';
  const signature = referenceSignature(secret, rawBody);
  assert.equal(verifyInfobipSignature(secret, rawBody, signature), true);
});

test('verifyInfobipSignature rejette une signature incorrecte', () => {
  const secret = 'un-secret-de-test';
  const rawBody = '{"results":[{"channel":"WHATSAPP"}]}';
  assert.equal(verifyInfobipSignature(secret, rawBody, 'signature-invalide'), false);
});

test('verifyInfobipSignature rejette si le corps a ete modifie', () => {
  const secret = 'un-secret-de-test';
  const rawBody = '{"results":[{"channel":"WHATSAPP"}]}';
  const signature = referenceSignature(secret, rawBody);
  const tampered = '{"results":[{"channel":"SMS"}]}';
  assert.equal(verifyInfobipSignature(secret, tampered, signature), false);
});
