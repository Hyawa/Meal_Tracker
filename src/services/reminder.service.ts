import { dayKey, formatTime, parseLocalIso, toLocalIso } from '@/lib/date';
import { latestMealOfDay, mealsOnDay, type Meal } from '@/domain/meal';
import { notificationIdFor, planReminders } from '@/domain/schedule';
import type { Settings } from '@/domain/settings';
import type { ReminderState } from '@/data/types';
import { getRepositories } from '@/data/repositories';
import {
  cancelAllNotifications,
  cancelNotifications,
  scheduleNotifications,
  type ReminderNotification,
} from '@/services/notification.service';

export interface SyncRemindersInput {
  meals: Meal[];
  settings: Settings;
  now: Date;
}

export interface SyncRemindersResult {
  state: ReminderState;
  /** Próximos alarmes realmente agendados no sistema, em ordem. */
  slots: Date[];
  /** Quantidade de alarmes agendados. */
  scheduledCount: number;
  /** Motivo legível quando o sistema recusou os agendamentos. */
  error: string | null;
}

function buildNotification(
  id: number,
  at: Date,
  index: number,
  total: number,
): ReminderNotification {
  const title = 'Hora de se alimentar';
  const body =
    total > 1
      ? `Lembrete ${index + 1} de ${total} · registre sua refeição para manter a rotina.`
      : 'Registre sua refeição para manter a rotina de hoje.';
  return { id, at, title, body };
}

/**
 * Recalcula e reagenda todos os alarmes do dia a partir da última refeição.
 * Cancela quaisquer alarmes pendentes de estados anteriores antes de agendar.
 */
export async function syncReminders({
  meals,
  settings,
  now,
}: SyncRemindersInput): Promise<SyncRemindersResult> {
  const repositories = await getRepositories();
  const day = dayKey(now);
  const todayMeals = mealsOnDay(meals, day);
  const lastMeal = latestMealOfDay(meals, day);
  const lastMealAt = lastMeal ? parseLocalIso(lastMeal.consumedAt) : null;

  const existingStates = await repositories.reminders.list();
  const pendingIds = existingStates.flatMap((state) => state.scheduledIds);
  if (pendingIds.length > 0) {
    await cancelNotifications(pendingIds);
  }

  const slots = planReminders({
    day,
    lastMealAt,
    mealsToday: todayMeals.length,
    settings,
    now,
  });

  const notifications = slots.map((slot, index) =>
    buildNotification(notificationIdFor(day, index), slot.at, index, slots.length),
  );
  const { scheduledIds, error } = await scheduleNotifications(notifications);

  const state: ReminderState = {
    day,
    slotsUsed: todayMeals.length + scheduledIds.length,
    lastMealAt: lastMeal?.consumedAt ?? null,
    scheduledIds,
    updatedAt: toLocalIso(now),
  };

  await repositories.reminders.save(state);
  await repositories.reminders.clearBefore(day);
  const scheduledDates = notifications
    .filter((notification) => scheduledIds.includes(notification.id))
    .map((notification) => notification.at);

  return {
    state,
    slots: scheduledDates,
    scheduledCount: scheduledIds.length,
    error,
  };
}

/** Cancela tudo e limpa o estado (usado ao desligar notificações ou apagar dados). */
export async function clearReminders(): Promise<void> {
  const repositories = await getRepositories();
  const states = await repositories.reminders.list();
  await cancelNotifications(states.flatMap((state) => state.scheduledIds));
  await cancelAllNotifications();
  await repositories.reminders.clear();
}

export function describeNextSlot(slot: Date | null): string {
  if (!slot) return 'Nenhum lembrete pendente hoje';
  return `Próximo lembrete às ${formatTime(slot)}`;
}
