import crypto from 'node:crypto';
import { verifyInfobipSignature } from '../lib/infobipSignature.js';
import { detectMessage } from '../lib/detect.js';
import { readRawBody } from '../lib/http.js';

const VERDICT_LABELS = { danger: 'Danger', suspect: 'Suspect', ok: 'OK' };

function buildReplyText(result) {
  const label = VERDICT_LABELS[result.verdict] || result.verdict;
  let message = `${label} — ${result.advice}`;
  if (result.reasons.length > 0) {
    message += `\n\nIndices : ${result.reasons.join(' ; ')}`;
  }
  return message;
}

function withScheme(baseUrl) {
  const trimmed = baseUrl.replace(/\/$/, '');
  return trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
}

// API WhatsApp dediee d'Infobip (/whatsapp/1/message/...), confirmee par un exemple
// reel du compte du porteur du projet (requete de test generee depuis sa console
// Infobip pour l'envoi de template, meme famille d'API que l'envoi de texte ici).
async function sendWhatsappReply({ apiKey, baseUrl, sender, to, text }) {
  await fetch(`${withScheme(baseUrl)}/whatsapp/1/message/text`, {
    method: 'POST',
    headers: {
      Authorization: `App ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      messages: [
        {
          from: sender,
          to,
          messageId: crypto.randomUUID(),
          content: { text }
        }
      ]
    })
  });
}

// Webhook Infobip REEL : desactive par defaut. Ne pas activer sans acces Infobip fournis
// explicitement par le porteur du projet. Pour activer : INFOBIP_ENABLED=true,
// INFOBIP_WEBHOOK_SECRET, INFOBIP_API_KEY et INFOBIP_BASE_URL.
// Le corps brut (non reanalyse) sert au calcul de signature, d'ou bodyParser desactive :
// voir scripts/dev-server.js qui respecte ce config en local.
export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  if (process.env.INFOBIP_ENABLED !== 'true') {
    return res.status(404).json({ error: 'Fonctionnalite WhatsApp/Infobip non activee' });
  }

  const secret = process.env.INFOBIP_WEBHOOK_SECRET;
  const signature = req.headers['x-hub-signature'];
  const rawBody = await readRawBody(req);

  console.log('[infobip-webhook] requete recue', {
    hasSignatureHeader: Boolean(signature),
    bodyLength: rawBody.length
  });

  if (!verifyInfobipSignature(secret, rawBody, signature)) {
    return res.status(403).json({ error: 'Signature Infobip invalide' });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return res.status(400).json({ error: 'Corps JSON invalide' });
  }

  const entries = Array.isArray(payload?.results) ? payload.results : [];
  const apiKey = process.env.INFOBIP_API_KEY;
  const baseUrl = process.env.INFOBIP_BASE_URL;
  const sender = process.env.INFOBIP_SENDER;

  for (const entry of entries) {
    const text = entry?.message?.text || '';
    const result = detectMessage({ text });
    const replyText = buildReplyText(result);

    if (apiKey && baseUrl && sender && entry?.from) {
      await sendWhatsappReply({ apiKey, baseUrl, sender, to: entry.from, text: replyText });
    }
  }

  return res.status(200).json({ ok: true });
}
