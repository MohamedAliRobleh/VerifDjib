import crypto from 'node:crypto';
import { getClientIp } from './http.js';

// Empreinte non reversible du signaleur (IP + user-agent + sel), utilisee pour compter
// des signaleurs distincts sans stocker leur IP en clair.
export function computeReporterHash(req) {
  const ip = getClientIp(req);
  const userAgent = req.headers['user-agent'] || '';
  const salt = process.env.REPORT_SALT || 'verifdjib-sel-par-defaut-a-changer';
  return crypto.createHash('sha256').update(`${ip}|${userAgent}|${salt}`).digest('hex');
}
