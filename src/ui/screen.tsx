import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { brand } from '../../brand/brand.ts';
import logo from '../../brand/logo.svg';
import { IconButton } from './controls.tsx';

export const Logo = ({ size = 36 }: { size?: number }) => (
  <span className="grid shrink-0 place-items-center bg-logo" style={{ width: size, height: size, borderRadius: size * 0.28 }}>
    <img src={logo} alt={brand.name} style={{ width: size * 0.64, height: size * 0.64 }} />
  </span>
);

/** The dark block at the top of every screen. */
export const Hero = ({ children, sticky, className = '' }: { children: ReactNode; sticky?: boolean; className?: string }) => (
  <header
    className={`on-hero bg-hero px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-5 text-on-hero ${sticky ? 'sticky top-0 z-10' : ''} ${className}`}
  >
    {children}
  </header>
);

/** A screen one level down: back button, title, and room for one action. */
export function SubScreen({ title, action, back = '/', header, children }: {
  title: string;
  action?: ReactNode;
  /** Where back leads when the screen was opened directly */
  back?: string;
  header?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const direct = useLocation().key === 'default';
  return (
    <>
      <Hero sticky>
        <div className="flex items-center gap-1">
          <IconButton label="Volver" className="-ml-3" onClick={() => (direct ? navigate(back, { replace: true }) : navigate(-1))}>
            <ChevronLeft size={28} />
          </IconButton>
          <h1 className="display min-w-0 flex-1 text-2xl wrap-break-word">{title}</h1>
          {action}
        </div>
        {header}
      </Hero>
      <main className="px-5 pt-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">{children}</main>
    </>
  );
}

export const SectionTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mt-8 mb-3 flex min-h-11 items-center justify-between gap-3 first:mt-0">
    <h2 className="display text-xl">{children}</h2>
    {action}
  </div>
);

export const Loading = () => (
  <p role="status" className="py-16 text-center text-ink-soft">Cargando</p>
);
