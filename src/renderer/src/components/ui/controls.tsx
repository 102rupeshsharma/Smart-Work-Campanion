import { useEffect, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

/* ------------------------------------------------------------------ Button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost';
/** `field` matches the height of a text box, for buttons that sit beside one. */
type ButtonSize = 'sm' | 'field' | 'md';

const BUTTON_BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap ' +
  'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent-solid text-white enabled:hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-surface text-ink enabled:hover:bg-raised',
  ghost: 'text-ink-2 enabled:hover:bg-raised enabled:hover:text-ink'
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  field: 'h-9 px-3.5 text-[13px]',
  md: 'h-10 px-4 text-sm'
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant = 'secondary', size = 'md', className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...rest}
    />
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'title'> {
  /** Names the action for screen readers and the hover tooltip. */
  label: string;
  children: ReactNode;
}

export function IconButton({ label, className = '', children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={
        'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors duration-150 ' +
        `enabled:hover:bg-raised enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-30 ${className}`
      }
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ Toggle */

interface ToggleProps {
  checked: boolean;
  onChange(checked: boolean): void;
  /** Accessible name; the visible label sits next to the switch. */
  label: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ' +
        `disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-accent-solid' : 'bg-switch-off'}`
      }
    >
      <span
        className={
          'inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-150 ' +
          (checked ? 'translate-x-[22px]' : 'translate-x-0.5')
        }
      />
    </button>
  );
}

/* --------------------------------------------------------------- TextInput */

/** Shared look for text boxes. Callers add the width. */
export const INPUT_CLASS =
  'h-9 min-w-0 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink ' +
  'placeholder:text-ink-2/70 focus-visible:border-accent focus-visible:outline-offset-0';

/* ------------------------------------------------------------- NumberField */

interface NumberFieldProps {
  value: number;
  min: number;
  max: number;
  label: string;
  /** Unit shown after the box, e.g. "min". */
  unit: string;
  onCommit(value: number): void;
}

/**
 * A number box that only saves a finished value: on blur or Enter. Out-of-range
 * input is clamped and anything unreadable snaps back, so a bad value is never sent.
 */
export function NumberField({ value, min, max, label, unit, onCommit }: NumberFieldProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  const commit = (): void => {
    const parsed = Number(draft.trim());
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') event.currentTarget.blur();
    if (event.key === 'Escape') {
      setDraft(String(value));
      event.currentTarget.blur();
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-2">
      <input
        type="text"
        inputMode="numeric"
        aria-label={`${label} (${unit}, ${min} to ${max})`}
        value={draft}
        onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, '').slice(0, 5))}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={`${INPUT_CLASS} w-[72px] text-right tabular-nums`}
      />
      <span className="w-7 text-[13px] text-ink-2">{unit}</span>
    </div>
  );
}

/* ------------------------------------------------------------------- Card */

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</section>;
}
