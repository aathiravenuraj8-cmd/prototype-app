import directory from '../../data/directory.json';
import fri from '../../data/fri_demo.json';
import { extractPhone, normaliseId, sha256Hex } from './hash';
import type { FriHit, FriLevel, ReceiverKind } from './types';

export const TRUSTED_CONTACTS = directory.trusted_contacts;
export const VERIFIED_MERCHANTS = directory.verified_merchants;
export const VERIFIED_DOMAINS = VERIFIED_MERCHANTS.map((m) => m.domain);
export const FRI_LABEL = fri.label;
export const FRI_ENTRIES = fri.entries;

export const receiverKind = (id: string): ReceiverKind => {
  const n = normaliseId(id);
  if (TRUSTED_CONTACTS.some((c) => c.upi === n)) return 'trusted_contact';
  if (VERIFIED_MERCHANTS.some((m) => m.upi === n)) return 'verified_merchant';
  return 'unknown';
};

export const knownName = (id: string): string | undefined => {
  const n = normaliseId(id);
  return (
    TRUSTED_CONTACTS.find((c) => c.upi === n)?.name ??
    VERIFIED_MERCHANTS.find((m) => m.upi === n)?.name ??
    FRI_ENTRIES.find((e) => e.id === n)?.name
  );
};

// Hashed index: lookups compare SHA-256 digests, never raw identifiers.
let indexPromise: Promise<Map<string, FriHit>> | null = null;
const buildIndex = async () => {
  const map = new Map<string, FriHit>();
  for (const e of FRI_ENTRIES) {
    const hit: FriHit = { level: e.level as FriLevel, reports: e.reports, name: e.name };
    map.set(await sha256Hex(normaliseId(e.id)), hit);
    map.set(await sha256Hex(`phone:${e.phone}`), hit);
  }
  return map;
};

export async function lookupFri(raw: string): Promise<FriHit | null> {
  if (!raw.trim()) return null;
  indexPromise ??= buildIndex();
  const index = await indexPromise;
  const byId = index.get(await sha256Hex(normaliseId(raw)));
  if (byId) return byId;
  const phone = extractPhone(raw);
  return phone ? (index.get(await sha256Hex(`phone:${phone}`)) ?? null) : null;
}
