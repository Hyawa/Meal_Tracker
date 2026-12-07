import type { Meal } from '@/domain/meal';
import type { Settings } from '@/domain/settings';
import type { MealRepository, ReminderState, ReminderStateRepository, Repositories } from '@/data/types';
import {
  readMeals,
  readReminderStates,
  webSettingsRepository,
  writeMeals,
  writeReminderStates,
  writeSettings,
} from '@/data/web/storage';

const webMealsRepository: MealRepository = {
  async list() {
    return readMeals().sort((a, b) => a.consumedAt.localeCompare(b.consumedAt));
  },
  async add(meal: Meal) {
    const meals = readMeals();
    meals.push(meal);
    writeMeals(meals);
    return meal;
  },
  async update(meal: Meal) {
    const meals = readMeals().map((current) => (current.id === meal.id ? meal : current));
    writeMeals(meals);
    return meal;
  },
  async remove(id: string) {
    writeMeals(readMeals().filter((meal) => meal.id !== id));
  },
  async clear() {
    writeMeals([]);
  },
};

const webSettingsRepositoryWithCache = {
  async get(): Promise<Settings> {
    return webSettingsRepository.get();
  },
  async save(settings: Settings): Promise<Settings> {
    const saved = await webSettingsRepository.save(settings);
    writeSettings(saved);
    return saved;
  },
};

const webReminderStateRepository: ReminderStateRepository = {
  async get(day: string) {
    return readReminderStates().find((state) => state.day === day) ?? null;
  },
  async list() {
    return readReminderStates();
  },
  async save(state: ReminderState) {
    const states = readReminderStates().filter((current) => current.day !== state.day);
    states.push(state);
    writeReminderStates(states);
  },
  async clearBefore(day: string) {
    writeReminderStates(readReminderStates().filter((state) => state.day >= day));
  },
  async clear() {
    writeReminderStates([]);
  },
};

export function createWebRepositories(): Repositories {
  return {
    backend: 'web',
    meals: webMealsRepository,
    settings: webSettingsRepositoryWithCache,
    reminders: webReminderStateRepository,
  };
}
