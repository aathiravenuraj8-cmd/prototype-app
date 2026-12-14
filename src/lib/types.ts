export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type Decision = 'ALLOW' | 'VERIFY' | 'BLOCK';
export type FriLevel = 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
export type ReceiverKind = 'trusted_contact' | 'verified_merchant' | 'unknown';
export type PaySource = 'manual' | 'qr';

export interface Controls {
  daily_limit: number;
  per_txn_limit: number;
  allow_qr: boolean;
  allow_new_payees: boolean;
  allow_night: boolean;
}

export interface RiskInput {
  receiverId: string;
  amount: number;
  hour: number;
  merchant?: string;
  source?: PaySource;
}

export interface RiskContext {
  receiverKind: ReceiverKind;
  isNewPayee: boolean;
  friLevel?: FriLevel | null;
  knownDevice?: boolean;
  vpn?: boolean;
  emulator?: boolean;
  muleTransfers?: number;
  recentPayments?: number;
  historyAmounts?: number[];
  spentToday?: number;
  controls?: Partial<Controls>;
}

export interface Reason {
  id: string;
  points: number;
  text: string;
}

export interface RiskResult {
  score: number;
  level: RiskLevel;
  decision: Decision;
  reasons: Reason[];
  forced: boolean;
}

export interface FriHit {
  level: FriLevel;
  reports: number;
  name: string;
}

export type TxStatus = 'COMPLETED' | 'BLOCKED';

export interface Transaction {
  id: string;
  receiverName: string;
  receiverId: string;
  amount: number;
  merchant: string;
  timestamp: number;
  riskScore: number;
  riskLevel: RiskLevel;
  decision: Decision;
  status: TxStatus;
  verifiedBy: 'none' | 'otp' | 'biometric' | 'guardian';
  reasons: string[];
  engine: 'api' | 'on-device';
  latencyMs?: number;
  source?: PaySource;
  note?: string;
}
