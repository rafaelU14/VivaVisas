import { parsePhoneNumberFromString } from 'libphonenumber-js';

const RFC5322_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function normalizeEmail(email) {
  if (typeof email !== 'string') return null;
  const cleaned = email.trim().toLowerCase();
  if (!RFC5322_EMAIL_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function validateAndNormalizePhone(phone, countryCode) {
  if (typeof phone !== 'string' || !phone.trim()) {
    return null;
  }
  const phoneNumber = parsePhoneNumberFromString(phone.trim(), countryCode || undefined);
  if (!phoneNumber || !phoneNumber.isValid()) {
    return null;
  }
  return phoneNumber.number;
}

export function validateClientDocument(document) {
  if (typeof document !== 'string') return false;
  const cleaned = document.trim();
  return /^[a-zA-Z0-9-]{5,20}$/.test(cleaned);
}