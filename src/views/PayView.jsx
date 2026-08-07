import React, { useState } from 'react';
import {
  QrCode,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  Download,
  ShieldCheck
} from 'lucide-react';
import { RiskMeter } from '../components/RiskMeter';
import { BiometricModal } from '../components/BiometricModal';
import { DisclaimerNotice } from '../components/AppShell';
import { processPaymentRiskCheck } from '../services/fraudEngine';
import { generatePDFReport } from '../services/pdfGenerator';
import { saveTransaction } from '../services/storage';

const INITIAL_FORM = {
  receiverName: '',
  receiverAccount: '',
  amount: '',
  merchant: ''
};

export const PayView = ({ scanMode = false, onTransactionComplete }) => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [stage, setStage] = useState('form'); // 'form' | 'analysis' | 'success' | 'blocked'
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState('');

  const [riskAssessment, setRiskAssessment] = useState(null);
  const [completedRecord, setCompletedRecord] = useState(null);
  const [showBiometricModal, setShowBiometricModal] = useState(false);

  const handleInputChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateForm = () => {
    const errs = {};
    if (form.receiverName.trim().length < 2) {
      errs.receiverName = "Enter the receiver's name.";
    }
    if (form.receiverAccount.trim().length < 3) {
      errs.receiverAccount = 'Enter an account or UPI-style ID (e.g. name@safebank).';
    }
    const amt = Number(form.amount);
    if (!form.amount || Number.isNaN(amt) || amt <= 0) {
      errs.amount = 'Enter an amount greater than 0.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCheckPayment = async () => {
    if (!validateForm()) return;
    setIsAnalyzing(true);
    setApiError('');

    try {
      const result = await processPaymentRiskCheck({
        receiverAccount: form.receiverAccount.trim(),
        amount: Number(form.amount),
        merchant: form.merchant.trim()
      });
      setRiskAssessment(result);
      setStage('analysis');

      if (result.decision === 'VERIFY') {
        setShowBiometricModal(true);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Risk check failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFinalizeTransaction = async (biometricVerified = false, overrideAssessment = null) => {
    const assessment = overrideAssessment || riskAssessment;
    if (!assessment) return;

    setIsAnalyzing(true);
    setApiError('');

    try {
      const isBlocked = assessment.decision === 'BLOCK';
      const record = {
        id: `tx_${Math.floor(100000 + Math.random() * 900000)}`,
        receiverName: form.receiverName.trim(),
        receiverAccount: form.receiverAccount.trim(),
        amount: Number(form.amount),
        merchant: form.merchant.trim(),
        timestamp: Date.now(),
        riskScore: assessment.riskScore,
        riskLevel: assessment.riskLevel,
        decision: assessment.decision,
        status: isBlocked ? 'BLOCKED' : 'COMPLETED',
        biometricVerified,
        reasons: assessment.reasons
      };

      saveTransaction(record);
      setCompletedRecord(record);
      setStage(isBlocked ? 'blocked' : 'success');
      if (onTransactionComplete) onTransactionComplete(record);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Could not record transaction');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setRiskAssessment(null);
    setCompletedRecord(null);
    setStage('form');
    setApiError('');
  };

  return (
    <div>
      {/* Stage 1: Form */}
      {stage === 'form' && (
        <div className="card-surface p-5">
          {scanMode && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-dashed border-primary/50 bg-primary/5 p-4">
              <QrCode className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
              <p className="text-xs text-muted-foreground">
                Scan & Pay is mocked for the demo — type the receiver details below instead.
              </p>
            </div>
          )}

          <h1 className="font-display text-xl font-bold text-foreground">Send Money</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            SafePay AI checks the payment before any money moves.
          </p>

          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleCheckPayment();
            }}
          >
            <FormInput
              id="receiverName"
              label="Receiver name"
              value={form.receiverName}
              onChange={(val) => handleInputChange('receiverName', val)}
              placeholder="e.g. Priya Sharma"
              error={errors.receiverName}
            />

            <FormInput
              id="receiverAccount"
              label="Receiver account / UPI-style ID"
              value={form.receiverAccount}
              onChange={(val) => handleInputChange('receiverAccount', val)}
              placeholder="e.g. priya@safebank"
              error={errors.receiverAccount}
            />

            <FormInput
              id="amount"
              label="Amount (₹)"
              type="number"
              value={form.amount}
              onChange={(val) => handleInputChange('amount', val)}
              placeholder="500"
              error={errors.amount}
            />

            <FormInput
              id="merchant"
              label="Website / merchant (optional)"
              value={form.merchant}
              onChange={(val) => handleInputChange('merchant', val)}
              placeholder="e.g. campuscanteen.in"
              error={errors.merchant}
            />

            {apiError && <p role="alert" className="text-xs text-destructive">{apiError}</p>}

            <button
              type="submit"
              disabled={isAnalyzing}
              className="brand-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-semibold text-primary-foreground shadow-lg disabled:opacity-60 transition-opacity hover:opacity-95"
            >
              {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isAnalyzing ? 'Analysing…' : 'Check Transaction'}
            </button>
          </form>
          <DisclaimerNotice />
        </div>
      )}

      {/* Stage 2: Risk Assessment */}
      {stage === 'analysis' && riskAssessment && (
        <div className="card-surface p-5 space-y-4 animate-in fade-in duration-300">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            AI Risk Analysis
          </p>

          <div className="mt-4 flex justify-center">
            <RiskMeter score={riskAssessment.riskScore} level={riskAssessment.riskLevel} />
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-4 text-center">
            {riskAssessment.riskLevel === 'LOW' ? (
              <p className="flex items-center justify-center gap-2 font-semibold text-success text-sm">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" /> Transaction appears safe
              </p>
            ) : riskAssessment.riskLevel === 'MEDIUM' ? (
              <p className="flex items-center justify-center gap-2 font-semibold text-warning text-sm">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" /> Extra verification needed
              </p>
            ) : (
              <p className="flex items-center justify-center gap-2 font-semibold text-destructive text-sm">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" /> Potential fraud detected
              </p>
            )}

            <p className="mt-1 text-xs text-muted-foreground">
              Decision: <strong className="text-foreground">{riskAssessment.decision}</strong> · Paying ₹{Number(form.amount).toLocaleString('en-IN')} to {form.receiverName}
            </p>
          </div>

          <div>
            <h2 className="font-display text-sm font-semibold text-foreground">
              Why SafePay AI decided this
            </h2>
            <ul className="mt-2 space-y-2">
              {riskAssessment.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          {apiError && <p role="alert" className="text-xs text-destructive">{apiError}</p>}

          <div className="pt-2 space-y-2">
            {riskAssessment.decision === 'ALLOW' && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleFinalizeTransaction(false)}
                className="brand-gradient w-full rounded-xl py-3.5 font-semibold text-primary-foreground shadow-md disabled:opacity-60"
              >
                {isAnalyzing ? 'Sending…' : 'Continue & Pay'}
              </button>
            )}

            {riskAssessment.decision === 'VERIFY' && (
              <button
                type="button"
                onClick={() => setShowBiometricModal(true)}
                className="w-full rounded-xl bg-warning py-3.5 font-semibold text-warning-foreground shadow-md transition-opacity hover:opacity-95"
              >
                Verify with biometrics
              </button>
            )}

            {riskAssessment.decision === 'BLOCK' && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleFinalizeTransaction(false)}
                className="w-full rounded-xl bg-destructive py-3.5 font-semibold text-destructive-foreground shadow-md disabled:opacity-60 transition-opacity hover:opacity-95"
              >
                {isAnalyzing ? 'Blocking…' : 'Block this payment'}
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="w-full rounded-xl border border-border py-3 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Stage 3: Success */}
      {stage === 'success' && completedRecord && (
        <ResultCard
          tone="success"
          title="Payment successful"
          subtitle={`₹${completedRecord.amount.toLocaleString('en-IN')} sent to ${completedRecord.receiverName}`}
          record={completedRecord}
          onDone={handleReset}
        />
      )}

      {/* Stage 3: Blocked */}
      {stage === 'blocked' && completedRecord && (
        <ResultCard
          tone="danger"
          title="Payment blocked"
          subtitle="SafePay AI stopped this mock transaction because it looks fraudulent."
          record={completedRecord}
          onDone={handleReset}
        />
      )}

      {/* Biometric Verification Modal */}
      <BiometricModal
        open={showBiometricModal}
        riskScore={riskAssessment?.riskScore}
        reasons={riskAssessment?.reasons || []}
        onCancel={() => setShowBiometricModal(false)}
        onVerified={() => {
          setShowBiometricModal(false);
          handleFinalizeTransaction(true);
        }}
      />
    </div>
  );
};

const FormInput = ({ id, label, value, onChange, placeholder, error, type = 'text' }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-medium text-foreground mb-1">
      {label}
    </label>
    <input
      id={id}
      type={type}
      inputMode={type === 'number' ? 'decimal' : undefined}
      value={value}
      placeholder={placeholder}
      aria-invalid={!!error}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-input bg-muted/40 px-4 py-3 text-sm outline-none focus:border-primary transition-colors"
    />
    {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
  </div>
);

const ResultCard = ({ tone, title, subtitle, record, onDone }) => (
  <div className="card-surface p-6 text-center space-y-4 animate-in zoom-in-95 duration-200">
    {tone === 'success' ? (
      <CheckCircle2 className="mx-auto h-14 w-14 text-success" aria-hidden="true" />
    ) : (
      <ShieldAlert className="mx-auto h-14 w-14 text-destructive" aria-hidden="true" />
    )}

    <div>
      <h1 className="font-display text-xl font-bold text-foreground">{title}</h1>
      <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
    </div>

    <dl className="space-y-2 rounded-xl border border-border bg-muted/30 p-4 text-left text-xs">
      <DetailRow label="Transaction ID" value={record.id} />
      <DetailRow label="Risk score" value={`${record.riskScore} / 100 (${record.riskLevel})`} />
      <DetailRow label="Decision" value={record.decision} />
      <DetailRow
        label="Biometric"
        value={record.biometricVerified ? 'Verified (simulated)' : 'Not required'}
      />
    </dl>

    <button
      type="button"
      onClick={() => generatePDFReport(record)}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors"
    >
      <Download className="h-4 w-4" aria-hidden="true" /> Download PDF report
    </button>

    <button
      type="button"
      onClick={onDone}
      className="brand-gradient w-full rounded-xl py-3 font-semibold text-primary-foreground shadow-md transition-opacity hover:opacity-95 text-xs"
    >
      Make another payment
    </button>
  </div>
);

const DetailRow = ({ label, value }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-medium text-foreground">{value}</dd>
  </div>
);
