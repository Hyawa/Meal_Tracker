import { z } from 'zod';
import { dayKey, parseLocalIso, toLocalIso } from '@/lib/date';

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export type MealType = (typeof MEAL_TYPES)[number];

export interface Meal {
  id: string;
  /** ISO local: 2026-12-06T07:15:00 */
  consumedAt: string;
  mealType: MealType;
  note: string | null;
  createdAt: string;
}

export interface NewMealInput {
  consumedAt: Date;
  mealType: MealType;
  note?: string | null;
}

export const MEAL_META: Record<
  MealType,
  { label: string; shortLabel: string; emoji: string; description: string }
> = {
  breakfast: {
    label: 'Café da manhã',
    shortLabel: 'Café',
    emoji: '☕',
    description: 'Manhã',
  },
  lunch: {
    label: 'Almoço',
    shortLabel: 'Almoço',
    emoji: '🍽️',
    description: 'Meio-dia',
  },
  dinner: {
    label: 'Jantar',
    shortLabel: 'Jantar',
    emoji: '🌙',
    description: 'Noite',
  },
  snack: {
    label: 'Lanche',
    shortLabel: 'Lanche',
    emoji: '🍎',
    description: 'Intervalo',
  },
};

export const mealSchema = z.object({
  mealType: z.enum(MEAL_TYPES),
  consumedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/),
  note: z.string().trim().max(280, 'Use no máximo 280 caracteres.').optional().nullable(),
});

export type MealFormValues = z.infer<typeof mealSchema>;

/** Sugere o tipo de refeição conforme a hora local. */
export function suggestMealType(date: Date): MealType {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 15 && hour < 18) return 'snack';
  if (hour >= 18 && hour < 22) return 'dinner';
  return 'snack';
}

export function createMeal(input: NewMealInput, id: string, now: Date = new Date()): Meal {
  return {
    id,
    consumedAt: toLocalIso(input.consumedAt),
    mealType: input.mealType,
    note: input.note?.trim() ? input.note.trim() : null,
    createdAt: toLocalIso(now),
  };
}

export function sortMealsAsc(meals: Meal[]): Meal[] {
  return [...meals].sort((a, b) => a.consumedAt.localeCompare(b.consumedAt));
}

export function sortMealsDesc(meals: Meal[]): Meal[] {
  return [...meals].sort((a, b) => b.consumedAt.localeCompare(a.consumedAt));
}

export function mealsOnDay(meals: Meal[], key: string): Meal[] {
  return sortMealsAsc(meals.filter((meal) => dayKey(meal.consumedAt) === key));
}

export function latestMealOfDay(meals: Meal[], key: string): Meal | null {
  const dayMeals = mealsOnDay(meals, key);
  return dayMeals.length > 0 ? dayMeals[dayMeals.length - 1] : null;
}

export function firstMealOfDay(meals: Meal[], key: string): Meal | null {
  const dayMeals = mealsOnDay(meals, key);
  return dayMeals.length > 0 ? dayMeals[0] : null;
}

export function countMealsByDay(meals: Meal[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const meal of meals) {
    const key = dayKey(meal.consumedAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function mealsByDay(meals: Meal[]): Map<string, Meal[]> {
  const grouped = new Map<string, Meal[]>();
  for (const meal of sortMealsAsc(meals)) {
    const key = dayKey(meal.consumedAt);
    const list = grouped.get(key) ?? [];
    list.push(meal);
    grouped.set(key, list);
  }
  return grouped;
}

export function mealConsumedAt(meal: Meal): Date {
  return parseLocalIso(meal.consumedAt);
}

export function toDateInputValue(date: Date): string {
  return toLocalIso(date).slice(0, 16);
}
