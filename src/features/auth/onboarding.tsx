import { useState, type SubmitEvent } from 'react';
import type { Profile } from '../../../shared/schemas.ts';
import { saveProfile } from '../../lib/data.ts';
import { buttonClass, Choice, ErrorText, TextField } from '../../ui/controls.tsx';
import { Hero, Logo } from '../../ui/screen.tsx';

export function Onboarding() {
  // Only the US still lifts in pounds and runs in miles. Everyone can switch right here.
  const american = navigator.language === 'en-US';
  const [name, setName] = useState('');
  const [weightUnit, setWeightUnit] = useState<Profile['weightUnit']>(american ? 'lb' : 'kg');
  const [distanceUnit, setDistanceUnit] = useState<Profile['distanceUnit']>(american ? 'mi' : 'km');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await saveProfile({
        name: name.trim(), weightUnit, distanceUnit, kcalTarget: null, proteinTarget: null, carbsTarget: null, fatTarget: null,
      });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <Hero className="rounded-b-lg pb-8">
        <Logo />
        <h1 className="display mt-6 text-4xl">Two things and you're in</h1>
      </Hero>
      <form onSubmit={submit} className="grid gap-6 px-5 py-7">
        <TextField
          label="What should we call you?" required maxLength={40} autoComplete="given-name"
          value={name} onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-4">
          <Choice label="Weight in" value={weightUnit} onChange={setWeightUnit} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
          <Choice label="Distance in" value={distanceUnit} onChange={setDistanceUnit} options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }]} />
        </div>
        {error && <ErrorText>{error}</ErrorText>}
        <button type="submit" disabled={busy || !name.trim()} className={buttonClass('primary')}>Start</button>
      </form>
    </>
  );
}
