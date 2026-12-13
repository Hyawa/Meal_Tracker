import { NavLink } from 'react-router-dom';
import { ChartColumn, SlidersHorizontal, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
}

const TABS: Tab[] = [
  { to: '/', label: 'Registrar', icon: UtensilsCrossed },
  { to: '/historico', label: 'Histórico', icon: ChartColumn },
  { to: '/ajustes', label: 'Ajustes', icon: SlidersHorizontal },
];

export function BottomTabs() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 pb-safe backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-lg grid-cols-3 px-2 pt-1.5 md:max-w-2xl">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'grid h-7 w-12 place-items-center rounded-full transition-colors',
                    isActive && 'bg-primary-soft',
                  )}
                >
                  <Icon className="size-5" strokeWidth={isActive ? 2.3 : 2} aria-hidden="true" />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
