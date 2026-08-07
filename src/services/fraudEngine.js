export const TRUSTED_RECEIVERS = [
  'priya@safebank',
  'arjun@safebank',
  'mom@safebank',
  'rent.owner@safebank'
];

export const VERIFIED_MERCHANTS = [
  'campuscanteen.in',
  'metrorecharge.in',
  'bookmart.in',
  'electricity.gov.in'
];

export const getRiskLevelFromScore = (score) => {
  if (score <= 30) return 'LOW';
  if (score <= 65) return 'MEDIUM';
  return 'HIGH';
};

export const getDecisionFromScore = (score) => {
  if (score <= 30) return 'ALLOW';
  if (score <= 65) return 'VERIFY';
  return 'BLOCK';
};

export const evaluateTransactionLocal = ({ receiverAccount, amount, merchant }) => {
  let score = 5; // Baseline risk
  const reasons = [];
  const acc = (receiverAccount || '').toLowerCase().trim();
  const amt = Number(amount) || 0;
  const merch = (merchant || '').toLowerCase().trim();

  // 1. Receiver Account Check
  const isTrustedReceiver = TRUSTED_RECEIVERS.some(r => acc.includes(r.toLowerCase()));
  if (isTrustedReceiver) {
    score -= 10;
    reasons.push('Recipient is in trusted contacts list');
  } else if (!acc.includes('@safebank')) {
    score += 25;
    reasons.push('Recipient domain is outside verified safe network');
  } else {
    score += 10;
    reasons.push('Recipient account is unverified');
  }

  // 2. Amount Analysis
  if (amt > 50000) {
    score += 45;
    reasons.push('High value transaction exceeding ₹50,000');
  } else if (amt > 10000) {
    score += 25;
    reasons.push('Moderate to high payment value (₹10,000+)');
  } else if (amt > 0 && amt % 5000 === 0) {
    score += 15;
    reasons.push('Large round-figure transfer pattern detected');
  } else {
    reasons.push('Standard transaction amount within typical range');
  }

  // 3. Merchant / Website Reputation
  if (merch) {
    const isVerifiedMerch = VERIFIED_MERCHANTS.some(m => merch.includes(m.toLowerCase()));
    if (isVerifiedMerch) {
      score -= 10;
      reasons.push(`Verified merchant domain (${merch})`);
    } else if (merch.endsWith('.xyz') || merch.endsWith('.top') || merch.includes('crypto') || merch.includes('deal')) {
      score += 35;
      reasons.push(`Suspicious or high-risk domain pattern (${merch})`);
    } else {
      score += 10;
      reasons.push(`Unrated web merchant (${merch})`);
    }
  }

  // Final Score Normalization
  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const riskLevel = getRiskLevelFromScore(finalScore);
  const decision = getDecisionFromScore(finalScore);

  return {
    riskScore: finalScore,
    riskLevel,
    decision,
    reasons: reasons.length ? reasons : ['No abnormal risk factors detected'],
    engine: 'SafePay AI Rules Engine (Local)'
  };
};

const API_ENDPOINT = 'http://127.0.0.1:8000/api/v1/process-payment';

export const processPaymentRiskCheck = async ({ receiverAccount, amount, merchant, userId = 'user_01', deviceId = 'dev_web_client' }) => {
  try {
    const payload = {
      user_id: userId,
      target_account: receiverAccount,
      device_id: deviceId,
      amount: Number(amount),
      time_of_day: new Date().getHours(),
      location_risk: 0.1,
      is_known_device: 1,
      rapid_burst_count: 1,
      dev_metadata: {
        ip_address: '127.0.0.1',
        vpn_detected: false,
        is_emulator: false,
        merchant: merchant || undefined
      }
    };

    const res = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const data = await res.json();
      const rawScore = data.risk_score ?? data.riskScore ?? data.score ?? 0;
      const riskScore = Math.max(0, Math.min(100, Math.round(rawScore > 0 && rawScore <= 1 ? rawScore * 100 : rawScore)));
      const riskLevel = data.risk_level ?? data.riskLevel ?? getRiskLevelFromScore(riskScore);
      const decision = data.decision ?? data.action ?? getDecisionFromScore(riskScore);
      const reasons = Array.isArray(data.explainable_ai) ? data.explainable_ai : [data.detail || 'Evaluated by FastAPI risk engine'];

      return {
        riskScore,
        riskLevel,
        decision,
        reasons,
        engine: 'FastAPI Risk Engine'
      };
    }
  } catch (err) {
    console.warn('FastAPI engine unreachable, using local AI engine fallback:', err);
  }

  // Local fallback
  return evaluateTransactionLocal({ receiverAccount, amount, merchant });
};
