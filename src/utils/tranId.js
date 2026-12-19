import crypto from 'node:crypto';

export function generateTranId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `KH-${datePart}-${randomPart}`;
}
