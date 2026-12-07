import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import {
  notificationIdFor,
  planReminders,
  nextPendingSlot,
  type ReminderPlanInput,
} from '@/domain/schedule';

const day = '2026-12-06';
const settings: Settings = { ...DEFAULT_SETTINGS };

function at(hour: number, minute = 0, dayOffset = 0): Date {
  return new Date(2026, 11, 6 + dayOffset, hour, minute, 0, 0);
}

function plan(overrides: Partial<ReminderPlanInput>) {
  return planReminders({
    day,
    lastMealAt: at(7),
    mealsToday: 1,
    settings,
    now: at(7),
    ...overrides,
  }).map((slot) => slot.atIso.slice(11, 16));
}

describe('planReminders', () => {
  it('agenda 4 alarmes após a primeira refeição (07:00, teto 5)', () => {
    expect(plan({})).toEqual(['10:00', '13:00', '16:00', '19:00']);
  });

  it('reagenda a partir do último registro (10:15, 2 refeições)', () => {
    expect(
      plan({ lastMealAt: at(10, 15), mealsToday: 2, now: at(10, 15) }),
    ).toEqual(['13:15', '16:15', '19:15']);
  });

  it('não agenda alarmes no passado, mas respeita o orçamento do dia', () => {
    expect(plan({ now: at(12) })).toEqual(['13:00', '16:00', '19:00']);
  });

  it('para antes da meia-noite', () => {
    expect(plan({ lastMealAt: at(18), mealsToday: 3, now: at(18) })).toEqual(['21:00']);
    expect(plan({ lastMealAt: at(22, 30), mealsToday: 3, now: at(22, 30) })).toEqual([]);
    expect(plan({ lastMealAt: at(23), mealsToday: 3, now: at(23) })).toEqual([]);
  });

  it('não agenda quando as notificações estão desligadas', () => {
    expect(plan({ settings: { ...settings, notificationsEnabled: false } })).toEqual([]);
  });

  it('não agenda além do teto diário', () => {
    expect(plan({ mealsToday: 5 })).toEqual([]);
    expect(plan({ mealsToday: 4, lastMealAt: at(16), now: at(16) })).toEqual(['19:00']);
  });

  it('não agenda sem refeição registrada', () => {
    expect(plan({ lastMealAt: null, mealsToday: 0 })).toEqual([]);
  });

  it('ignora refeição de outro dia', () => {
    expect(plan({ lastMealAt: at(7, 0, -1) })).toEqual([]);
  });

  it('funciona com intervalo personalizado', () => {
    expect(
      plan({ settings: { ...settings, intervalMinutes: 120 }, now: at(7) }),
    ).toEqual(['09:00', '11:00', '13:00', '15:00']);
  });

  it('respeita teto menor que o padrão', () => {
    expect(
      plan({ settings: { ...settings, maxMealsPerDay: 3 }, now: at(7) }),
    ).toEqual(['10:00', '13:00']);
  });
});

describe('nextPendingSlot', () => {
  it('retorna o próximo alarme pendente', () => {
    const slots = planReminders({
      day,
      lastMealAt: at(7),
      mealsToday: 1,
      settings,
      now: at(7),
    });
    expect(nextPendingSlot(slots, at(11))?.atIso.slice(11, 16)).toBe('13:00');
    expect(nextPendingSlot(slots, at(20))).toBeNull();
  });
});

describe('notificationIdFor', () => {
  it('gera ids estáveis e distintos por dia e índice', () => {
    const first = notificationIdFor(day, 0);
    expect(notificationIdFor(day, 0)).toBe(first);
    expect(notificationIdFor(day, 1)).toBe(first + 1);
    expect(notificationIdFor('2026-12-07', 0)).toBe(first + 100);
    expect(Number.isInteger(first)).toBe(true);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(2_147_483_647);
  });
});
