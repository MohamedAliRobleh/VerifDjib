import crypto from 'node:crypto';
import { getClientIp } from './http.js';

// Empreinte non reversible du signaleur (IP + sel), utilisee pour compter des
// signaleurs distincts sans stocker leur IP en clair.
//
// Volontairement basee sur l'IP seule, sans le user-agent : le user-agent est un
// en-tete entierement controle par le client, donc un seul attaquant pouvait en
// changer a chaque requete pour se faire passer pour plusieurs signaleurs distincts
// et contourner le seuil anti-abus (CONFIRM_THRESHOLD dans lib/store.js). L'IP seule
// reste imparfaite (plusieurs personnes derriere un meme NAT comptent comme un seul
// signaleur), mais c'est un compromis plus sur : dans le doute, sous-compter les
// signaleurs retarde l'escalade vers la moderation plutot que de la declencher a tort.
export function computeReporterHash(req) {
  const ip = getClientIp(req);
  const salt = process.env.REPORT_SALT || 'verifdjib-sel-par-defaut-a-changer';
  return crypto.createHash('sha256').update(`${ip}|${salt}`).digest('hex');
}
