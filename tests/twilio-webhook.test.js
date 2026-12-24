import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/twilio-webhook.js';
import { computeTwilioSignature } from '../lib/twilioSignature.js';

const AUTH_TOKEN = 'un-token-de-test';
const URL = 'https://verifdjib.vercel.app/api/twilio-webhook';

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) {
      res.headers[name.toLowerCase()] = value;
    },
    getHeader(name) {
      return res.headers[name.toLowerCase()];
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(data) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.body = data;
      return res;
    },
    send(data) {
      if (!res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      }
      res.body = data;
      return res;
    }
  };
  return res;
}

function createRequest(body) {
  const signature = computeTwilioSignature(AUTH_TOKEN, URL, body);
  return {
    method: 'POST',
    url: '/api/twilio-webhook',
    headers: { host: 'verifdjib.vercel.app', 'x-twilio-signature': signature },
    body
  };
}

test('repond 404 quand TWILIO_ENABLED n est pas active', async () => {
  delete process.env.TWILIO_ENABLED;
  const req = createRequest({ From: 'whatsapp:+25377123456', Body: 'bonjour' });
  const res = createMockRes();
  await handler(req, res);
  assert.equal(res.statusCode, 404);
});

test('rejette une signature invalide avec 403', async () => {
  process.env.TWILIO_ENABLED = 'true';
  process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
  try {
    const req = createRequest({ From: 'whatsapp:+25377123456', Body: 'bonjour' });
    req.headers['x-twilio-signature'] = 'signature-invalide';
    const res = createMockRes();
    await handler(req, res);
    assert.equal(res.statusCode, 403);
  } finally {
    delete process.env.TWILIO_ENABLED;
    delete process.env.TWILIO_AUTH_TOKEN;
  }
});

test('repond avec un TwiML contenant le verdict danger pour un message d arnaque evident', async () => {
  process.env.TWILIO_ENABLED = 'true';
  process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
  try {
    const req = createRequest({
      From: 'whatsapp:+25377123456',
      Body: 'Urgent: votre compte D-Money est bloque, envoyez votre code PIN pour le debloquer'
    });
    const res = createMockRes();
    await handler(req, res);
    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type'], /text\/xml/);
    assert.match(res.body, /<Response>/);
    assert.match(res.body, /Danger/);
  } finally {
    delete process.env.TWILIO_ENABLED;
    delete process.env.TWILIO_AUTH_TOKEN;
  }
});

test('repond avec un TwiML contenant le verdict ok pour un message anodin', async () => {
  process.env.TWILIO_ENABLED = 'true';
  process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
  try {
    const req = createRequest({ From: 'whatsapp:+25377123456', Body: 'Bonjour, comment vas-tu ?' });
    const res = createMockRes();
    await handler(req, res);
    assert.equal(res.statusCode, 200);
    assert.match(res.body, /OK/);
  } finally {
    delete process.env.TWILIO_ENABLED;
    delete process.env.TWILIO_AUTH_TOKEN;
  }
});
