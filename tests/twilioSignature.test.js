import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { computeTwilioSignature, verifyTwilioSignature } from '../lib/twilioSignature.js';

function referenceSignature(authToken, url, params) {
  const sortedKeys = Object.keys(params).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + params[key];
  }
  return crypto.createHmac('sha1', authToken).update(Buffer.from(data, 'utf-8')).digest('base64');
}

test('la signature calculee correspond a l algorithme de reference Twilio', () => {
  const authToken = 'un-token-de-test';
  const url = 'https://verifdjib.vercel.app/api/twilio-webhook';
  const params = { From: 'whatsapp:+25377123456', Body: 'bonjour' };
  const expected = referenceSignature(authToken, url, params);
  const actual = computeTwilioSignature(authToken, url, params);
  assert.equal(actual, expected);
});

test('verifyTwilioSignature accepte une signature correcte', () => {
  const authToken = 'un-token-de-test';
  const url = 'https://verifdjib.vercel.app/api/twilio-webhook';
  const params = { From: 'whatsapp:+25377123456', Body: 'bonjour' };
  const signature = referenceSignature(authToken, url, params);
  assert.equal(verifyTwilioSignature(authToken, url, params, signature), true);
});

test('verifyTwilioSignature rejette une signature incorrecte', () => {
  const authToken = 'un-token-de-test';
  const url = 'https://verifdjib.vercel.app/api/twilio-webhook';
  const params = { From: 'whatsapp:+25377123456', Body: 'bonjour' };
  assert.equal(verifyTwilioSignature(authToken, url, params, 'signature-invalide'), false);
});
