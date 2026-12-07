import { z } from 'zod';

export interface Settings {
  intervalMinutes: number;
  maxMealsPerDay: number;
  minMealsPerDay: number;
  recommendedMealsPerDay: number;
  notificationsEnabled: boolean;
  updatedAt?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  intervalMinutes: 180,
  maxMealsPerDay: 5,
  minMealsPerDay: 3,
  recommendedMealsPerDay: 5,
  notificationsEnabled: true,
};

export const SETTINGS_LIMITS = {
  intervalMinutes: { min: 15, max: 720, step: 15 },
  maxMealsPerDay: { min: 1, max: 12, step: 1 },
  minMealsPerDay: { min: 1, max: 12, step: 1 },
  recommendedMealsPerDay: { min: 1, max: 12, step: 1 },
} as const;

export const settingsSchema = z
  .object({
    intervalMinutes: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.intervalMinutes.min, 'O intervalo mínimo é de 15 minutos.')
      .max(SETTINGS_LIMITS.intervalMinutes.max, 'O intervalo máximo é de 12 horas.'),
    maxMealsPerDay: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.maxMealsPerDay.min)
      .max(SETTINGS_LIMITS.maxMealsPerDay.max),
    minMealsPerDay: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.minMealsPerDay.min)
      .max(SETTINGS_LIMITS.minMealsPerDay.max),
    recommendedMealsPerDay: z
      .number()
      .int()
      .min(SETTINGS_LIMITS.recommendedMealsPerDay.min)
      .max(SETTINGS_LIMITS.recommendedMealsPerDay.max),
    notificationsEnabled: z.boolean(),
  })
  .refine((value) => value.minMealsPerDay <= value.recommendedMealsPerDay, {
    message: 'O mínimo não pode ser maior que o recomendado.',
    path: ['minMealsPerDay'],
  });

export function normalizeSettings(input: Partial<Settings> | null | undefined): Settings {
  const candidate = { ...DEFAULT_SETTINGS, ...(input ?? {}) };
  const parsed = settingsSchema.safeParse({
    intervalMinutes: candidate.intervalMinutes,
    maxMealsPerDay: candidate.maxMealsPerDay,
    minMealsPerDay: candidate.minMealsPerDay,
    recommendedMealsPerDay: candidate.recommendedMealsPerDay,
    notificationsEnabled: candidate.notificationsEnabled,
  });
  if (!parsed.success) {
    return { ...DEFAULT_SETTINGS };
  }
  return { ...parsed.data, updatedAt: candidate.updatedAt };
}

export function validateSettings(input: Settings): {
  ok: boolean;
  errors: Partial<Record<keyof Settings, string>>;
} {
  const parsed = settingsSchema.safeParse(input);
  if (parsed.success) return { ok: true, errors: {} };
  const errors: Partial<Record<keyof Settings, string>> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof Settings;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}
