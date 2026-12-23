import { verifyTwilioSignature } from '../lib/twilioSignature.js';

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

  // Le traitement reel du message entrant sera branche ici une fois les acces fournis.
  return res.status(200).json({ ok: true });
}
