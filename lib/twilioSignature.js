import crypto from 'node:crypto';

// Algorithme documente par Twilio : https://www.twilio.com/docs/usage/webhooks/webhooks-security
// Concatene l'URL complete avec chaque paire cle+valeur des parametres, triee par cle,
// puis signe en HMAC-SHA1 avec l'auth token, encode en base64.
export function computeTwilioSignature(authToken, url, params) {
  const sortedKeys = Object.keys(params).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + params[key];
  }
  return crypto.createHmac('sha1', authToken).update(Buffer.from(data, 'utf-8')).digest('base64');
}

export function verifyTwilioSignature(authToken, url, params, signature) {
  if (!authToken || !signature) return false;
  const expected = computeTwilioSignature(authToken, url, params);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
