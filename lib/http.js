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

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
}
