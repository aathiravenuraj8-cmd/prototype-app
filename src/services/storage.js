const USER_KEY = 'safepay-ai-demo-user';
const TRANSACTIONS_KEY = 'safepay-ai-transactions';
export const DEFAULT_BALANCE = 25000;

export const getDemoUser = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(USER_KEY);
};

export const setDemoUser = (username) => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(USER_KEY, username);
};

export const removeDemoUser = () => {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(USER_KEY);
};

const INITIAL_TRANSACTIONS = [
  {
    id: 'tx_984102',
    receiverName: 'Priya Sharma',
    receiverAccount: 'priya@safebank',
    amount: 500,
    merchant: 'campuscanteen.in',
    timestamp: Date.now() - 3600000 * 2,
    riskScore: 12,
    riskLevel: 'LOW',
    decision: 'ALLOW',
    status: 'COMPLETED',
    biometricVerified: false,
    reasons: ['Trusted receiver contact', 'Normal transaction amount', 'Verified merchant domain']
  },
  {
    id: 'tx_873194',
    receiverName: 'Metro Recharge',
    receiverAccount: 'metro.pay@safebank',
    amount: 250,
    merchant: 'metrorecharge.in',
    timestamp: Date.now() - 3600000 * 24,
    riskScore: 8,
    riskLevel: 'LOW',
    decision: 'ALLOW',
    status: 'COMPLETED',
    biometricVerified: false,
    reasons: ['Low amount utility transaction', 'Verified merchant']
  },
  {
    id: 'tx_762105',
    receiverName: 'Unknown Merchant',
    receiverAccount: 'promo.pay@unknown-pay.org',
    amount: 15000,
    merchant: 'fast-crypto-deals.xyz',
    timestamp: Date.now() - 3600000 * 48,
    riskScore: 78,
    riskLevel: 'HIGH',
    decision: 'BLOCK',
    status: 'BLOCKED',
    biometricVerified: false,
    reasons: ['High risk unverified TLD (.xyz)', 'Unusual round figure burst transfer', 'Brand new unverified recipient']
  }
];

export const getStoredTransactions = () => {
  if (typeof window === 'undefined') return INITIAL_TRANSACTIONS;
  const stored = window.localStorage.getItem(TRANSACTIONS_KEY);
  if (!stored) {
    window.localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(INITIAL_TRANSACTIONS));
    return INITIAL_TRANSACTIONS;
  }
  try {
    return JSON.parse(stored);
  } catch {
    return INITIAL_TRANSACTIONS;
  }
};

export const saveTransaction = (newTx) => {
  const transactions = getStoredTransactions();
  const updated = [newTx, ...transactions];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(updated));
  }
  return updated;
};
