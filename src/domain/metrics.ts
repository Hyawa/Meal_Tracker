import { addDays, format } from 'date-fns';
import { countMealsByDay, type Meal } from '@/domain/meal';
import type { Settings } from '@/domain/settings';
import { dayKey, dayKeyToDate, formatMonthLabel, previousDayKeys } from '@/lib/date';

export type DayStatus = 'empty' | 'insufficient' | 'minimum' | 'ideal' | 'above';

export const DAY_STATUS_META: Record<DayStatus, { label: string; hint: string }> = {
  empty: { label: 'Sem registro', hint: 'Nenhuma refeição registrada' },
  insufficient: { label: 'Insuficiente', hint: 'Abaixo do mínimo do dia' },
  minimum: { label: 'No mínimo', hint: 'Atingiu o mínimo, mas pode melhorar' },
  ideal: { label: 'Ideal', hint: 'Dentro do recomendado' },
  above: { label: 'Acima', hint: 'Acima do recomendado' },
};

export interface DayStat {
  day: string;
  count: number;
  status: DayStatus;
}

export interface PeriodMetrics {
  days: DayStat[];
  totalMeals: number;
  daysWithRecords: number;
  idealDays: number;
  adequateDays: number;
  belowMinDays: number;
  idealPct: number;
  belowMinPct: number;
  adequatePct: number;
  averagePerDay: number;
  averagePerTrackedDay: number;
  currentStreak: number;
  maxStreak: number;
  consecutiveBelowMin: number;
  healthAlert: boolean;
  previousAveragePerDay: number;
  trendPct: number | null;
}

type ClassifiableSettings = Pick<Settings, 'minMealsPerDay' | 'recommendedMealsPerDay'>;

export function classifyDay(count: number, settings: ClassifiableSettings): DayStatus {
  if (count <= 0) return 'empty';
  if (count < settings.minMealsPerDay) return 'insufficient';
  if (count < settings.recommendedMealsPerDay) return 'minimum';
  if (count === settings.recommendedMealsPerDay) return 'ideal';
  return 'above';
}

function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function average(total: number, days: number): number {
  if (days <= 0) return 0;
  return Math.round((total / days) * 10) / 10;
}

function shiftDay(key: string, amount: number): string {
  return format(addDays(dayKeyToDate(key), amount), 'yyyy-MM-dd');
}

/** Maior sequência de dias com pelo menos o mínimo, até hoje. */
export function computeCurrentStreak(
  counts: Map<string, number>,
  today: string,
  settings: ClassifiableSettings,
  firstTrackedDay: string | null,
): number {
  if (!firstTrackedDay) return 0;
  let cursor = today;
  if ((counts.get(cursor) ?? 0) < settings.minMealsPerDay) {
    cursor = shiftDay(cursor, -1);
  }
  let streak = 0;
  while (cursor >= firstTrackedDay && streak < 3660) {
    if ((counts.get(cursor) ?? 0) >= settings.minMealsPerDay) {
      streak += 1;
      cursor = shiftDay(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

/** Maior sequência histórica de dias com pelo menos o mínimo. */
export function computeMaxStreak(
  counts: Map<string, number>,
  firstTrackedDay: string | null,
  today: string,
  settings: ClassifiableSettings,
): number {
  if (!firstTrackedDay) return 0;
  let best = 0;
  let current = 0;
  let cursor = firstTrackedDay;
  let guard = 0;
  while (cursor <= today && guard < 3660) {
    if ((counts.get(cursor) ?? 0) >= settings.minMealsPerDay) {
      current += 1;
      best = Math.max(best, current);
    } else {
      current = 0;
    }
    cursor = shiftDay(cursor, 1);
    guard += 1;
  }
  return best;
}

/**
 * Dias concluídos consecutivos abaixo do mínimo, terminando ontem.
 * O dia de hoje não entra porque ainda está em andamento.
 */
export function computeConsecutiveBelowMin(
  counts: Map<string, number>,
  today: string,
  firstTrackedDay: string | null,
  settings: ClassifiableSettings,
): number {
  if (!firstTrackedDay) return 0;
  let cursor = shiftDay(today, -1);
  let streak = 0;
  while (cursor >= firstTrackedDay && streak < 366) {
    if ((counts.get(cursor) ?? 0) >= settings.minMealsPerDay) break;
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

export interface PeriodMetricsInput {
  days: string[];
  meals: Meal[];
  settings: Settings;
  today: string;
}

export function computePeriodMetrics({
  days,
  meals,
  settings,
  today,
}: PeriodMetricsInput): PeriodMetrics {
  const counts = countMealsByDay(meals);
  const stats: DayStat[] = days.map((day) => {
    const count = counts.get(day) ?? 0;
    return { day, count, status: classifyDay(count, settings) };
  });

  const totalMeals = stats.reduce((sum, stat) => sum + stat.count, 0);
  const daysWithRecords = stats.filter((stat) => stat.count > 0).length;
  const idealDays = stats.filter((stat) => stat.status === 'ideal').length;
  const belowMinDays = stats.filter(
    (stat) => stat.status === 'empty' || stat.status === 'insufficient',
  ).length;
  const adequateDays = stats.filter(
    (stat) => stat.count >= settings.minMealsPerDay,
  ).length;

  const trackedDays = [...counts.keys()].sort();
  const firstTrackedDay = trackedDays.length > 0 ? trackedDays[0] : null;

  const currentStreak = computeCurrentStreak(counts, today, settings, firstTrackedDay);
  const maxStreak = computeMaxStreak(counts, firstTrackedDay, today, settings);
  const consecutiveBelowMin = computeConsecutiveBelowMin(
    counts,
    today,
    firstTrackedDay,
    settings,
  );

  const previousDays = days.length > 0 ? previousDayKeys(days[0], days.length) : [];
  const previousTotalMeals = previousDays.reduce(
    (sum, day) => sum + (counts.get(day) ?? 0),
    0,
  );
  const previousAveragePerDay = average(previousTotalMeals, previousDays.length);
  const averagePerDay = average(totalMeals, stats.length);

  return {
    days: stats,
    totalMeals,
    daysWithRecords,
    idealDays,
    adequateDays,
    belowMinDays,
    idealPct: percent(idealDays, stats.length),
    belowMinPct: percent(belowMinDays, stats.length),
    adequatePct: percent(adequateDays, stats.length),
    averagePerDay,
    averagePerTrackedDay: average(totalMeals, daysWithRecords),
    currentStreak,
    maxStreak,
    consecutiveBelowMin,
    healthAlert: consecutiveBelowMin >= 3,
    previousAveragePerDay,
    trendPct:
      previousAveragePerDay > 0
        ? Math.round(((averagePerDay - previousAveragePerDay) / previousAveragePerDay) * 100)
        : null,
  };
}

export interface MonthBucket {
  month: string;
  label: string;
  totalMeals: number;
  days: number;
  averagePerDay: number;
  idealDays: number;
  belowMinDays: number;
}

/** Agrupa os dias do período por mês (usado no gráfico anual). */
export function aggregateByMonth(days: DayStat[]): MonthBucket[] {
  const buckets = new Map<string, DayStat[]>();
  for (const day of days) {
    const month = day.day.slice(0, 7);
    const list = buckets.get(month) ?? [];
    list.push(day);
    buckets.set(month, list);
  }

  return [...buckets.entries()].map(([month, stats]) => {
    const totalMeals = stats.reduce((sum, stat) => sum + stat.count, 0);
    return {
      month,
      label: formatMonthLabel(dayKeyToDate(`${month}-01`)).replace('.', ''),
      totalMeals,
      days: stats.length,
      averagePerDay: average(totalMeals, stats.length),
      idealDays: stats.filter((stat) => stat.status === 'ideal').length,
      belowMinDays: stats.filter(
        (stat) => stat.status === 'empty' || stat.status === 'insufficient',
      ).length,
    };
  });
}

export function dayStatForKey(stats: DayStat[], key: string): DayStat | null {
  return stats.find((stat) => stat.day === key) ?? null;
}

export function todayKey(now: Date = new Date()): string {
  return dayKey(now);
}

/** Texto do alerta de saúde exibido no dashboard. */
export function healthAlertMessage(consecutiveDays: number): string {
  if (consecutiveDays < 3) return '';
  return `Seus registros mostram ${consecutiveDays} dias seguidos abaixo do mínimo. Considere procurar orientação médica.`;
}
