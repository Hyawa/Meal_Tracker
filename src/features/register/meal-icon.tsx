import { Apple, Coffee, MoonStar, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { MealType } from '@/domain/meal';
import { cn } from '@/lib/utils';

export const MEAL_ICONS: Record<MealType, LucideIcon> = {
  breakfast: Coffee,
  lunch: UtensilsCrossed,
  dinner: MoonStar,
  snack: Apple,
};

export const MEAL_TONES: Record<MealType, { icon: string; dot: string }> = {
  breakfast: { icon: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  lunch: { icon: 'bg-primary-soft text-primary', dot: 'bg-primary' },
  dinner: { icon: 'bg-info-soft text-info', dot: 'bg-info' },
  snack: { icon: 'bg-danger-soft text-danger', dot: 'bg-danger' },
};

export function MealIcon({
  type,
  className,
  size = 'default',
}: {
  type: MealType;
  className?: string;
  size?: 'default' | 'sm';
}) {
  const Icon = MEAL_ICONS[type];
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full',
        size === 'default' ? 'size-10' : 'size-8',
        MEAL_TONES[type].icon,
        className,
      )}
      aria-hidden="true"
    >
      <Icon className={size === 'default' ? 'size-5' : 'size-4'} strokeWidth={2} />
    </span>
  );
}
