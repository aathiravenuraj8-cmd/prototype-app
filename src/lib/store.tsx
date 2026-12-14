import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';
import { apiLogin, apiPutControls } from './api';
import { newId } from './hash';
import { DEFAULT_CONTROLS, policy } from './policy';
import { canAdd, type SafetyEvent, type SafetyKind } from './safety';
import { readJson, writeJson } from './storage';
import type { Controls, Transaction } from './types';

export interface GuardianSettings {
  enabled: boolean;
  name: string;
  threshold: number;
}

export interface SimSettings {
  vpn: boolean;
  emulator: boolean;
  newDevice: boolean;
}

export interface AppState {
  user: { name: string } | null;
  token: string | null;
  balance: number;
  transactions: Transaction[];
  controls: Controls;
  guardian: GuardianSettings;
  safety: SafetyEvent[];
  quizBest: number;
  sim: SimSettings;
}

const now = Date.now();
const seedTransactions = (): Transaction[] => [
  {
    id: newId(),
    receiverName: 'Campus Canteen',
    receiverId: 'canteen@sbi',
    amount: 120,
    merchant: 'campuscanteen.in',
    timestamp: now - 2 * 3600_000,
    riskScore: 0,
    riskLevel: 'LOW',
    decision: 'ALLOW',
    status: 'COMPLETED',
    verifiedBy: 'none',
    reasons: ['verified_merchant'],
    engine: 'on-device',
  },
  {
    id: newId(),
    receiverName: 'Unknown "promo" account',
    receiverId: 'promo.pay@unknown',
    amount: 15000,
    merchant: 'fast-crypto-deals.xyz',
    timestamp: now - 26 * 3600_000,
    riskScore: 91,
    riskLevel: 'HIGH',
    decision: 'BLOCK',
    status: 'BLOCKED',
    verifiedBy: 'none',
    reasons: ['merchant_suspicious', 'new_payee', 'amount_high'],
    engine: 'on-device',
  },
  {
    id: newId(),
    receiverName: 'Amma',
    receiverId: 'amma@oksbi',
    amount: 500,
    merchant: '',
    timestamp: now - 50 * 3600_000,
    riskScore: 0,
    riskLevel: 'LOW',
    decision: 'ALLOW',
    status: 'COMPLETED',
    verifiedBy: 'none',
    reasons: ['trusted_contact'],
    engine: 'on-device',
  },
];

export const initialState = (): AppState => ({
  user: null,
  token: null,
  balance: policy.ledger.opening_balance,
  transactions: seedTransactions(),
  controls: { ...DEFAULT_CONTROLS },
  guardian: { enabled: false, name: 'Amma', threshold: policy.guardian.default_threshold },
  safety: [
    { ts: now - 3 * 86_400_000, kind: 'quiz', points: 12 },
    { ts: now - 2 * 86_400_000, kind: 'scan', points: 2 },
  ],
  quizBest: 4,
  sim: { vpn: false, emulator: false, newDevice: false },
});

type Action =
  | { type: 'login'; name: string; token: string | null; balance?: number }
  | { type: 'logout' }
  | { type: 'token'; token: string | null; balance?: number }
  | { type: 'record'; tx: Transaction; balance?: number }
  | { type: 'controls'; controls: Controls }
  | { type: 'guardian'; guardian: GuardianSettings }
  | { type: 'safety'; kind: SafetyKind; points: number }
  | { type: 'quiz'; correct: number }
  | { type: 'sim'; sim: SimSettings }
  | { type: 'reset' };

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'login':
      return { ...s, user: { name: a.name }, token: a.token, balance: a.balance ?? s.balance };
    case 'logout':
      return { ...s, user: null, token: null };
    case 'token':
      return { ...s, token: a.token, balance: a.balance ?? s.balance };
    case 'record':
      return {
        ...s,
        transactions: [a.tx, ...s.transactions].slice(0, 200),
        balance: a.balance ?? s.balance,
      };
    case 'controls':
      return { ...s, controls: a.controls };
    case 'guardian':
      return { ...s, guardian: a.guardian };
    case 'safety':
      if (!canAdd(s.safety, a.kind)) return s;
      return { ...s, safety: [...s.safety, { ts: Date.now(), kind: a.kind, points: a.points }].slice(-200) };
    case 'quiz': {
      if (a.correct <= s.quizBest) return s;
      const gain = (a.correct - s.quizBest) * 3;
      return {
        ...s,
        quizBest: a.correct,
        safety: [...s.safety, { ts: Date.now(), kind: 'quiz' as const, points: gain }],
      };
    }
    case 'sim':
      return { ...s, sim: a.sim };
    case 'reset':
      return { ...initialState(), user: s.user, token: s.token };
  }
}

interface Store {
  state: AppState;
  deviceId: string;
  login: (name: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<string | null>;
  record: (tx: Transaction, balance?: number) => void;
  setControls: (c: Controls) => void;
  setGuardian: (g: GuardianSettings) => void;
  addSafety: (kind: SafetyKind, points: number) => void;
  finishQuiz: (correct: number) => void;
  setSim: (s: SimSettings) => void;
  resetDemo: () => void;
}

const StoreCtx = createContext<Store | null>(null);

export const getDeviceId = (): string => {
  const existing = readJson<string | null>('device', null);
  if (existing) return existing;
  const id = newId();
  writeJson('device', id);
  return id;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    ...initialState(),
    ...readJson<Partial<AppState>>('state', {}),
  }));
  const deviceId = useMemo(getDeviceId, []);

  useEffect(() => writeJson('state', state), [state]);

  const login = useCallback(
    async (name: string) => {
      try {
        const r = await apiLogin(name, 'user', deviceId);
        dispatch({ type: 'login', name, token: r.access_token });
        apiPutControls(state.controls, r.access_token).catch(() => {});
      } catch {
        dispatch({ type: 'login', name, token: null });
      }
    },
    [deviceId, state.controls],
  );

  const refreshToken = useCallback(async () => {
    if (!state.user) return null;
    try {
      const r = await apiLogin(state.user.name, 'user', deviceId);
      dispatch({ type: 'token', token: r.access_token });
      apiPutControls(state.controls, r.access_token).catch(() => {});
      return r.access_token;
    } catch {
      return null;
    }
  }, [state.user, state.controls, deviceId]);

  const setControls = useCallback(
    (c: Controls) => {
      dispatch({ type: 'controls', controls: c });
      dispatch({ type: 'safety', kind: 'controls_set', points: 4 });
      if (state.token) apiPutControls(c, state.token).catch(() => {});
    },
    [state.token],
  );

  const store = useMemo<Store>(
    () => ({
      state,
      deviceId,
      login,
      refreshToken,
      logout: () => dispatch({ type: 'logout' }),
      record: (tx, balance) => dispatch({ type: 'record', tx, balance }),
      setControls,
      setGuardian: (g) => {
        dispatch({ type: 'guardian', guardian: g });
        if (g.enabled) dispatch({ type: 'safety', kind: 'guardian_on', points: 5 });
      },
      addSafety: (kind, points) => dispatch({ type: 'safety', kind, points }),
      finishQuiz: (correct) => dispatch({ type: 'quiz', correct }),
      setSim: (sim) => dispatch({ type: 'sim', sim }),
      resetDemo: () => dispatch({ type: 'reset' }),
    }),
    [state, deviceId, login, refreshToken, setControls],
  );

  return <StoreCtx.Provider value={store}>{children}</StoreCtx.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreCtx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}
