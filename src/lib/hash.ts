/** SHA-256 hex digest, used so raw UPI ids / phone numbers are never used as lookup keys. */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const normaliseId = (raw: string) => raw.trim().toLowerCase();

/** Pulls a 10-digit Indian mobile number out of a phone or a UPI id like 9876500021@upi. */
export const extractPhone = (raw: string): string | null => {
  const digits = raw.split('@')[0].replace(/\D/g, '');
  const m = digits.match(/[6-9]\d{9}$/);
  return m ? m[0] : null;
};

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
