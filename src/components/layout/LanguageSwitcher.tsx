import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { LANGS } from '../../lib/i18n';

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  return (
    <div
      role="radiogroup"
      aria-label={t('lang.label')}
      className="flex rounded-full border border-line bg-panel/70 p-0.5"
    >
      {LANGS.map((l) => {
        const active = i18n.resolvedLanguage === l.code;
        return (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={l.label}
            lang={l.code}
            onClick={() => void i18n.changeLanguage(l.code)}
            className={clsx(
              'min-h-[32px] min-w-[36px] rounded-full px-2 text-[11.5px] font-semibold transition-colors',
              active
                ? 'bg-brand/15 text-brand shadow-[0_0_10px_rgb(0_229_255/0.3)]'
                : 'text-muted hover:text-fg',
            )}
          >
            {l.short}
          </button>
        );
      })}
    </div>
  );
}
