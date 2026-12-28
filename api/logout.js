import { deleteSession } from '../lib/store.js';
import { applySecurityHeaders } from '../lib/http.js';

// Invalide le jeton de session cote serveur (en plus de l'effacement local) : sans
// cela, un jeton capture (poste partage, journal, etc.) restait utilisable jusqu'a
// son expiration naturelle meme apres un clic sur "se deconnecter".
export default async function handler(req, res) {
  applySecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const token = req.headers['x-session-token'];
  if (token) {
    await deleteSession(token);
  }

  return res.status(200).json({ ok: true });
}
