import { m } from 'framer-motion';
import { Brain, Cpu, ExternalLink, ScanSearch, Volume2, X } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { EmptyState } from '../../components/ui/States';
import type { Tone } from '../../components/ui/tone';
import { apiScanMessage, getEngineStatus } from '../../lib/api';
import {
  blendScore,
  confidenceFor,
  mergeSpans,
  findSpans,
  scanLocal,
  verdictFor,
  type ScanResult,
  type Verdict,
} from '../../lib/scamRules';
import { speak, speechSupported } from '../../lib/speech';
import { useStore } from '../../lib/store';

const SAMPLES = [
  {
    label: 'Fake KYC SMS',
    text: 'Dear customer, your SBI KYC expires today. Update immediately at sbi-kyc-update.top or your account will be blocked in 2 hrs.',
  },
  {
    label: 'Lottery WhatsApp',
    text: 'Congratulations! You have won a KBC lucky draw of Rs 25 lakh. Claim now: bit.ly/kbc-claim-25 and share the OTP to verify.',
  },
  {
    label: '“Digital arrest” call',
    text: 'This is Mumbai Police cyber cell. A parcel in your name was seized by customs, case filed. Install AnyDesk now or face arrest.',
  },
  {
    label: 'Normal message',
    text: 'Hey, are we still meeting at the canteen at 1? I’ll pay for lunch today.',
  },
];

const verdictTone: Record<Verdict, Tone> = { SAFE: 'safe', SUSPICIOUS: 'caution', SCAM: 'danger' };
const verdictText: Record<Verdict, string> = {
  SAFE: 'neon-safe',
  SUSPICIOUS: 'neon-caution',
  SCAM: 'neon-danger',
};

function Highlighted({ text }: { text: string }) {
  const parts = useMemo(() => {
    const spans = mergeSpans(findSpans(text));
    const out: { s: string; sev?: 'high' | 'medium' }[] = [];
    let i = 0;
    for (const sp of spans) {
      if (sp.start > i) out.push({ s: text.slice(i, sp.start) });
      out.push({ s: text.slice(sp.start, sp.end), sev: sp.severity });
      i = sp.end;
    }
    if (i < text.length) out.push({ s: text.slice(i) });
    return out;
  }, [text]);
  return (
    <p className="whitespace-pre-wrap break-words text-[14px] leading-7" data-testid="highlighted">
      {parts.map((p, i) =>
        p.sev ? (
          <mark key={i} className={`flag-${p.sev}`}>
            {p.s}
          </mark>
        ) : (
          <Fragment key={i}>{p.s}</Fragment>
        ),
      )}
    </p>
  );
}

export default function ScannerPage() {
  const { t, i18n } = useTranslation();
  const { addSafety } = useStore();
  const [text, setText] = useState('');
  const [scanned, setScanned] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState(false);

  const scan = async () => {
    const msg = text.trim();
    if (!msg) return;
    setBusy(true);
    const local = scanLocal(msg);
    let res: ScanResult = local;
    if (getEngineStatus() !== 'offline') {
      try {
        const r = await apiScanMessage(msg);
        const score = blendScore(local.score, r.model_probability);
        const verdict = verdictFor(score);
        res = {
          ...local,
          score,
          verdict,
          confidence: confidenceFor(verdict, score),
          modelProbability: r.model_probability,
          engine: 'api',
        };
      } catch {
        /* on-device rules already computed */
      }
    }
    setScanned(msg);
    setResult(res);
    setBusy(false);
    addSafety('scan', 1);
  };

  const read = () => {
    if (!result) return;
    const flags = result.flags.map((f) => t(`rule.${f.id}`, { defaultValue: f.label })).join(', ');
    speak(
      `${t(`verdict.${result.verdict}`)}. ${flags}. ${t(`advice.${result.verdict}`)}`,
      i18n.resolvedLanguage ?? 'en',
    );
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-[22px] font-bold">
          {t('scanner.title')} <span className="neon-brand">{t('scanner.titleAccent')}</span>
        </h1>
        <p className="text-sm text-muted">{t('scanner.subtitle')}</p>
      </div>

      <NeonCard tone="brand">
        <label htmlFor="scam-text" className="sr-only">
          {t('scanner.label')}
        </label>
        {result && scanned === text.trim() ? (
          <button
            type="button"
            className="block w-full text-left"
            onClick={() => setResult(null)}
            aria-label="Edit message"
          >
            <Highlighted text={scanned} />
          </button>
        ) : (
          <textarea
            id="scam-text"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('scanner.placeholder')}
            className="w-full resize-none bg-transparent text-[14px] leading-7 text-fg outline-none placeholder:text-muted/70"
          />
        )}
        <div className="mt-2 flex gap-2">
          <NeonButton
            onClick={() => void scan()}
            loading={busy}
            disabled={!text.trim()}
            icon={<ScanSearch className="h-4 w-4" aria-hidden />}
            data-testid="scan-message"
          >
            {busy ? t('scanner.scanning') : t('scanner.scan')}
          </NeonButton>
          {text && (
            <NeonButton
              variant="ghost"
              block={false}
              aria-label={t('scanner.clear')}
              onClick={() => {
                setText('');
                setResult(null);
              }}
            >
              <X className="h-4 w-4" aria-hidden />
            </NeonButton>
          )}
        </div>
      </NeonCard>

      <div>
        <p className="lbl mb-2 px-1">{t('scanner.samples')}</p>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {SAMPLES.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setText(s.text);
                setResult(null);
              }}
              className="min-h-[44px] shrink-0 rounded-2xl border border-line bg-panel2/70 px-3.5 text-sm hover:border-brand/50"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {result ? (
        <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <NeonCard
            tone={verdictTone[result.verdict]}
            data-testid="scan-verdict"
            data-verdict={result.verdict}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="lbl">{t('scanner.verdict')}</p>
                <p
                  className={`font-display text-[28px] font-bold leading-tight ${verdictText[result.verdict]}`}
                >
                  {t(`verdict.${result.verdict}`)}
                </p>
              </div>
              <div className="text-right">
                <p className="lbl">{t('scanner.confidence')}</p>
                <p
                  className={`font-display text-[28px] font-bold leading-tight ${verdictText[result.verdict]}`}
                >
                  {result.confidence}%
                </p>
              </div>
            </div>
            {result.flags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {result.flags.map((f) => (
                  <Chip key={f.id} tone={f.severity === 'high' ? 'danger' : 'caution'}>
                    {t(`rule.${f.id}`, { defaultValue: f.label })}
                  </Chip>
                ))}
              </div>
            )}
            <p className="mt-3 text-[13.5px] leading-relaxed text-[#c9cff5]">
              {t(`advice.${result.verdict}`)}
            </p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
              {result.engine === 'api' ? (
                <Brain className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Cpu className="h-3.5 w-3.5" aria-hidden />
              )}
              {result.engine === 'api'
                ? `${t('scanner.engineModel')} · model p=${(result.modelProbability ?? 0).toFixed(2)}`
                : t('scanner.engineLocal')}
            </p>
          </NeonCard>
          <div className="mt-3 space-y-2.5">
            {speechSupported() && (
              <NeonButton onClick={read} icon={<Volume2 className="h-4 w-4" aria-hidden />}>
                {t('scanner.readAloud')}
              </NeonButton>
            )}
            {result.verdict !== 'SAFE' && (
              <a
                href="https://sancharsaathi.gov.in/sfc/"
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-line text-[15px] font-semibold text-muted hover:text-fg"
              >
                {t('scanner.report')} <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            )}
          </div>
        </m.div>
      ) : (
        <EmptyState title={t('scanner.title') + ' ' + t('scanner.titleAccent')} body={t('scanner.empty')} />
      )}
    </div>
  );
}
