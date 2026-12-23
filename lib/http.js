// Fiable derriere Vercel (qui ecrase cet en-tete avec la vraie IP du client).
// Si ce code tourne un jour derriere un autre proxy non maitrise, un client
// pourrait forger cet en-tete et contourner la limitation de requetes par IP.
export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || 'inconnu';
}

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
}
