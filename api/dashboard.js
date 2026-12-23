import { checkDashboardKey } from '../lib/auth.js';
import { listReports, updateReportStatus, listAudit } from '../lib/store.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';
import { createRateLimiter } from '../lib/rateLimit.js';

const MODERATION_ACTIONS = new Set(['confirme', 'rejete']);

// Limite les tentatives de cle par IP pour freiner une force brute sur DASHBOARD_KEY.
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
    const [reports, audit] = await Promise.all([listReports(), listAudit()]);
    return res.status(200).json({ reports, audit });
  }

  if (req.method === 'POST') {
    const { numero, action, moderator } = req.body || {};
    if (!numero || typeof numero !== 'string') {
      return res.status(400).json({ error: 'numero requis' });
    }
    if (!MODERATION_ACTIONS.has(action)) {
      return res.status(400).json({ error: "action invalide, attendu 'confirme' ou 'rejete'" });
    }
    if (!moderator || typeof moderator !== 'string') {
      return res.status(400).json({ error: 'moderator (nom du moderateur) requis' });
    }

    try {
      await updateReportStatus(numero, action, moderator);
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('Erreur /api/dashboard moderation', err);
      return res.status(400).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Methode non autorisee' });
}
