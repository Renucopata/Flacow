import { useEffect, useState, type SubmitEvent } from 'react';
import { brand } from '../../../brand/brand.ts';
import { api } from '../../lib/api.ts';
import { sendCode, signIn } from '../../lib/data.ts';
import { Button, buttonClass, ErrorText, inputClass } from '../../ui/controls.tsx';
import { Logo } from '../../ui/screen.tsx';
import { LoadBar } from '../../ui/barbell.tsx';

export function SignIn() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentAgain, setSentAgain] = useState(false);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const requestCode = () => run(async () => {
    await sendCode(email.trim().toLowerCase());
    setStep('code');
  });

  const enter = (value: string) => run(async () => {
    try {
      await signIn(email.trim().toLowerCase(), value);
    } catch (e) {
      setCode('');
      throw e;
    }
  });

  // Answers only when the server runs with --dev and has no mail server. Online it is always refused.
  useEffect(() => {
    if (step !== 'code') return;
    void api<{ code: string | null }>('GET', `/dev/code?email=${encodeURIComponent(email.trim())}`)
      .then((r) => setDevCode(r.code), () => {});
  }, [step, email, sentAgain]);

  const submit = (e: SubmitEvent) => {
    e.preventDefault();
    void (step === 'email' ? requestCode() : enter(code));
  };

  return (
    <div className="on-hero flex min-h-dvh flex-col bg-hero text-on-hero">
      <div className="flex flex-1 flex-col justify-center px-6 pt-[calc(2rem+env(safe-area-inset-top))] pb-8">
        <Logo size={64} />
        <h1 className="display mt-6 text-[2.75rem] text-balance">{step === 'email' ? brand.tagline : 'Check your email'}</h1>
        {step === 'email' && (
          <div className="mt-7">
            <LoadBar
              label="" plates={[
                { key: 'a', share: 0.3, className: 'bg-protein' },
                { key: 'b', share: 0.26, className: 'bg-carbs' },
                { key: 'c', share: 0.16, className: 'bg-fat' },
              ]}
            />
          </div>
        )}
        {step === 'code' && <p className="mt-4 text-lg text-on-hero-soft">We sent a 6-digit code to <span className="block font-semibold wrap-anywhere text-on-hero">{email.trim()}</span></p>}
      </div>

      <form onSubmit={submit} className="rounded-t-lg bg-background px-6 pt-7 pb-[calc(2rem+env(safe-area-inset-bottom))] text-ink">
        {step === 'email' ? (
          <>
            <label htmlFor="email" className="mb-1.5 block font-semibold">Your email</label>
            <input
              id="email" type="email" required autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false}
              value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputClass} min-h-14 text-lg`}
            />
            <p className="mt-2 text-ink-soft">No password. We email you a code to sign in or to create your account.</p>
          </>
        ) : (
          <>
            <label htmlFor="code" className="mb-1.5 block font-semibold">6-digit code</label>
            <input
              id="code" required autoFocus autoComplete="one-time-code" inputMode="numeric" pattern="\d{6}" maxLength={6}
              value={code} disabled={busy}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '');
                setCode(value);
                if (value.length === 6) void enter(value);
              }}
              className={`${inputClass} display min-h-16 text-center text-3xl! tracking-[0.3em]!`}
            />
            {devCode && <p className="mt-2 text-ink-soft">Test mode, no email was sent. Your code is <strong className="text-ink">{devCode}</strong></p>}
          </>
        )}

        {error && <div className="mt-4"><ErrorText>{error}</ErrorText></div>}

        <button type="submit" disabled={busy} className={`${buttonClass('primary')} mt-5 w-full`}>
          {step === 'email' ? 'Send me a code' : 'Sign in'}
        </button>

        {step === 'code' && (
          <div className="mt-3 flex justify-between">
            <Button look="plain" size="small" className="px-0!" onClick={() => { setStep('email'); setCode(''); setError(null); setDevCode(null); }}>
              Change email
            </Button>
            <Button look="plain" size="small" className="px-0!" disabled={busy} onClick={() => void requestCode().then(() => setSentAgain((s) => !s))}>
              Send a new code
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
