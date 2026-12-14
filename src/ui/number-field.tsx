import { useState, type ComponentProps, type Ref } from 'react';
import { formatDuration, parseDecimal, parseDuration, typed, typeDuration } from '../lib/units.ts';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'max' | 'ref'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Anything above is brought down to this, so a slipped finger can never save an impossible number */
  max: number;
  format?: 'decimal' | 'whole' | 'duration';
  ref?: Ref<HTMLInputElement>;
};

const show = (value: number | null, format: Props['format']) =>
  value === null ? '' : format === 'duration' ? formatDuration(value) : typed(value);

/** Opens the number pad, selects what is there so typing replaces it, and takes "62.5" or "62,5". */
export function NumberField({ value, onChange, max, format = 'decimal', onFocus, onBlur, ...rest }: Props) {
  // While typing, the field shows exactly what was typed ("62." is not a number yet)
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="text"
      inputMode={format === 'decimal' ? 'decimal' : 'numeric'}
      autoComplete="off"
      enterKeyHint="done"
      value={draft ?? show(value, format)}
      onFocus={(e) => {
        e.currentTarget.select();
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setDraft(null);
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      onChange={(e) => {
        const text = e.target.value;
        const next = format === 'duration' ? typeDuration(text) : format === 'whole' ? text.replace(/\D/g, '') : text.replace(/[^\d.,]/g, '');
        const parsed = format === 'duration' ? parseDuration(next) : parseDecimal(next);
        const tooBig = parsed !== null && parsed > max;
        setDraft(tooBig ? show(max, format) : next);
        onChange(tooBig ? max : parsed);
      }}
      {...rest}
    />
  );
}
