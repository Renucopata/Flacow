import type { ComponentProps, ReactNode } from 'react';
import { useId } from 'react';

const looks = {
  primary: 'bg-primary text-on-primary active:brightness-95',
  ink: 'bg-ink text-surface active:opacity-85',
  quiet: 'bg-muted text-ink active:brightness-95',
  danger: 'bg-danger-soft text-danger active:brightness-95',
  plain: 'text-ink underline decoration-line decoration-2 underline-offset-4',
} as const;

const sizes = { large: 'min-h-14 px-6 text-lg', medium: 'min-h-12 px-4', small: 'min-h-11 px-4 text-[0.9375rem]' } as const;

export function buttonClass(look: keyof typeof looks = 'primary', size: keyof typeof sizes = 'large') {
  return `inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[filter,opacity] disabled:opacity-45 ${looks[look]} ${sizes[size]}`;
}

type ButtonProps = ComponentProps<'button'> & { look?: keyof typeof looks; size?: keyof typeof sizes };

export const Button = ({ look, size, className = '', ...rest }: ButtonProps) => (
  <button type="button" className={`${buttonClass(look, size)} ${className}`} {...rest} />
);

/** An icon on its own always needs a name for screen readers. */
export const IconButton = ({ label, className = '', ...rest }: ComponentProps<'button'> & { label: string }) => (
  <button type="button" aria-label={label} className={`grid size-11 shrink-0 place-items-center rounded-full ${className}`} {...rest} />
);

export const inputClass =
  'block w-full min-h-12 rounded-sm border border-line bg-surface px-4 text-base text-ink placeholder:text-ink-soft';

export function TextField({ label, hint, className = '', ...rest }: ComponentProps<'input'> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} {...rest} />
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-soft">{hint}</p>}
    </div>
  );
}

type ChoiceProps<T extends string> = {
  label: string;
  hideLabel?: boolean;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
};

/** Pick one of a few, all visible at once. */
export function Choice<T extends string>({ label, hideLabel, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLabel ? 'sr-only' : 'mb-1.5 font-semibold'}>{label}</legend>
      <div className="flex rounded-full bg-muted p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 min-w-0 flex-auto items-center justify-center rounded-full px-1 text-center text-[0.9375rem] font-semibold text-ink-soft has-checked:bg-ink has-checked:text-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-carbs"
          >
            <input
              type="radio" name={name} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const ErrorText = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-sm bg-danger-soft px-4 py-3 text-danger">{children}</p>
);
