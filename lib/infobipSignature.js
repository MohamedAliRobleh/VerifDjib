import crypto from 'node:crypto';

// Documente par Infobip : https://www.infobip.com/docs/subscriptions/subscription-components
// En-tete de signature par defaut : X-Hub-Signature. HMAC calcule sur le corps brut exact
// de la requete (jamais sur une version reserialisee), encode en hexadecimal.
export function computeInfobipSignature(secret, rawBody) {
  return crypto.createHmac('sha256', secret).update(Buffer.from(rawBody, 'utf-8')).digest('hex');
}

export function verifyInfobipSignature(secret, rawBody, signature) {
  if (!secret || !signature) return false;
  const expected = computeInfobipSignature(secret, rawBody);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
