export interface UpiIntent {
  pa: string;
  pn?: string;
  am?: number;
  tn?: string;
}

/** Parses upi://pay?pa=&pn=&am= strings (UPI deep-link spec). Returns null when it is not a payment intent. */
export function parseUpi(raw: string): UpiIntent | null {
  const text = raw.trim();
  if (!/^upi:\/\/pay\?/i.test(text)) return null;
  const params = new URLSearchParams(text.slice(text.indexOf('?') + 1));
  const pa = params.get('pa')?.trim();
  if (!pa || !/^[\w.-]{2,}@[\w.-]{2,}$/.test(pa)) return null;
  const amRaw = params.get('am');
  const am = amRaw ? Number(amRaw) : undefined;
  return {
    pa: pa.toLowerCase(),
    pn: params.get('pn')?.trim() || undefined,
    am: am !== undefined && Number.isFinite(am) && am > 0 ? Math.round(am * 100) / 100 : undefined,
    tn: params.get('tn')?.trim() || undefined,
  };
}

export const DEMO_QR_CODES = [
  { label: 'Campus Canteen ₹120', value: 'upi://pay?pa=canteen@sbi&pn=Campus%20Canteen&am=120&cu=INR' },
  {
    label: '"Prize claim" ₹15,000',
    value: 'upi://pay?pa=9876500021@upi&pn=KYC%20Support%20Desk&am=15000&cu=INR',
  },
  { label: 'Metro recharge', value: 'upi://pay?pa=metro@paytm&pn=Metro%20Recharge&cu=INR' },
];
