import { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import { useApp } from '@/app/AppProvider';
import { DAY_STATUS_META, type DayStat } from '@/domain/metrics';
import { MEAL_META } from '@/domain/meal';
import { formatDateFullLong, formatTime, dayKeyToDate } from '@/lib/date';
import { Badge } from '@/components/ui/badge';
import { Sheet } from '@/components/ui/sheet';
import { MealIcon } from '@/features/register/meal-icon';
import { STATUS_STYLES } from '@/features/shared/status';

export interface DayDetailSheetProps {
  stat: DayStat | null;
  onOpenChange: (open: boolean) => void;
}

export function DayDetailSheet({ stat, onOpenChange }: DayDetailSheetProps) {
  const { meals } = useApp();

  const dayMeals = useMemo(() => {
    if (!stat) return [];
    return meals
      .filter((meal) => meal.consumedAt.startsWith(stat.day))
      .sort((a, b) => a.consumedAt.localeCompare(b.consumedAt));
  }, [meals, stat]);

  return (
    <Sheet
      open={stat !== null}
      onOpenChange={onOpenChange}
      title={stat ? formatDateFullLong(dayKeyToDate(stat.day)) : ''}
      description={
        stat
          ? `${dayMeals.length} ${dayMeals.length === 1 ? 'refeição registrada' : 'refeições registradas'}`
          : undefined
      }
    >
      {stat ? (
        <div className="space-y-4 pb-1 pt-2">
          <div className="flex items-center gap-2">
            <Badge tone={STATUS_STYLES[stat.status].badge}>
              {DAY_STATUS_META[stat.status].label}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {DAY_STATUS_META[stat.status].hint}
            </span>
          </div>

          {dayMeals.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <CalendarDays className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-[13px] text-muted-foreground">Nenhum registro neste dia.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {dayMeals.map((meal) => (
                <li
                  key={meal.id}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/60 p-3"
                >
                  <span className="w-10 shrink-0 text-right text-[13px] font-semibold tabular-nums text-muted-foreground">
                    {formatTime(meal.consumedAt)}
                  </span>
                  <MealIcon type={meal.mealType} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium">{MEAL_META[meal.mealType].label}</p>
                    {meal.note ? (
                      <p className="truncate text-xs text-muted-foreground">{meal.note}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Para editar um registro, use a aba Registrar no mesmo dia.
          </p>
        </div>
      ) : null}
    </Sheet>
  );
}
