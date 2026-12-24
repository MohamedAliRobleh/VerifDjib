import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/infobip-webhook.js';
import { computeInfobipSignature } from '../lib/infobipSignature.js';

const SECRET = 'un-secret-de-test';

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

// req doit se comporter comme le flux brut fourni par Node/Vercel (bodyParser
// desactive), pas un objet .body deja analyse : la signature se verifie sur les
// octets exacts recus.
function createRequest(payload, { secret = SECRET, badSignature = false } = {}) {
  const raw = JSON.stringify(payload);
  const signature = badSignature ? 'signature-invalide' : computeInfobipSignature(secret, raw);
  return {
    method: 'POST',
    url: '/api/infobip-webhook',
    headers: { host: 'verifdjib.vercel.app', 'x-hub-signature': signature },
    async *[Symbol.asyncIterator]() {
      yield Buffer.from(raw, 'utf-8');
    }
  };
}

function resultsPayload(text) {
  return {
    results: [
      {
        from: '25377123456',
        to: '447860088970',
        integrationType: 'WHATSAPP',
        messageId: 'wamid.test123',
        message: { text, type: 'TEXT' }
      }
    ],
    messageCount: 1,
    pendingMessageCount: 0
  };
}

test('repond 404 quand INFOBIP_ENABLED n est pas active', async () => {
  delete process.env.INFOBIP_ENABLED;
  const req = createRequest(resultsPayload('bonjour'));
  const res = createMockRes();
  await handler(req, res);
  assert.equal(res.statusCode, 404);
});

test('rejette une signature invalide avec 403', async () => {
  process.env.INFOBIP_ENABLED = 'true';
  process.env.INFOBIP_WEBHOOK_SECRET = SECRET;
  try {
    const req = createRequest(resultsPayload('bonjour'), { badSignature: true });
    const res = createMockRes();
    await handler(req, res);
    assert.equal(res.statusCode, 403);
  } finally {
    delete process.env.INFOBIP_ENABLED;
    delete process.env.INFOBIP_WEBHOOK_SECRET;
  }
});

test('analyse le message et envoie une reponse via l API Infobip pour une arnaque evidente', async () => {
  process.env.INFOBIP_ENABLED = 'true';
  process.env.INFOBIP_WEBHOOK_SECRET = SECRET;
  process.env.INFOBIP_API_KEY = 'cle-de-test';
  process.env.INFOBIP_BASE_URL = 'https://api.example.infobip.com';
  process.env.INFOBIP_SENDER = '447860088970';

  const appels = [];
  const fetchOriginal = global.fetch;
  global.fetch = async (url, options) => {
    appels.push({ url, options });
    return { ok: true, status: 200, json: async () => ({}) };
  };

  try {
    const req = createRequest(
      resultsPayload('Urgent: votre compte D-Money est bloque, envoyez votre code PIN pour le debloquer')
    );
    const res = createMockRes();
    await handler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(appels.length, 1);
    assert.match(appels[0].url, /\/messages-api\/1\/messages$/);
    assert.equal(appels[0].options.method, 'POST');
    assert.equal(appels[0].options.headers.Authorization, 'App cle-de-test');

    const corps = JSON.parse(appels[0].options.body);
    const message = corps.messages[0];
    assert.equal(message.channel, 'WHATSAPP');
    assert.equal(message.sender, '447860088970');
    assert.equal(message.destinations[0].to, '25377123456');
    assert.match(message.content.body.text, /Danger/);
  } finally {
    global.fetch = fetchOriginal;
    delete process.env.INFOBIP_ENABLED;
    delete process.env.INFOBIP_WEBHOOK_SECRET;
    delete process.env.INFOBIP_API_KEY;
    delete process.env.INFOBIP_BASE_URL;
    delete process.env.INFOBIP_SENDER;
  }
});

test('repond 200 sans erreur meme si plusieurs resultats sont presents', async () => {
  process.env.INFOBIP_ENABLED = 'true';
  process.env.INFOBIP_WEBHOOK_SECRET = SECRET;
  process.env.INFOBIP_API_KEY = 'cle-de-test';
  process.env.INFOBIP_BASE_URL = 'https://api.example.infobip.com';
  process.env.INFOBIP_SENDER = '447860088970';

  const fetchOriginal = global.fetch;
  let compteur = 0;
  global.fetch = async () => {
    compteur += 1;
    return { ok: true, status: 200, json: async () => ({}) };
  };

  try {
    const payload = {
      results: [
        { from: '25377111111', message: { text: 'Bonjour', type: 'TEXT' } },
        { from: '25377222222', message: { text: 'Salut', type: 'TEXT' } }
      ]
    };
    const req = createRequest(payload);
    const res = createMockRes();
    await handler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(compteur, 2);
  } finally {
    global.fetch = fetchOriginal;
    delete process.env.INFOBIP_ENABLED;
    delete process.env.INFOBIP_WEBHOOK_SECRET;
    delete process.env.INFOBIP_API_KEY;
    delete process.env.INFOBIP_BASE_URL;
    delete process.env.INFOBIP_SENDER;
  }
});
