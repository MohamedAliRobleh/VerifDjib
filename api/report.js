import { addReport } from '../lib/store.js';
import { validateReportPayload, ValidationError } from '../lib/validate.js';
import { createRateLimiter } from '../lib/rateLimit.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';
import { computeReporterHash } from '../lib/reporterHash.js';

// Limite volontairement stricte : ralentit un faux-signalement en masse depuis une seule source.
// La protection principale reste le seuil de signaleurs distincts dans lib/store.js.
const limiter = createRateLimiter({ max: 5, windowMs: 10 * 60_000 });

export default async function handler(req, res) {
  applySecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const ip = getClientIp(req);
  const { allowed } = limiter.check(ip);
  if (!allowed) {
    return res.status(429).json({ error: 'Trop de signalements depuis cette source, reessayez plus tard' });
  }

  try {
    const { numero, motif } = validateReportPayload(req.body);
    const reporterHash = computeReporterHash(req);
    await addReport({ numero, motif, reporterHash });
    return res.status(201).json({ ok: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Erreur /api/report', err);
    return res.status(500).json({ error: 'Erreur interne' });
  }
}
