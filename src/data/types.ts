import type { Meal } from '@/domain/meal';
import type { Settings } from '@/domain/settings';

export interface ReminderState {
  /** YYYY-MM-DD (dia local) */
  day: string;
  /** Refeições registradas + alarmes pendentes */
  slotsUsed: number;
  lastMealAt: string | null;
  /** Ids numéricos enviados ao plugin de notificações */
  scheduledIds: number[];
  updatedAt: string;
}

export interface MealRepository {
  list(): Promise<Meal[]>;
  add(meal: Meal): Promise<Meal>;
  update(meal: Meal): Promise<Meal>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  save(settings: Settings): Promise<Settings>;
}

export interface ReminderStateRepository {
  get(day: string): Promise<ReminderState | null>;
  list(): Promise<ReminderState[]>;
  save(state: ReminderState): Promise<void>;
  clearBefore(day: string): Promise<void>;
  clear(): Promise<void>;
}

export interface Repositories {
  backend: 'sqlite' | 'web';
  meals: MealRepository;
  settings: SettingsRepository;
  reminders: ReminderStateRepository;
}
