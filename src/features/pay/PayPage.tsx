import { AnimatePresence } from 'framer-motion';
import { QrCode, ScanLine } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useSearchParams } from 'react-router-dom';
import { FramePortal } from '../../components/layout/FramePortal';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { Stagger, StaggerItem } from '../../components/ui/Stagger';
import { useToast } from '../../components/ui/Toast';
import { ApiError, apiGuardianRequest } from '../../lib/api';
import { inr } from '../../lib/format';
import { needsPauseAndThink } from '../../lib/riskEngine';
import { useStore } from '../../lib/store';
import type { Transaction } from '../../lib/types';
import { attachApiId, createRequest } from '../guardian/guardianStore';
import { GuardianWait } from './GuardianWait';
import { OutcomeView } from './OutcomeView';
import { PauseAndThink } from './PauseAndThink';
import { ReceiverRiskTag, type ReceiverInfo } from './ReceiverRiskTag';
import { RiskResultView } from './RiskResultView';
import { usePaymentCheck, type CheckOutcome, type PayForm } from './usePaymentCheck';
import { VerifyModal } from './VerifyModal';

const EMPTY: PayForm = { receiverId: '', receiverName: '', amount: '', merchant: '', source: 'manual' };

export const DEMO_JOURNEYS: Record<string, { label: string; form: PayForm }> = {
  a: {
    label: '₹120 → canteen',
    form: {
      receiverId: 'canteen@sbi',
      receiverName: 'Campus Canteen',
      amount: '120',
      merchant: '',
      source: 'manual',
    },
  },
  b: {
    label: '₹4,999 → new payee',
    form: {
      receiverId: 'rahul.k@okaxis',
      receiverName: 'Rahul K',
      amount: '4999',
      merchant: '',
      source: 'manual',
    },
  },
  c: {
    label: '₹15,000 → “KYC desk”',
    form: {
      receiverId: '9876500021@upi',
      receiverName: 'KYC Support Desk',
      amount: '15000',
      merchant: '',
      source: 'manual',
    },
  },
};

type Step = 'pause' | 'guardian' | 'verify' | 'confirm';
type Errors = Partial<Record<'receiverId' | 'receiverName' | 'amount', string>>;

const RECEIVER_RE = /^[\w.-]{2,}@[\w.-]{2,}$/;
const PHONE_RE = /^(\+?91)?[6-9]\d{9}$/;

export default function PayPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { state, addSafety } = useStore();
  const { runCheck, confirm, recordBlocked } = usePaymentCheck();
  const location = useLocation();
  const [params, setParams] = useSearchParams();

  const [form, setForm] = useState<PayForm>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [check, setCheck] = useState<CheckOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [steps, setSteps] = useState<Step[]>([]);
  const [guardianReq, setGuardianReq] = useState<{ id: string; apiId?: string } | null>(null);
  const [outcome, setOutcome] = useState<{ tx: Transaction; balance: number; tips?: boolean } | null>(null);
  const verifiedBy = useRef<Transaction['verifiedBy']>('none');
  const receiverInfo = useRef<ReceiverInfo | null>(null);

  // Prefill from ?demo=a|b|c or from a scanned QR (router state).
  useEffect(() => {
    const demo = params.get('demo');
    const fromQr = location.state as Partial<PayForm> | null;
    if (demo && DEMO_JOURNEYS[demo]) {
      reset(DEMO_JOURNEYS[demo].form);
      setParams({}, { replace: true });
    } else if (fromQr?.receiverId) {
      reset({ ...EMPTY, ...fromQr, source: 'qr' });
      window.history.replaceState({}, '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, location.state]);

  // Each new view (form → result → outcome) starts at the top of the scroll area.
  const view = outcome ? 'outcome' : check ? 'result' : 'form';
  useEffect(() => {
    document.getElementById('main')?.scrollTo({ top: 0 });
  }, [view]);

  const reset = (next: PayForm = EMPTY) => {
    setForm(next);
    setErrors({});
    setCheck(null);
    setSteps([]);
    setGuardianReq(null);
    setOutcome(null);
    setError('');
    verifiedBy.current = 'none';
  };

  const set = (k: keyof PayForm) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const onInfo = useCallback((i: ReceiverInfo | null) => {
    receiverInfo.current = i;
    if (i?.name) setForm((f) => (f.receiverName ? f : { ...f, receiverName: i.name! }));
  }, []);

  const validate = (): boolean => {
    const e: Errors = {};
    const id = form.receiverId.trim();
    if (!RECEIVER_RE.test(id) && !PHONE_RE.test(id.replace(/[\s-]/g, '')))
      e.receiverId = t('pay.errors.receiver');
    if (form.receiverName.trim().length < 2) e.receiverName = t('pay.errors.name');
    const amt = Number(form.amount);
    if (!form.amount || !Number.isFinite(amt) || amt <= 0) e.amount = t('pay.errors.amount');
    else if (amt > state.balance) e.amount = t('pay.errors.insufficient_funds');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setError('');
    try {
      setCheck(await runCheck(form));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'generic');
    } finally {
      setBusy(false);
    }
  };

  // ---- step machine: pause → guardian → verify → confirm ----
  const amount = Number(form.amount);
  const fixedBlock =
    !!check &&
    (check.fri?.level === 'VERY_HIGH' || check.result.reasons.some((r) => r.id.startsWith('control_')));
  const canAskGuardian = state.guardian.enabled && !fixedBlock;

  const plan = (override: boolean) => {
    if (!check) return;
    const s: Step[] = [];
    if (override || needsPauseAndThink(check.result, amount, check.isNewPayee)) s.push('pause');
    if (
      state.guardian.enabled &&
      (override || amount > state.guardian.threshold || check.result.level === 'HIGH')
    )
      s.push('guardian');
    if (override || check.result.decision === 'VERIFY') s.push('verify');
    s.push('confirm');
    setSteps(s);
  };
  const next = () => setSteps((s) => s.slice(1));
  const current = steps[0];

  const block = (reason?: string, tips = false) => {
    if (!check) return;
    const tx = recordBlocked(form, check, reason);
    addSafety(reason === 'user_on_call' ? 'pause_yes' : 'blocked_risky', reason === 'user_on_call' ? 5 : 3);
    setSteps([]);
    setGuardianReq(null);
    setOutcome({ tx, balance: state.balance, tips });
  };

  // Create the guardian request when that step starts.
  useEffect(() => {
    if (current !== 'guardian' || !check || guardianReq) return;
    const req = createRequest({
      user: state.user?.name ?? 'User',
      guardian: state.guardian.name,
      receiverName: form.receiverName,
      receiverId: form.receiverId,
      amount,
      score: check.result.score,
      level: check.result.level,
      reasons: check.result.reasons.map((r) => r.id),
    });
    setGuardianReq({ id: req.id });
    if (state.token && check.checkId) {
      apiGuardianRequest({ check_id: check.checkId, guardian_name: state.guardian.name }, state.token)
        .then((r) => {
          attachApiId(req.id, r.id);
          setGuardianReq({ id: req.id, apiId: r.id });
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  // Money moves only at the confirm step.
  useEffect(() => {
    if (current !== 'confirm' || !check) return;
    let live = true;
    setBusy(true);
    void confirm(form, check, verifiedBy.current, guardianReq?.apiId).then((r) => {
      if (!live) return;
      setBusy(false);
      setSteps([]);
      if (r.ok) {
        setOutcome({ tx: r.tx, balance: r.balance });
        toast({
          tone: 'safe',
          title: t('pay.success'),
          description: t('pay.successBody', { amount: inr(r.tx.amount), name: r.tx.receiverName }),
        });
      } else {
        setError(r.error);
      }
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  if (outcome) {
    return (
      <OutcomeView
        tx={outcome.tx}
        balance={outcome.balance}
        onAgain={() => reset()}
        tips={
          outcome.tips
            ? {
                title: t('pause.yesTitle'),
                body: t('pause.yesBody'),
                items: t('pause.tips', { returnObjects: true }) as string[],
              }
            : null
        }
      />
    );
  }

  return (
    <>
      {check ? (
        <RiskResultView
          form={form}
          check={check}
          busy={busy}
          error={error}
          canAskGuardian={canAskGuardian}
          onProceed={() => plan(false)}
          onBlock={() => block()}
          onAskGuardian={() => plan(true)}
          onCancel={() => reset()}
        />
      ) : (
        <Stagger className="space-y-3.5">
          <StaggerItem>
            <div className="flex items-end justify-between">
              <div>
                <h1 className="text-[22px] font-bold">{t('pay.title')}</h1>
                <p className="text-sm text-muted">{t('pay.subtitle')}</p>
              </div>
            </div>
          </StaggerItem>

          {form.source === 'qr' && Number(form.amount) > 0 && (
            <StaggerItem>
              <NeonCard tone="danger" className="flex items-start gap-3" role="alert">
                <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
                <p className="text-sm font-semibold">
                  {t('pay.sendingWarning', { amount: inr(Number(form.amount)) })}
                </p>
              </NeonCard>
            </StaggerItem>
          )}

          <StaggerItem>
            <NeonCard tone="brand">
              <form noValidate onSubmit={onCheck} className="space-y-4" aria-label={t('pay.title')}>
                {form.source === 'qr' && (
                  <Chip tone="insight" icon={<ScanLine className="h-3.5 w-3.5" aria-hidden />}>
                    {t('pay.fromQr')}
                  </Chip>
                )}
                <Field id="receiverId" label={t('pay.receiver')} error={errors.receiverId}>
                  <input
                    id="receiverId"
                    className="field"
                    value={form.receiverId}
                    onChange={set('receiverId')}
                    placeholder={t('pay.receiverPlaceholder')}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={!!errors.receiverId}
                    aria-describedby={errors.receiverId ? 'receiverId-err' : undefined}
                  />
                  <ReceiverRiskTag
                    receiverId={form.receiverId}
                    transactions={state.transactions}
                    onInfo={onInfo}
                  />
                </Field>
                <Field id="receiverName" label={t('pay.name')} error={errors.receiverName}>
                  <input
                    id="receiverName"
                    className="field"
                    value={form.receiverName}
                    onChange={set('receiverName')}
                    placeholder={t('pay.namePlaceholder')}
                    aria-invalid={!!errors.receiverName}
                    aria-describedby={errors.receiverName ? 'receiverName-err' : undefined}
                  />
                </Field>
                <Field id="amount" label={t('pay.amount')} error={errors.amount}>
                  <div className="relative">
                    <span
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-muted"
                      aria-hidden
                    >
                      ₹
                    </span>
                    <input
                      id="amount"
                      className="field pl-9 font-display text-xl font-semibold"
                      value={form.amount}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^\d.]/g, '');
                        setForm((f) => ({ ...f, amount: v }));
                        setErrors((x) => ({ ...x, amount: undefined }));
                      }}
                      inputMode="decimal"
                      placeholder="0"
                      aria-invalid={!!errors.amount}
                      aria-describedby={errors.amount ? 'amount-err' : 'amount-hint'}
                    />
                  </div>
                  <p id="amount-hint" className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                    {t('pay.balance', { amount: inr(state.balance) })} <SimBadge />
                  </p>
                </Field>
                <Field id="merchant" label={t('pay.merchant')}>
                  <input
                    id="merchant"
                    className="field"
                    value={form.merchant}
                    onChange={set('merchant')}
                    placeholder={t('pay.merchantPlaceholder')}
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                </Field>
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {t(`pay.errors.${error}`, { defaultValue: error })}
                  </p>
                )}
                <NeonButton type="submit" loading={busy} data-testid="check-payment">
                  {busy ? t('pay.checking') : t('pay.check')}
                </NeonButton>
              </form>
            </NeonCard>
          </StaggerItem>

          <StaggerItem>
            <div>
              <p className="lbl mb-2 px-1">{t('pay.demoJourneys')}</p>
              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {Object.entries(DEMO_JOURNEYS).map(([k, j]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => reset(j.form)}
                    className="min-h-[44px] shrink-0 rounded-2xl border border-line bg-panel2/70 px-3.5 text-sm font-medium text-fg hover:border-brand/50"
                  >
                    {j.label}
                  </button>
                ))}
              </div>
            </div>
          </StaggerItem>
        </Stagger>
      )}

      <FramePortal>
        <AnimatePresence>
          {current === 'pause' && (
            <PauseAndThink
              onYes={() => block('user_on_call', true)}
              onNo={next}
              onCancel={() => setSteps([])}
              guardian={state.guardian.enabled ? state.guardian : null}
            />
          )}
        </AnimatePresence>
      </FramePortal>

      <GuardianWait
        requestId={current === 'guardian' ? (guardianReq?.id ?? null) : null}
        guardianName={state.guardian.name}
        onApproved={() => {
          verifiedBy.current = 'guardian';
          toast({ tone: 'safe', title: t('guardian.approved', { name: state.guardian.name }) });
          next();
        }}
        onDenied={() => block('guardian_denied')}
        onCancel={() => {
          setSteps([]);
          setGuardianReq(null);
        }}
      />

      <VerifyModal
        open={current === 'verify'}
        onVerified={(how) => {
          verifiedBy.current = how;
          next();
        }}
        onCancel={() => setSteps([])}
      />
    </>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
