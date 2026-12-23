import crypto from 'node:crypto';

// Sans DASHBOARD_KEY configuree, l'acces est toujours refuse : pas de cle par defaut.
export function checkDashboardKey(expectedKey, providedKey) {
  if (!expectedKey || !providedKey) return false;
  const a = Buffer.from(String(expectedKey));
  const b = Buffer.from(String(providedKey));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
