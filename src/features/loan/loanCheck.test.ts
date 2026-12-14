import { checkLoan } from './loanCheck';

describe('loan / investment checker', () => {
  it('recognises a registered lender with no red flags', () => {
    const r = checkLoan('Bajaj Finserv personal loan');
    expect(r.verdict).toBe('REGISTERED');
    expect(r.match?.entity).toBe('Bajaj Finance Ltd');
  });

  it('flags known bad apps', () => {
    expect(checkLoan('CashNow 5 Minute Loan').verdict).toBe('AVOID');
  });

  it('detects classic scam offers', () => {
    const r = checkLoan(
      'Join our Telegram group! Double your money in 30 days, guaranteed returns. Pay Rs 499 processing fee.',
    );
    expect(r.verdict).toBe('AVOID');
    expect(r.flags.map((f) => f.id)).toEqual(
      expect.arrayContaining(['double_money', 'guaranteed_returns', 'upfront_fee', 'telegram_whatsapp']),
    );
  });

  it('is cautious about unknown apps without red flags', () => {
    expect(checkLoan('Some New Lending App').verdict).toBe('CAUTION');
  });
});
