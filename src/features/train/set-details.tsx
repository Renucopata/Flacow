import { Trash2 } from 'lucide-react';
import { setTypes } from '../../../shared/schemas.ts';
import type { ActiveSet } from '../../lib/training.ts';
import { Button, TextField } from '../../ui/controls.tsx';
import { Sheet } from '../../ui/sheet.tsx';
import { typeNames } from './set-row.tsx';

const efforts = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const effortMeaning = (effort: number) =>
  effort === 10 ? 'Nothing left' : effort >= 9 ? 'Maybe one more rep' : effort >= 8 ? 'About two more reps' : effort >= 7 ? 'About three more reps' : 'Four or more left';

const chip = 'min-h-11 rounded-full bg-muted font-semibold aria-pressed:bg-ink aria-pressed:text-surface';

/** The optional extras, out of the way until someone wants them. */
export function SetDetails({ set, number, onChange, onRemove, onClose }: {
  set: ActiveSet; number: number; onChange: (change: Partial<ActiveSet>) => void; onRemove?: () => void; onClose: () => void;
}) {
  return (
    <Sheet title={`Set ${number}`} onClose={onClose}>
      <div className="grid gap-6">
        <fieldset>
          <legend className="mb-2 font-semibold">Type of set</legend>
          <div className="grid grid-cols-2 gap-2">
            {setTypes.map((t) => (
              <button key={t} type="button" aria-pressed={t === set.type} onClick={() => onChange({ type: t })} className={chip}>{typeNames[t]}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 flex w-full justify-between font-semibold">
            Effort (RPE)
            <span className="font-normal text-ink-soft">{set.effort === null ? 'Optional' : effortMeaning(set.effort)}</span>
          </legend>
          <div className="grid grid-cols-5 gap-2">
            {efforts.map((n) => (
              <button key={n} type="button" aria-pressed={n === set.effort} onClick={() => onChange({ effort: n === set.effort ? null : n })} className={chip}>{n}</button>
            ))}
          </div>
        </fieldset>
        <TextField label="Note" maxLength={500} value={set.note} onChange={(e) => onChange({ note: e.target.value })} />
        <div className="flex gap-2">
          {onRemove && <Button look="danger" size="medium" className="flex-1" onClick={onRemove}><Trash2 size={18} />Delete set</Button>}
          <Button look="ink" size="medium" className="flex-1" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Sheet>
  );
}
