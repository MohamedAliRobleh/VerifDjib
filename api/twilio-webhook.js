import { verifyTwilioSignature } from '../lib/twilioSignature.js';
import { detectMessage } from '../lib/detect.js';

const VERDICT_LABELS = { danger: 'Danger', suspect: 'Suspect', ok: 'OK' };

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildReplyText(result) {
  const label = VERDICT_LABELS[result.verdict] || result.verdict;
  let message = `${label} — ${result.advice}`;
  if (result.reasons.length > 0) {
    message += `\n\nIndices : ${result.reasons.join(' ; ')}`;
  }
  return message;
}

// Webhook Twilio REEL : desactive par defaut. Ne pas activer sans acces Twilio fournis
// explicitement par le porteur du projet (regle absolue : jamais de vrai message envoye
// sans autorisation). Pour activer : TWILIO_ENABLED=true et TWILIO_AUTH_TOKEN.
export default async function handler(req, res) {
  if (process.env.TWILIO_ENABLED !== 'true') {
    return res.status(404).json({ error: 'Fonctionnalite WhatsApp/Twilio non activee' });
  }

  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const signature = req.headers['x-twilio-signature'];
  const publicUrl = process.env.PUBLIC_URL || `https://${req.headers.host}`;
  const fullUrl = `${publicUrl}${req.url}`;

  if (!verifyTwilioSignature(authToken, fullUrl, req.body || {}, signature)) {
    return res.status(403).json({ error: 'Signature Twilio invalide' });
  }

  const incomingBody = req.body || {};
  const text = typeof incomingBody.Body === 'string' ? incomingBody.Body : '';
  const result = detectMessage({ text });
  const replyText = escapeXml(buildReplyText(result));

  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${replyText}</Message></Response>`;

  res.setHeader('Content-Type', 'text/xml; charset=utf-8');
  return res.status(200).send(twiml);
}
