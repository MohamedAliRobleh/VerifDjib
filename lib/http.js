// x-vercel-forwarded-for est documente par Vercel comme la version fiable :
// x-forwarded-for peut etre ecrase par un proxy tiers place devant Vercel
// (CDN, etc.), alors que x-vercel-forwarded-for reste celui que Vercel a
// lui-meme determine. La documentation Vercel ne garantit pas explicitement
// une protection totale contre la usurpation : a verifier apres deploiement
// reel (voir CLAUDE.md) avant de compter dessus pour autre chose que freiner
// les abus les plus simples.
export function getClientIp(req) {
  const forwarded = req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || 'inconnu';
}

// Lit le corps brut d'une requete (octets exacts, avant tout parsing), necessaire
// pour verifier une signature HMAC calculee par l'expediteur sur le corps brut.
export async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf-8');
}

// Memes valeurs que vercel.json (fichiers statiques) : tests/securityHeaders.test.js
// verifie qu'elles restent identiques. Pas de 'unsafe-inline' : aucun style= ni
// script en ligne dans public/*.html.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

export function applySecurityHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
}
