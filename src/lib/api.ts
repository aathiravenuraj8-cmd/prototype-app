/**
 * Thin client for the FastAPI engine. Every call has a short timeout; when the
 * engine is unreachable the status flips to "offline" and callers fall back to
 * on-device protection.
 */
import { useSyncExternalStore } from 'react';
import type { Decision, FriLevel, RiskLevel } from './types';

export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://127.0.0.1:8000';

export type EngineStatus = 'unknown' | 'online' | 'offline';
let status: EngineStatus = 'unknown';
const listeners = new Set<() => void>();
const setStatus = (s: EngineStatus) => {
  if (s === status) return;
  status = s;
  listeners.forEach((l) => l());
};
export const getEngineStatus = () => status;
export const useEngineStatus = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
    () => status,
  );

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: string,
  ) {
    super(detail);
  }
}

async function request<T>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string | null; timeoutMs?: number } = {},
): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 2500);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: ctrl.signal,
    });
    setStatus('online');
    if (!res.ok) {
      let detail = res.statusText;
      try {
        const j = await res.json();
        detail = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail);
      } catch {
        /* keep statusText */
      }
      throw new ApiError(res.status, detail);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    setStatus('offline');
    throw e;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function pingEngine(): Promise<boolean> {
  try {
    await request('/health', { timeoutMs: 1500 });
    return true;
  } catch {
    return false;
  }
}

export interface LoginResponse {
  access_token: string;
  user: { name: string; role: string; balance: number };
}
export const apiLogin = (name: string, role: 'user' | 'guardian' | 'analyst', deviceId: string) =>
  request<LoginResponse>('/api/v1/auth/demo-login', { body: { name, role, device_id: deviceId } });

export interface ApiReason {
  id: string;
  points: number;
  text: string;
}
export interface CheckResponse {
  check_id: string;
  risk_score: number;
  risk_level: RiskLevel;
  decision: Decision;
  reasons: ApiReason[];
  explainable_ai: string[];
  next_step: string;
  processing_ms: number;
  fri: { level: FriLevel; reports: number; name: string } | null;
  is_new_payee: boolean;
  policy_version: string;
}
export interface CheckPayload {
  target_account: string;
  receiver_name: string;
  amount: number;
  merchant: string | null;
  is_new_payee: boolean;
  fri_tag: FriLevel | null;
  device_id: string;
  time_of_day: number;
  source: 'manual' | 'qr';
  dev_metadata: { vpn_detected: boolean; is_emulator: boolean };
}
export const apiCheckPayment = (p: CheckPayload, token: string) =>
  request<CheckResponse>('/api/v1/check-payment', { body: p, token });

export interface ConfirmResponse {
  transaction_id: string;
  status: 'COMPLETED';
  balance: number;
  spent_today: number;
}
export const apiConfirmPayment = (
  body: { check_id: string; verified_by: string; guardian_request_id?: string | null },
  token: string,
) => request<ConfirmResponse>('/api/v1/confirm-payment', { body, token });

export const apiPutControls = (controls: object, token: string) =>
  request('/api/v1/controls', { method: 'PUT', body: controls, token });

export interface ScanResponse {
  verdict: 'SAFE' | 'SUSPICIOUS' | 'SCAM';
  confidence: number;
  score: number;
  model_probability: number | null;
  flags: { id: string; label: string; severity: 'high' | 'medium' }[];
  spans: { start: number; end: number; rule_id: string; severity: 'high' | 'medium' }[];
  advice: string;
  processing_ms: number;
}
export const apiScanMessage = (text: string) =>
  request<ScanResponse>('/api/v1/scan-message', { body: { text }, timeoutMs: 3000 });

export const apiGuardianRequest = (body: object, token: string) =>
  request<{ id: string; status: string }>('/api/v1/guardian/requests', { body, token });
export const apiGuardianDecide = (id: string, approve: boolean, token: string) =>
  request(`/api/v1/guardian/requests/${id}/decide`, { body: { approve }, token });

export interface AnalystSummary {
  kpis: { screened: number; blocked_amount: number; avg_ms: number; rings: number };
  graph: {
    nodes: { id: string; label: string; kind: 'victim' | 'hub' | 'layer' | 'cashout' }[];
    links: { source: string; target: string; kind: 'victim' | 'layer' | 'cashout' }[];
  };
  alert: string | null;
}
export const apiAnalystSummary = (token: string) =>
  request<AnalystSummary>('/api/v1/analyst/summary', { token });
export const analystStreamUrl = (token: string) =>
  `${API_URL}/api/v1/analyst/stream?token=${encodeURIComponent(token)}`;
