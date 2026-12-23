export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

const MAX_TEXT_LENGTH = 2000;
const MAX_NUMERO_LENGTH = 20;
const MAX_MOTIF_LENGTH = 500;

function assertOptionalString(value, fieldName, maxLength) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    throw new ValidationError(`${fieldName} doit etre une chaine de caracteres`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new ValidationError(`${fieldName} depasse la longueur maximale de ${maxLength} caracteres`);
  }
  return trimmed;
}

export function validateVerifyPayload(payload) {
  const body = payload || {};
  const text = assertOptionalString(body.text, 'text', MAX_TEXT_LENGTH);
  const numero = assertOptionalString(body.numero, 'numero', MAX_NUMERO_LENGTH);

  if (!text && !numero) {
    throw new ValidationError('Fournissez au moins un texte ou un numero a verifier');
  }

  return { text: text || '', numero: numero || null };
}

export function validateReportPayload(payload) {
  const body = payload || {};
  const numero = assertOptionalString(body.numero, 'numero', MAX_NUMERO_LENGTH);
  const motif = assertOptionalString(body.motif, 'motif', MAX_MOTIF_LENGTH);

  if (!numero) {
    throw new ValidationError('Le numero a signaler est obligatoire');
  }

  return { numero, motif: motif || '' };
}
