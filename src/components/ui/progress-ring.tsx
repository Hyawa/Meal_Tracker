import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface ProgressRingProps {
  value: number;
  max: number;
  children?: ReactNode;
  size?: number;
  strokeWidth?: number;
  toneClassName?: string;
  trackClassName?: string;
  className?: string;
  label?: string;
}

export function ProgressRing({
  value,
  max,
  children,
  size = 148,
  strokeWidth = 11,
  toneClassName = 'text-primary',
  trackClassName = 'text-muted',
  className,
  label,
}: ProgressRingProps) {
  const safeMax = Math.max(max, 1);
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);

  return (
    <div
      className={cn('relative inline-grid place-items-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${value} de ${max}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackClassName}
          stroke="currentColor"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          stroke="currentColor"
          className={cn(
            'transition-[stroke-dashoffset] duration-700 ease-out',
            ratio === 0 && 'opacity-0',
            toneClassName,
          )}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
