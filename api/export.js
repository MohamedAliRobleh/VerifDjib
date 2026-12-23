import { checkDashboardKey } from '../lib/auth.js';
import { listReports } from '../lib/store.js';
import { rowsToCsv } from '../lib/csvSafe.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';
import { createRateLimiter } from '../lib/rateLimit.js';

// Limite les tentatives de cle par IP pour freiner une force brute sur DASHBOARD_KEY.
const limiter = createRateLimiter({ max: 10, windowMs: 60_000 });

export default async function handler(req, res) {
  applySecurityHeaders(res);

  const { allowed } = limiter.check(getClientIp(req));
  if (!allowed) {
    return res.status(429).json({ error: 'Trop de tentatives, reessayez dans une minute' });
  }

  // La cle passe uniquement par l'en-tete, jamais dans l'URL (les URLs finissent dans
  // les journaux de serveurs et l'historique du navigateur).
  const providedKey = req.headers['x-dashboard-key'];
  if (!checkDashboardKey(process.env.DASHBOARD_KEY, providedKey)) {
    return res.status(401).json({ error: 'Acces refuse : cle de tableau de bord manquante ou invalide' });
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const reports = await listReports();
  const confirmed = reports.filter((r) => r.statut === 'confirme');
  const parNumero = new Map();
  for (const report of confirmed) {
    const existing = parNumero.get(report.numero);
    if (!existing || report.createdAt > existing.createdAt) {
      parNumero.set(report.numero, report);
    }
  }

  const rows = [...parNumero.values()].map((r) => [r.numero, r.createdAt]);
  const csv = rowsToCsv(['numero', 'date_derniere_mise_a_jour'], rows);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="blocklist.csv"');
  return res.status(200).send(csv);
}
