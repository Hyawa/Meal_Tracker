import { z } from 'zod';
import { MEAL_TYPES, type Meal } from '@/domain/meal';
import { DEFAULT_SETTINGS, normalizeSettings, type Settings } from '@/domain/settings';
import type { ReminderState } from '@/data/types';
import type { SettingsRepository } from '@/data/types';

export const STORAGE_KEYS = {
  meals: 'meal-tracker:meals:v1',
  settings: 'meal-tracker:settings:v1',
  reminders: 'meal-tracker:reminders:v1',
} as const;

const mealRecordSchema = z.object({
  id: z.string().min(1),
  consumedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/),
  mealType: z.enum(MEAL_TYPES),
  note: z.string().nullable().optional(),
  createdAt: z.string().min(1),
});

const reminderStateSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotsUsed: z.number().int().min(0),
  lastMealAt: z.string().nullable(),
  scheduledIds: z.array(z.number().int()).default([]),
  updatedAt: z.string(),
});

const settingsRecordSchema = z.object({
  intervalMinutes: z.number(),
  maxMealsPerDay: z.number(),
  minMealsPerDay: z.number(),
  recommendedMealsPerDay: z.number(),
  notificationsEnabled: z.boolean(),
  updatedAt: z.string().optional(),
});

function readJson(key: string): unknown {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento indisponível (modo privado): o app segue em memória.
  }
}

export function readMeals(): Meal[] {
  const parsed = z.array(mealRecordSchema).safeParse(readJson(STORAGE_KEYS.meals) ?? []);
  if (!parsed.success) return [];
  return parsed.data.map((meal) => ({
    ...meal,
    note: meal.note ?? null,
  }));
}

export function writeMeals(meals: Meal[]): void {
  writeJson(STORAGE_KEYS.meals, meals);
}

export function readSettings(): Settings {
  const parsed = settingsRecordSchema.safeParse(readJson(STORAGE_KEYS.settings));
  if (!parsed.success) return { ...DEFAULT_SETTINGS };
  return normalizeSettings(parsed.data);
}

export function writeSettings(settings: Settings): void {
  writeJson(STORAGE_KEYS.settings, settings);
}

export function readReminderStates(): ReminderState[] {
  const parsed = z.array(reminderStateSchema).safeParse(readJson(STORAGE_KEYS.reminders) ?? []);
  if (!parsed.success) return [];
  return parsed.data;
}

export function writeReminderStates(states: ReminderState[]): void {
  writeJson(STORAGE_KEYS.reminders, states);
}

export function clearStorage(): void {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEYS.meals);
    globalThis.localStorage?.removeItem(STORAGE_KEYS.settings);
    globalThis.localStorage?.removeItem(STORAGE_KEYS.reminders);
  } catch {
    // noop
  }
}

export const webSettingsRepository: SettingsRepository = {
  async get() {
    return readSettings();
  },
  async save(settings: Settings) {
    const next: Settings = { ...settings, updatedAt: new Date().toISOString() };
    writeSettings(next);
    return next;
  },
};
