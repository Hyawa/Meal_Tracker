import { addMinutes } from 'date-fns';
import type { Settings } from '@/domain/settings';
import { dayKey, toLocalIso } from '@/lib/date';

export interface ReminderSlot {
  at: Date;
  atIso: string;
}

export interface ReminderPlanInput {
  /** Dia local no formato YYYY-MM-DD. */
  day: string;
  /** Horário da última refeição registrada no dia. */
  lastMealAt: Date | null;
  /** Quantidade de refeições já registradas no dia. */
  mealsToday: number;
  settings: Settings;
  now: Date;
}

const SAFETY_LIMIT = 100;

/**
 * Calcula os alarmes pendentes do dia.
 *
 * Regras:
 * - Sem refeição registrada, nada é agendado.
 * - O teto diário (`maxMealsPerDay`) conta refeições + alarmes.
 * - Cada alarme fica `intervalMinutes` após o anterior, a partir da última refeição.
 * - Nenhum alarme cruza a meia-noite nem é criado no passado.
 */
export function planReminders(input: ReminderPlanInput): ReminderSlot[] {
  const { day, lastMealAt, mealsToday, settings, now } = input;

  if (!lastMealAt || mealsToday <= 0) return [];
  if (!settings.notificationsEnabled) return [];
  if (dayKey(lastMealAt) !== day) return [];

  let remaining = Math.max(0, settings.maxMealsPerDay - mealsToday);
  const slots: ReminderSlot[] = [];
  let cursor = lastMealAt;

  for (let index = 0; index < SAFETY_LIMIT && remaining > 0; index += 1) {
    cursor = addMinutes(cursor, settings.intervalMinutes);
    if (dayKey(cursor) !== day) break;
    remaining -= 1;
    if (cursor.getTime() > now.getTime()) {
      slots.push({ at: cursor, atIso: toLocalIso(cursor) });
    }
  }

  return slots;
}

/** Próximo alarme pendente a partir de `now`. */
export function nextPendingSlot(slots: ReminderSlot[], now: Date): ReminderSlot | null {
  return slots.find((slot) => slot.at.getTime() > now.getTime()) ?? null;
}

/**
 * Indica se o dia já foi encerrado (virada às 00:01) em relação a uma data de referência.
 */
export function crossedMidnight(lastKnownDay: string, now: Date): boolean {
  return dayKey(now) !== lastKnownDay;
}

/**
 * Identificadores numéricos estáveis por dia, usados nas notificações nativas.
 * Cada dia recebe uma faixa de 100 ids; o índice é limitado a 99.
 */
export function notificationIdFor(day: string, index: number): number {
  const epochDay = Math.floor(Date.parse(`${day}T00:00:00`) / 86_400_000);
  return epochDay * 100 + (index % 100);
}
