/**
 * Guardian approval requests (demo). Stored in localStorage and broadcast with
 * BroadcastChannel so the guardian view in another tab updates live. When the
 * engine is online, requests and decisions are mirrored to the API for audit.
 */
import { useSyncExternalStore } from 'react';
import { newId } from '../../lib/hash';
import { readJson, storageKey, writeJson } from '../../lib/storage';
import type { RiskLevel } from '../../lib/types';

export type GuardianStatus = 'PENDING' | 'APPROVED' | 'DENIED';

export interface GuardianRequest {
  id: string;
  createdAt: number;
  decidedAt?: number;
  user: string;
  guardian: string;
  receiverName: string;
  receiverId: string;
  amount: number;
  score: number;
  level: RiskLevel;
  reasons: string[];
  status: GuardianStatus;
  apiId?: string;
}

const KEY = 'guardian.requests';
const listeners = new Set<() => void>();
let cache: GuardianRequest[] = readJson<GuardianRequest[]>(KEY, []);

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('finshield-guardian') : null;
const reload = () => {
  cache = readJson<GuardianRequest[]>(KEY, []);
  listeners.forEach((l) => l());
};
channel?.addEventListener('message', reload);
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === storageKey(KEY)) reload();
  });
}

const save = (next: GuardianRequest[]) => {
  cache = next.slice(0, 50);
  writeJson(KEY, cache);
  listeners.forEach((l) => l());
  channel?.postMessage('changed');
};

export const listRequests = () => cache;

export function createRequest(r: Omit<GuardianRequest, 'id' | 'createdAt' | 'status'>): GuardianRequest {
  const req: GuardianRequest = { ...r, id: newId(), createdAt: Date.now(), status: 'PENDING' };
  save([req, ...cache]);
  return req;
}

export function decideRequest(id: string, approve: boolean) {
  save(
    cache.map((r) =>
      r.id === id ? { ...r, status: approve ? 'APPROVED' : 'DENIED', decidedAt: Date.now() } : r,
    ),
  );
}

export function attachApiId(id: string, apiId: string) {
  save(cache.map((r) => (r.id === id ? { ...r, apiId } : r)));
}

export function useGuardianRequests(): GuardianRequest[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => cache,
    () => cache,
  );
}
