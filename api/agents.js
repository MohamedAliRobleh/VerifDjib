import { checkDashboardKey } from '../lib/auth.js';
import { createAgent, listAgents } from '../lib/store.js';
import { validateCreateAgentPayload, ValidationError } from '../lib/validate.js';
import { hashPassword } from '../lib/password.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';
import { createRateLimiter } from '../lib/rateLimit.js';

// Reserve a la DASHBOARD_KEY (admin) : cree les comptes nominatifs des agents, qui
// s'authentifient ensuite eux-memes via /api/login pour moderer (voir api/dashboard.js).
const limiter = createRateLimiter({ max: 10, windowMs: 60_000 });

export default async function handler(req, res) {
  applySecurityHeaders(res);

  const { allowed } = limiter.check(getClientIp(req));
  if (!allowed) {
    return res.status(429).json({ error: 'Trop de tentatives, reessayez dans une minute' });
  }

  const providedKey = req.headers['x-dashboard-key'];
  if (!checkDashboardKey(process.env.DASHBOARD_KEY, providedKey)) {
    return res.status(401).json({ error: 'Acces refuse : cle de tableau de bord manquante ou invalide' });
  }

  if (req.method === 'GET') {
    const agents = await listAgents();
    return res.status(200).json({ agents });
  }

  if (req.method === 'POST') {
    try {
      const { username, password } = validateCreateAgentPayload(req.body);
      const passwordHash = await hashPassword(password);
      await createAgent({ username, passwordHash });
      return res.status(201).json({ ok: true, username });
    } catch (err) {
      if (err instanceof ValidationError) {
        return res.status(400).json({ error: err.message });
      }
      if (err.message && err.message.includes('existe deja')) {
        return res.status(409).json({ error: "Cet identifiant d'agent existe deja" });
      }
      console.error('Erreur /api/agents', err);
      return res.status(500).json({ error: 'Erreur interne' });
    }
  }

  return res.status(405).json({ error: 'Methode non autorisee' });
}
