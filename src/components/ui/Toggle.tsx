import clsx from 'clsx';

export function Toggle({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id: string;
}) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-3 py-2">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {description && <p className="text-xs text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative h-8 w-14 shrink-0 rounded-full border transition-colors',
          checked
            ? 'border-brand/70 bg-brand/25 shadow-[0_0_12px_rgb(0_229_255/0.35)]'
            : 'border-line bg-panel2',
        )}
      >
        <span
          className={clsx(
            'absolute left-0 top-[3px] h-6 w-6 rounded-full transition-transform duration-200',
            checked ? 'translate-x-7 bg-brand' : 'translate-x-1 bg-muted',
          )}
        />
        <span className="sr-only">{checked ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}
