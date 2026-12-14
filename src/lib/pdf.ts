/**
 * PDF generation. jsPDF is loaded on demand (dynamic import) so it never sits
 * in the main bundle. Helvetica has no ₹ glyph, so amounts are written "Rs.".
 */
import { reasonText } from './policy';
import type { Transaction } from './types';

const rs = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`;
const fmtTime = (ts: number) => new Date(ts).toLocaleString('en-IN');

async function base(title: string, subtitle: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  doc.setFillColor(5, 6, 15);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setTextColor(232, 236, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('Fin', 15, 20);
  doc.setTextColor(0, 229, 255);
  doc.text('Shield', 15 + doc.getTextWidth('Fin'), 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(200, 205, 240);
  doc.text(title, 15, 28);
  doc.text(`Generated ${fmtTime(Date.now())}`, 195, 28, { align: 'right' });
  doc.setTextColor(30, 35, 60);
  doc.setFontSize(9);
  doc.text(subtitle, 15, 46);
  return doc;
}

function rows(doc: import('jspdf').jsPDF, y: number, items: [string, string][]) {
  doc.setFontSize(10);
  for (const [k, v] of items) {
    doc.setFont('helvetica', 'bold');
    doc.text(k, 15, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(v, 125);
    doc.text(lines, 70, y);
    y += 7 * lines.length;
  }
  return y;
}

function section(doc: import('jspdf').jsPDF, y: number, title: string) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 20, 45);
  doc.text(title, 15, y);
  doc.setDrawColor(200, 205, 225);
  doc.line(15, y + 2.5, 195, y + 2.5);
  doc.setTextColor(30, 35, 60);
  return y + 11;
}

function footer(doc: import('jspdf').jsPDF) {
  doc.setFontSize(8);
  doc.setTextColor(110, 116, 150);
  doc.text(
    'FinShield HACKZ 2026 demo. Payments, balance, FRI list, OTP and biometrics are SIMULATED.',
    15,
    282,
  );
  doc.text('No passwords, OTPs, PINs, card numbers or biometric data are stored.', 15, 287);
}

const reasonsFor = (tx: Transaction) => tx.reasons.map((r) => reasonText(r));

export async function downloadTransactionReport(tx: Transaction) {
  const doc = await base(
    'Payment risk report',
    'Demo / simulated transaction, explained by the FinShield risk engine.',
  );
  let y = section(doc, 58, 'Payment');
  y = rows(doc, y, [
    ['Transaction ID', tx.id],
    ['Time', fmtTime(tx.timestamp)],
    ['Receiver', `${tx.receiverName} (${tx.receiverId})`],
    ['Amount', rs(tx.amount)],
    ['Merchant / website', tx.merchant || 'Direct transfer'],
    ['Status', tx.status],
  ]);
  y = section(doc, y + 6, 'Risk decision');
  y = rows(doc, y, [
    ['Risk score', `${tx.riskScore} / 100 (${tx.riskLevel})`],
    ['Decision', tx.decision],
    ['Verified by', tx.verifiedBy === 'none' ? 'Not required' : `${tx.verifiedBy} (simulated)`],
    ['Engine', tx.engine === 'api' ? 'FastAPI risk engine' : 'On-device engine'],
  ]);
  y = section(doc, y + 6, 'Why FinShield decided this');
  doc.setFontSize(10);
  for (const r of reasonsFor(tx)) {
    doc.text(`•  ${r}`, 17, y);
    y += 7;
  }
  footer(doc);
  doc.save(`FinShield_report_${tx.id.slice(0, 8)}.pdf`);
}

export async function downloadComplaintSummary(tx: Transaction, extra?: string) {
  const doc = await base(
    'Cyber-fraud complaint summary',
    'Pre-filled summary to help you report on 1930 or cybercrime.gov.in. Review and correct it before submitting.',
  );
  let y = section(doc, 58, 'Incident');
  y = rows(doc, y, [
    ['Transaction ID', tx.id],
    ['Date & time', fmtTime(tx.timestamp)],
    ['Suspect receiver', `${tx.receiverName}`],
    ['Suspect UPI / phone', tx.receiverId],
    ['Amount involved', rs(tx.amount)],
    ['Status', tx.status === 'BLOCKED' ? 'Blocked by FinShield (no money moved)' : 'Payment completed'],
    ['Website / link', tx.merchant || 'Not applicable'],
  ]);
  y = section(doc, y + 6, 'Red flags detected');
  doc.setFontSize(10);
  for (const r of reasonsFor(tx)) {
    doc.text(`•  ${r}`, 17, y);
    y += 7;
  }
  if (extra) {
    y = section(doc, y + 6, 'Notes');
    doc.text(doc.splitTextToSize(extra, 175), 15, y);
    y += 14;
  }
  y = section(doc, y + 6, 'What to do now');
  doc.setFontSize(10);
  [
    '1. Call the National Cyber Crime Helpline 1930 immediately (within the golden hour).',
    '2. File the complaint at https://cybercrime.gov.in and keep the acknowledgement number.',
    '3. Inform your bank and ask them to block / mark the receiver account.',
    '4. Report the number on sancharsaathi.gov.in (Chakshu). Never share OTP or UPI PIN.',
  ].forEach((line) => {
    doc.text(line, 15, y);
    y += 7;
  });
  footer(doc);
  doc.save(`FinShield_complaint_${tx.id.slice(0, 8)}.pdf`);
}
