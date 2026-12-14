import { useState } from 'react';
import type { Profile } from '../../../shared/schemas.ts';
import { deleteAccount, saveProfile, signOut, useProfile } from '../../lib/data.ts';
import { useActive, useLocal } from '../../lib/local.ts';
import { formatNumber } from '../../lib/units.ts';
import { Button, Choice, TextField } from '../../ui/controls.tsx';
import { Hero } from '../../ui/screen.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { toast, toastError } from '../../ui/toast.tsx';
import { TargetsSheet } from '../food/targets-sheet.tsx';

export function You({ email }: { email: string }) {
  const profile = useProfile();
  const active = useActive();
  const waiting = useLocal((s) => s.outbox.filter((p) => p.userId === s.userId).length);
  const [sheet, setSheet] = useState<'name' | 'targets' | 'out' | 'delete' | null>(null);
  const [name, setName] = useState(profile.name);
  const [busy, setBusy] = useState(false);
  const close = () => setSheet(null);

  const save = (change: Partial<Profile>) => saveProfile({ ...profile, ...change }).catch(toastError);

  async function leave(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      toastError(error);
      setBusy(false);
    }
  }

  const unfinished = active !== null || waiting > 0;

  return (
    <>
      <Hero className="rounded-b-lg pb-7">
        <h1 className="display text-4xl wrap-break-word">{profile.name}</h1>
        <p className="mt-1 break-all text-on-hero-soft">{email}</p>
      </Hero>
      <main className="grid gap-6 px-5 pt-7">
        <div className="grid grid-cols-2 gap-4">
          <Choice label="Peso en" value={profile.weightUnit} onChange={(weightUnit) => void save({ weightUnit })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
          <Choice label="Distancia en" value={profile.distanceUnit} onChange={(distanceUnit) => void save({ distanceUnit })} options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }]} />
        </div>
        <div className="divide-y divide-line rounded-md bg-surface px-5">
          <Row label="Nombre" value={profile.name} onClick={() => setSheet('name')} />
          <Row label="Objetivo diario" value={profile.kcalTarget === null ? 'Sin definir' : `${formatNumber(profile.kcalTarget)} kcal`} onClick={() => setSheet('targets')} />
        </div>
        <div className="grid gap-2">
          <Button look="quiet" onClick={() => (unfinished ? setSheet('out') : void leave(signOut))} disabled={busy}>Cerrar sesión</Button>
          <Button look="plain" size="small" onClick={() => setSheet('delete')}>Eliminar mi cuenta</Button>
        </div>
      </main>

      {sheet === 'targets' && <TargetsSheet onClose={close} />}
      {sheet === 'name' && (
        <Sheet title="Tu nombre" onClose={close}>
          <form onSubmit={(e) => { e.preventDefault(); void save({ name: name.trim() }); close(); }} className="grid gap-5">
            <TextField label="Nombre" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" disabled={!name.trim()}>Guardar nombre</Button>
          </form>
        </Sheet>
      )}
      {sheet === 'out' && (
        <Sheet title="Te queda algo pendiente" onClose={close}>
          <p className="mb-5">
            {active ? `"${active.name}" sigue en marcha. ` : ''}{waiting > 0 ? 'Parte de tu entrenamiento aún no se subió. ' : ''}
            Se queda en este teléfono y vuelve cuando entres aquí otra vez.
          </p>
          <Button look="ink" className="w-full" disabled={busy} onClick={() => void leave(signOut)}>Cerrar sesión igual</Button>
        </Sheet>
      )}
      {sheet === 'delete' && (
        <Sheet title="¿Eliminar tu cuenta?" onClose={close}>
          <p className="mb-5">Se borran para siempre tus entrenamientos, rutinas y comidas. No se puede deshacer.</p>
          <Button look="danger" className="w-full" disabled={busy} onClick={() => void leave(async () => { await deleteAccount(); toast('Cuenta eliminada'); })}>Eliminar todo</Button>
        </Sheet>
      )}
    </>
  );
}

const Row = ({ label, value, onClick }: { label: string; value: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex min-h-15 w-full items-center justify-between gap-4 text-left">
    <span className="font-semibold">{label}</span><span className="truncate text-ink-soft">{value}</span>
  </button>
);
