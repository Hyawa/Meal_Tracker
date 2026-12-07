import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import type { Meal } from '@/domain/meal';
import {
  classifyDay,
  computeCurrentStreak,
  computeMaxStreak,
  computePeriodMetrics,
  aggregateByMonth,
  type DayStatus,
} from '@/domain/metrics';
import { countMealsByDay } from '@/domain/meal';

const settings: Settings = { ...DEFAULT_SETTINGS };

function makeMeal(day: string, index: number, type: Meal['mealType'] = 'lunch'): Meal {
  return {
    id: `${day}-${index}`,
    consumedAt: `${day}T${String(7 + index * 2).padStart(2, '0')}:00:00`,
    mealType: type,
    note: null,
    createdAt: `${day}T07:00:00`,
  };
}

/** Cria refeições suficientes para representar `count` refeições em um dia. */
function mealsForCounts(counts: Record<string, number>): Meal[] {
  return Object.entries(counts).flatMap(([day, count]) =>
    Array.from({ length: count }, (_, index) => makeMeal(day, index)),
  );
}

describe('classifyDay', () => {
  it('classifica de acordo com os limites padrão (3 / 5)', () => {
    const cases: Array<[number, DayStatus]> = [
      [0, 'empty'],
      [2, 'insufficient'],
      [3, 'minimum'],
      [4, 'minimum'],
      [5, 'ideal'],
      [6, 'above'],
    ];
    for (const [count, expected] of cases) {
      expect(classifyDay(count, settings)).toBe(expected);
    }
  });

  it('respeita limites personalizados', () => {
    const custom = { minMealsPerDay: 2, recommendedMealsPerDay: 4 };
    expect(classifyDay(2, custom)).toBe('minimum');
    expect(classifyDay(4, custom)).toBe('ideal');
    expect(classifyDay(5, custom)).toBe('above');
  });
});

describe('computePeriodMetrics', () => {
  const days = Array.from({ length: 7 }, (_, index) => `2026-12-0${index + 1}`);
  const counts = {
    '2026-12-01': 1,
    '2026-12-02': 4,
    '2026-12-03': 5,
    '2026-12-04': 2,
    '2026-12-05': 5,
    '2026-12-06': 0,
    '2026-12-07': 3,
  };
  const meals = mealsForCounts(counts);

  it('calcula métricas do período', () => {
    const metrics = computePeriodMetrics({
      days,
      meals,
      settings,
      today: '2026-12-07',
    });

    expect(metrics.totalMeals).toBe(20);
    expect(metrics.daysWithRecords).toBe(6);
    expect(metrics.idealDays).toBe(2);
    expect(metrics.adequateDays).toBe(4);
    expect(metrics.belowMinDays).toBe(3);
    expect(metrics.idealPct).toBe(29);
    expect(metrics.belowMinPct).toBe(43);
    expect(metrics.averagePerDay).toBe(2.9);
    expect(metrics.averagePerTrackedDay).toBe(3.3);
    expect(metrics.currentStreak).toBe(1);
    expect(metrics.healthAlert).toBe(false);
    expect(metrics.previousAveragePerDay).toBe(0);
    expect(metrics.trendPct).toBeNull();
  });

  it('calcula a comparação com o período anterior', () => {
    const previous = {
      '2026-11-24': 5,
      '2026-11-25': 5,
      '2026-11-26': 5,
      '2026-11-27': 5,
      '2026-11-28': 5,
      '2026-11-29': 5,
      '2026-11-30': 5,
    };
    const allMeals = [...meals, ...mealsForCounts(previous)];
    const metrics = computePeriodMetrics({
      days,
      meals: allMeals,
      settings,
      today: '2026-12-07',
    });

    expect(metrics.previousAveragePerDay).toBe(5);
    expect(metrics.trendPct).toBe(-42);
  });

  it('dispara alerta após 3 dias completos abaixo do mínimo', () => {
    const alertDays = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
    const alertMeals = mealsForCounts({
      '2026-12-01': 1,
      '2026-12-02': 0,
      '2026-12-03': 2,
      '2026-12-04': 3,
    });
    const metrics = computePeriodMetrics({
      days: alertDays,
      meals: alertMeals,
      settings,
      today: '2026-12-04',
    });

    expect(metrics.consecutiveBelowMin).toBe(3);
    expect(metrics.healthAlert).toBe(true);
  });

  it('não conta o dia de hoje no alerta (dia em andamento)', () => {
    const todayOnly = ['2026-12-05', '2026-12-06', '2026-12-07'];
    const todayMeals = mealsForCounts({ '2026-12-05': 1, '2026-12-06': 1 });
    const metrics = computePeriodMetrics({
      days: todayOnly,
      meals: todayMeals,
      settings,
      today: '2026-12-07',
    });

    expect(metrics.consecutiveBelowMin).toBe(2);
    expect(metrics.healthAlert).toBe(false);
  });

  it('trata período sem registros', () => {
    const metrics = computePeriodMetrics({
      days,
      meals: [],
      settings,
      today: '2026-12-07',
    });

    expect(metrics.totalMeals).toBe(0);
    expect(metrics.averagePerDay).toBe(0);
    expect(metrics.currentStreak).toBe(0);
    expect(metrics.healthAlert).toBe(false);
  });
});

describe('sequências', () => {
  const counts = countMealsByDay(
    mealsForCounts({
      '2026-12-01': 4,
      '2026-12-02': 5,
      '2026-12-03': 2,
      '2026-12-04': 3,
      '2026-12-05': 5,
    }),
  );

  it('calcula a sequência atual a partir de hoje', () => {
    expect(computeCurrentStreak(counts, '2026-12-05', settings, '2026-12-01')).toBe(2);
  });

  it('mantém a sequência de ontem quando hoje ainda não teve registro', () => {
    expect(computeCurrentStreak(counts, '2026-12-06', settings, '2026-12-01')).toBe(2);
  });

  it('calcula a maior sequência histórica', () => {
    expect(computeMaxStreak(counts, '2026-12-01', '2026-12-05', settings)).toBe(2);
  });
});

describe('aggregateByMonth', () => {
  it('agrupa dias por mês', () => {
    const stats = [
      { day: '2026-11-29', count: 5, status: 'ideal' as DayStatus },
      { day: '2026-11-30', count: 1, status: 'insufficient' as DayStatus },
      { day: '2026-12-01', count: 3, status: 'minimum' as DayStatus },
      { day: '2026-12-02', count: 5, status: 'ideal' as DayStatus },
    ];
    const buckets = aggregateByMonth(stats);

    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toMatchObject({ month: '2026-11', totalMeals: 6, idealDays: 1 });
    expect(buckets[1]).toMatchObject({ month: '2026-12', totalMeals: 8, idealDays: 1 });
    expect(buckets[1].averagePerDay).toBe(4);
  });
});
