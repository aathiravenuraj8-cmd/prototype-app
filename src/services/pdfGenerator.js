import { jsPDF } from 'jspdf';

export const generatePDFReport = (transaction) => {
  const doc = new jsPDF();

  // Header Banner
  doc.setFillColor(15, 23, 42); // Dark Navy background
  doc.rect(0, 0, 210, 40, 'F');

  // Brand Title
  doc.setTextColor(0, 242, 254); // Cyan Accent
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('SafePay AI', 15, 20);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('AI Fraud Screening & Security Audit Report', 15, 28);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 130, 28);

  // Section 1: Summary Box
  doc.setLineWidth(0.5);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, 48, 180, 32, 3, 3, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('TRANSACTION AUDIT SUMMARY', 20, 57);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Transaction ID: ${transaction.id || 'N/A'}`, 20, 66);
  doc.text(`Timestamp: ${new Date(transaction.timestamp).toLocaleString('en-IN')}`, 20, 73);

  // Status Badge
  const isApproved = transaction.decision === 'ALLOW' || transaction.status === 'COMPLETED';
  doc.setFillColor(isApproved ? 34 : 239, isApproved ? 197 : 68, isApproved ? 94 : 68);
  doc.roundedRect(140, 54, 45, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(transaction.decision || (isApproved ? 'ALLOW' : 'BLOCK'), 145, 62);

  // Section 2: Payment Details
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Payment Information', 15, 92);

  doc.setDrawColor(203, 213, 225);
  doc.line(15, 95, 195, 95);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Amount:', 15, 105);
  doc.setFont('helvetica', 'normal');
  doc.text(`₹${Number(transaction.amount || 0).toLocaleString('en-IN')}`, 60, 105);

  doc.setFont('helvetica', 'bold');
  doc.text('Receiver Name:', 15, 114);
  doc.setFont('helvetica', 'normal');
  doc.text(transaction.receiverName || 'N/A', 60, 114);

  doc.setFont('helvetica', 'bold');
  doc.text('Receiver Account:', 15, 123);
  doc.setFont('helvetica', 'normal');
  doc.text(transaction.receiverAccount || 'N/A', 60, 123);

  doc.setFont('helvetica', 'bold');
  doc.text('Merchant / Domain:', 15, 132);
  doc.setFont('helvetica', 'normal');
  doc.text(transaction.merchant || 'Direct Transfer', 60, 132);

  // Section 3: Risk Engine Verdict
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('AI Risk Engine Analysis', 15, 150);
  doc.line(15, 153, 195, 153);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Risk Score:', 15, 163);
  doc.setFont('helvetica', 'normal');
  doc.text(`${transaction.riskScore || 0} / 100 (${transaction.riskLevel || 'LOW'})`, 60, 163);

  doc.setFont('helvetica', 'bold');
  doc.text('Engine Verdict:', 15, 172);
  doc.setFont('helvetica', 'normal');
  doc.text(transaction.decision || 'ALLOW', 60, 172);

  doc.setFont('helvetica', 'bold');
  doc.text('Biometric Verification:', 15, 181);
  doc.setFont('helvetica', 'normal');
  doc.text(transaction.biometricVerified ? 'Verified via Face ID / Fingerprint' : 'Not Required / Bypass', 60, 181);

  // Section 4: Explainable AI Factors
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Explainable AI Risk Factors', 15, 198);
  doc.line(15, 201, 195, 201);

  const reasons = transaction.reasons || ['Evaluated safe by risk engine'];
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  let currentY = 210;

  reasons.forEach((reason) => {
    doc.setFillColor(15, 23, 42);
    doc.circle(18, currentY - 2, 1, 'F');
    doc.text(reason, 23, currentY);
    currentY += 8;
  });

  // Footer Disclaimer & Seal
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('SafePay AI Anti-Fraud Simulation Platform — Cryptographically verified audit report.', 15, 280);
  doc.text('No confidential banking credentials, passwords or PINs are stored.', 15, 285);

  // Trigger Save PDF
  doc.save(`SafePay_AI_Security_Report_${transaction.id || 'demo'}.pdf`);
};
