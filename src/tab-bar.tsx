import { Dumbbell, Salad, UserRound } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { Elapsed } from './features/train/elapsed.tsx';
import { useActive } from './lib/local.ts';

/** The main areas of the app. A new one needs a line here and a <Route> in app.tsx. */
export const tabs = [
  { to: '/', label: 'Entrenar', icon: Dumbbell },
  { to: '/food', label: 'Comida', icon: Salad },
  { to: '/you', label: 'Perfil', icon: UserRound },
];

export function TabBar() {
  const active = useActive();
  const { pathname } = useLocation();
  return (
    <>
      {/* Keeps the last content clear of the fixed bar */}
      <div aria-hidden className={active && pathname !== '/' ? 'h-40' : 'h-26'} />
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[30rem]">
        {active && pathname !== '/' && (
          <NavLink to="/workout" className="on-hero mx-3 mb-2 flex min-h-13 items-center justify-between gap-4 rounded-full bg-hero px-5 font-semibold text-on-hero">
            <span className="truncate">{active.name}</span>
            <span className="shrink-0 text-primary tabular-nums"><Elapsed since={active.startedAt} /></span>
          </NavLink>
        )}
        <nav aria-label="Principal" className="flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end className="group flex min-h-17 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-semibold text-ink-soft aria-[current=page]:text-ink">
              <span className="grid h-8 w-14 place-items-center rounded-full group-aria-[current=page]:bg-ink group-aria-[current=page]:text-surface"><Icon size={22} /></span>
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </>
  );
}
