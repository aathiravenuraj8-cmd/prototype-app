import { ExternalLink, FileDown, PhoneCall, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../../lib/store';
import type { Transaction } from '../../lib/types';

/** One-tap 1930 call, the national portal, Chakshu, and an auto-filled complaint PDF. */
export function ReportActions({ tx, compact = false }: { tx?: Transaction | null; compact?: boolean }) {
  const { t } = useTranslation();
  const { addSafety } = useStore();
  const [busy, setBusy] = useState(false);

  const pdf = async () => {
    if (!tx) return;
    setBusy(true);
    try {
      const { downloadComplaintSummary } = await import('../../lib/pdf');
      await downloadComplaintSummary(tx);
      addSafety('report', 2);
    } finally {
      setBusy(false);
    }
  };

  const link =
    'flex min-h-[48px] items-center gap-3 rounded-2xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-none';

  return (
    <div className="space-y-2.5">
      <a
        href="tel:1930"
        onClick={() => addSafety('report', 2)}
        className={`${link} border-danger/60 bg-gradient-to-r from-[#d90b63] to-[#c92e4f] text-white shadow-[0_0_22px_rgb(255_46_136/0.5)]`}
      >
        <PhoneCall className="h-5 w-5 shrink-0" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold">{t('report.call')}</span>
          {!compact && <span className="text-xs opacity-90">{t('report.callBody')}</span>}
        </span>
      </a>
      {tx && (
        <button
          type="button"
          onClick={() => void pdf()}
          disabled={busy}
          data-testid="complaint-pdf"
          className={`${link} w-full border-line bg-panel2/70 text-fg hover:border-brand/50 disabled:opacity-60`}
        >
          <FileDown className="h-5 w-5 shrink-0 text-brand" aria-hidden />
          <span className="flex-1 font-semibold">{t('report.pdf')}</span>
        </button>
      )}
      <a
        href="https://cybercrime.gov.in"
        target="_blank"
        rel="noreferrer"
        className={`${link} border-line bg-panel2/70 text-fg hover:border-brand/50`}
      >
        <ShieldAlert className="h-5 w-5 shrink-0 text-caution" aria-hidden />
        <span className="flex-1 font-semibold">{t('report.portal')}</span>
        <ExternalLink className="h-4 w-4 text-muted" aria-hidden />
      </a>
      {!compact && (
        <a
          href="https://sancharsaathi.gov.in/sfc/"
          target="_blank"
          rel="noreferrer"
          className={`${link} border-line bg-panel2/70 text-fg hover:border-brand/50`}
        >
          <ShieldAlert className="h-5 w-5 shrink-0 text-insight" aria-hidden />
          <span className="flex-1 font-semibold">{t('report.chakshu')}</span>
          <ExternalLink className="h-4 w-4 text-muted" aria-hidden />
        </a>
      )}
    </div>
  );
}
