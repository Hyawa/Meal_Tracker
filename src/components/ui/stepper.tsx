import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepperProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  ariaLabel: string;
  className?: string;
}

export function Stepper({
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  ariaLabel,
  className,
}: StepperProps) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <button
        type="button"
        aria-label={`Diminuir ${ariaLabel}`}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - step))}
        className="grid size-9 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40"
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="min-w-16 text-center text-[15px] font-semibold tabular-nums"
      >
        {format ? format(value) : value}
      </span>
      <button
        type="button"
        aria-label={`Aumentar ${ariaLabel}`}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + step))}
        className="grid size-9 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
