import { m } from 'framer-motion';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../../components/layout/LanguageSwitcher';
import { Logo } from '../../components/layout/Logo';
import { SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { useStore } from '../../lib/store';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { login } = useStore();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async (n: string) => {
    if (n.trim().length < 2) {
      setError(t('login.error'));
      return;
    }
    setBusy(true);
    await login(n.trim());
    setBusy(false);
  };

  return (
    <div className="thin-scroll flex flex-1 flex-col overflow-y-auto px-5 pb-8 pt-10 md:pt-12">
      <div className="flex justify-end">
        <LanguageSwitcher />
      </div>
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mt-8"
      >
        <Logo size="lg" />
        <h1 className="mt-6 text-[28px] font-bold leading-tight">{t('login.title')}</h1>
        <p className="mt-2 text-[15px] text-muted">{t('login.subtitle')}</p>
      </m.div>

      <NeonCard tone="brand" className="mt-7">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void go(name);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="demo-name" className="mb-1.5 block text-sm font-medium">
              {t('login.name')}
            </label>
            <input
              id="demo-name"
              className="field"
              value={name}
              autoComplete="nickname"
              placeholder={t('login.namePlaceholder')}
              aria-invalid={!!error}
              aria-describedby={error ? 'login-error' : undefined}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
            />
            {error && (
              <p id="login-error" role="alert" className="mt-1.5 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
          <NeonButton type="submit" loading={busy}>
            {t('login.enter')}
          </NeonButton>
          <NeonButton variant="ghost" onClick={() => void go('Riya')} disabled={busy}>
            {t('login.quick')}
          </NeonButton>
        </form>
      </NeonCard>
      <div className="mt-5 flex items-start gap-2 text-xs text-muted">
        <SimBadge />
        <span>{t('app.disclaimer')}</span>
      </div>
    </div>
  );
}
