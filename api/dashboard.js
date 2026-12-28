import { resolveDashboardIdentity } from '../lib/dashboardAuth.js';
import { listReports, updateReportStatus, listAudit } from '../lib/store.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';
import { createRateLimiter } from '../lib/rateLimit.js';

const MODERATION_ACTIONS = new Set(['confirme', 'rejete']);

// Limite les tentatives par IP pour freiner une force brute sur la cle ou les jetons.
const limiter = createRateLimiter({ max: 10, windowMs: 60_000 });

export default async function handler(req, res) {
  applySecurityHeaders(res);

  const { allowed } = limiter.check(getClientIp(req));
  if (!allowed) {
    return res.status(429).json({ error: 'Trop de tentatives, reessayez dans une minute' });
  }

  const identite = await resolveDashboardIdentity(req);
  if (!identite.authenticated) {
    return res.status(401).json({ error: 'Acces refuse : identifiants manquants ou invalides' });
  }

  if (req.method === 'GET') {
    const [reports, audit] = await Promise.all([listReports(), listAudit()]);
    // L'empreinte de signaleur ne sert qu'au seuil interne de confirmation
    // (lib/store.js) : aucun agent n'a besoin de la voir, et moins de donnees
    // exposees au dashboard reduit ce qu'une session agent compromise peut livrer.
    const reportsSansEmpreinte = reports.map(({ reporterHash, ...reste }) => reste);
    return res.status(200).json({ reports: reportsSansEmpreinte, audit });
  }

  if (req.method === 'POST') {
    const { numero, action, moderator } = req.body || {};
    if (!numero || typeof numero !== 'string') {
      return res.status(400).json({ error: 'numero requis' });
    }
    if (!MODERATION_ACTIONS.has(action)) {
      return res.status(400).json({ error: "action invalide, attendu 'confirme' ou 'rejete'" });
    }

    // Un agent connecte par jeton de session est identifie par son propre compte :
    // on ignore toute valeur de moderateur fournie par le client pour ce cas, afin
    // qu'elle ne puisse jamais usurper le nom d'un autre agent dans l'audit. Seul
    // l'acces admin (DASHBOARD_KEY, sans identite propre) requiert encore ce champ.
    let nomModerateur = identite.moderator;
    if (identite.isAdmin) {
      if (!moderator || typeof moderator !== 'string') {
        return res.status(400).json({ error: 'moderator (nom du moderateur) requis' });
      }
      nomModerateur = moderator;
    }

    try {
      await updateReportStatus(numero, action, nomModerateur);
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('Erreur /api/dashboard moderation', err);
      return res.status(400).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Methode non autorisee' });
}
