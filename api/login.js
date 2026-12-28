import crypto from 'node:crypto';
import { findAgentByUsername, createSession } from '../lib/store.js';
import { verifyPassword } from '../lib/password.js';
import { createRateLimiter } from '../lib/rateLimit.js';
import { getClientIp, applySecurityHeaders } from '../lib/http.js';

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

// Hachage factice (mot de passe sans rapport) : sert uniquement a faire calculer un
// scrypt a cout constant quand l'identifiant n'existe pas, pour qu'un identifiant
// inconnu ne reponde pas plus vite qu'un identifiant existant avec mauvais mot de
// passe (sinon le temps de reponse revelerait quels noms d'utilisateur existent).
const HACHAGE_FACTICE =
  'scrypt$5d52761711d8b327cac91a509f47876a$2a236061146ebbaafe0ef25f3e6dedd432dc4c0e295528f48e470c0ca39913b5af57cc647ec95b14517e2609685c25e297de50d09ac63dd981bf02f52e9511c2';

// Limite stricte : freine le bourrage d'identifiants (brute force) par IP.
const limiter = createRateLimiter({ max: 5, windowMs: 10 * 60_000 });

export default async function handler(req, res) {
  applySecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const { allowed } = limiter.check(getClientIp(req));
  if (!allowed) {
    return res.status(429).json({ error: 'Trop de tentatives, reessayez plus tard' });
  }

  const { username, password } = req.body || {};
  if (!username || typeof username !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Identifiant et mot de passe requis' });
  }

  const agent = await findAgentByUsername(username);
  const motDePasseValide = await verifyPassword(password, agent ? agent.passwordHash : HACHAGE_FACTICE);
  if (!agent || !motDePasseValide) {
    return res.status(401).json({ error: 'Identifiants invalides' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();
  await createSession({ token, agentId: agent.id, expiresAt });

  return res.status(200).json({ token, username: agent.username, expiresAt });
}
