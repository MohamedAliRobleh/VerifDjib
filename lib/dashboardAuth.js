import { checkDashboardKey } from './auth.js';
import { findValidSession } from './store.js';

// Deux voies d'acces au tableau de bord : un jeton de session (agent nominatif,
// identite reelle utilisee pour l'audit) ou la DASHBOARD_KEY (admin, reservee a la
// gestion des comptes d'agents, voir api/agents.js).
export async function resolveDashboardIdentity(req) {
  const sessionToken = req.headers['x-session-token'];
  if (sessionToken) {
    const session = await findValidSession(sessionToken);
    if (!session) return { authenticated: false };
    return { authenticated: true, isAdmin: false, moderator: session.username };
  }

  const providedKey = req.headers['x-dashboard-key'];
  if (checkDashboardKey(process.env.DASHBOARD_KEY, providedKey)) {
    return { authenticated: true, isAdmin: true, moderator: null };
  }

  return { authenticated: false };
}
