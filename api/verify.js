import { detectMessage } from '../lib/detect.js';
import { validateVerifyPayload, ValidationError } from '../lib/validate.js';
import { createRateLimiter } from '../lib/rateLimit.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';
import { getConfirmedNumbers } from '../lib/store.js';

const limiter = createRateLimiter({ max: 20, windowMs: 60_000 });

export default async function handler(req, res) {
  applySecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const { allowed } = limiter.check(getClientIp(req));
  if (!allowed) {
    return res.status(429).json({ error: 'Trop de requetes, reessayez dans une minute' });
  }

  try {
    const { text, numero } = validateVerifyPayload(req.body);
    const confirmedNumbers = await getConfirmedNumbers();
    const result = detectMessage({ text, numero, confirmedNumbers });
    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Erreur /api/verify', err);
    return res.status(500).json({ error: 'Erreur interne' });
  }
}
