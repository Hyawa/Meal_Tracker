import type { Meal } from '@/domain/meal';
import type { Settings } from '@/domain/settings';
import type {
  MealRepository,
  ReminderState,
  ReminderStateRepository,
  Repositories,
  SettingsRepository,
} from '@/data/types';
import { DEFAULT_SETTINGS, normalizeSettings } from '@/domain/settings';
import { toLocalIso } from '@/lib/date';

const DATABASE_NAME = 'meal_tracker';
const DATABASE_VERSION = 1;
const READ_ONLY = false;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meals (
  id          TEXT PRIMARY KEY NOT NULL,
  consumed_at TEXT NOT NULL,
  meal_type   TEXT NOT NULL,
  note        TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_meals_consumed_at ON meals(consumed_at);

CREATE TABLE IF NOT EXISTS settings (
  id                    INTEGER PRIMARY KEY CHECK (id = 1),
  interval_minutes      INTEGER NOT NULL DEFAULT 180,
  max_meals_per_day     INTEGER NOT NULL DEFAULT 5,
  min_meals_per_day     INTEGER NOT NULL DEFAULT 3,
  recommended_meals_day INTEGER NOT NULL DEFAULT 5,
  notifications_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at            TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminder_state (
  day           TEXT PRIMARY KEY NOT NULL,
  slots_used    INTEGER NOT NULL DEFAULT 0,
  last_meal_at  TEXT,
  scheduled_ids TEXT,
  updated_at    TEXT NOT NULL
);
`;

type SqlValue = string | number | null;

interface SqliteDatabase {
  open(): Promise<void>;
  execute(statements: string): Promise<unknown>;
  query(statement: string, values?: SqlValue[]): Promise<{ values?: unknown[] }>;
  run(statement: string, values?: SqlValue[]): Promise<{ changes?: { changes?: number } }>;
  isDBOpen(): Promise<{ result?: boolean }>;
}

interface SqliteConnectionApi {
  checkConnectionsConsistency(): Promise<{ result: boolean }>;
  isConnection(database: string, readonly: boolean): Promise<{ result: boolean }>;
  retrieveConnection(database: string, readonly: boolean): Promise<SqliteDatabase>;
  createConnection(
    database: string,
    encrypted: boolean,
    mode: string,
    version: number,
    readonly: boolean,
  ): Promise<SqliteDatabase>;
}

interface MealRow {
  id: string;
  consumedAt: string;
  mealType: Meal['mealType'];
  note: string | null;
  createdAt: string;
}

interface SettingsRow {
  intervalMinutes: number;
  maxMealsPerDay: number;
  minMealsPerDay: number;
  recommendedMealsPerDay: number;
  notificationsEnabled: number;
  updatedAt: string | null;
}

interface ReminderRow {
  day: string;
  slotsUsed: number;
  lastMealAt: string | null;
  scheduledIds: string | null;
  updatedAt: string;
}

let connectionPromise: Promise<SqliteDatabase> | null = null;

async function openDatabase(): Promise<SqliteDatabase> {
  const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
  const sqlite = new SQLiteConnection(CapacitorSQLite) as unknown as SqliteConnectionApi;

  try {
    await sqlite.checkConnectionsConsistency();
  } catch {
    // Em algumas plataformas o método só existe com conexões abertas.
  }

  const existing = await sqlite.isConnection(DATABASE_NAME, READ_ONLY);
  const database = existing.result
    ? await sqlite.retrieveConnection(DATABASE_NAME, READ_ONLY)
    : await sqlite.createConnection(DATABASE_NAME, false, 'no-encryption', DATABASE_VERSION, READ_ONLY);

  const openState = await database.isDBOpen().catch(() => ({ result: false }));
  if (!openState.result) {
    await database.open();
  }
  await database.execute(SCHEMA);
  return database;
}

function getDatabase(): Promise<SqliteDatabase> {
  if (!connectionPromise) {
    connectionPromise = openDatabase();
  }
  return connectionPromise;
}

function rowToMeal(row: MealRow): Meal {
  return {
    id: row.id,
    consumedAt: row.consumedAt,
    mealType: row.mealType,
    note: row.note ?? null,
    createdAt: row.createdAt,
  };
}

const sqliteMealsRepository: MealRepository = {
  async list() {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT id, consumed_at AS consumedAt, meal_type AS mealType, note, created_at AS createdAt
       FROM meals ORDER BY consumed_at ASC`,
    );
    return (result.values ?? []).map((row) => rowToMeal(row as MealRow));
  },
  async add(meal: Meal) {
    const db = await getDatabase();
    await db.run(
      `INSERT INTO meals (id, consumed_at, meal_type, note, created_at) VALUES (?, ?, ?, ?, ?)`,
      [meal.id, meal.consumedAt, meal.mealType, meal.note, meal.createdAt],
    );
    return meal;
  },
  async update(meal: Meal) {
    const db = await getDatabase();
    await db.run(`UPDATE meals SET consumed_at = ?, meal_type = ?, note = ? WHERE id = ?`, [
      meal.consumedAt,
      meal.mealType,
      meal.note,
      meal.id,
    ]);
    return meal;
  },
  async remove(id: string) {
    const db = await getDatabase();
    await db.run(`DELETE FROM meals WHERE id = ?`, [id]);
  },
  async clear() {
    const db = await getDatabase();
    await db.run(`DELETE FROM meals`);
  },
};

const sqliteSettingsRepository: SettingsRepository = {
  async get() {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT interval_minutes AS intervalMinutes, max_meals_per_day AS maxMealsPerDay,
              min_meals_per_day AS minMealsPerDay, recommended_meals_day AS recommendedMealsPerDay,
              notifications_enabled AS notificationsEnabled, updated_at AS updatedAt
       FROM settings WHERE id = 1`,
    );
    const row = (result.values ?? [])[0] as SettingsRow | undefined;
    if (!row) return { ...DEFAULT_SETTINGS };
    return normalizeSettings({
      intervalMinutes: row.intervalMinutes,
      maxMealsPerDay: row.maxMealsPerDay,
      minMealsPerDay: row.minMealsPerDay,
      recommendedMealsPerDay: row.recommendedMealsPerDay,
      notificationsEnabled: Boolean(row.notificationsEnabled),
      updatedAt: row.updatedAt ?? undefined,
    });
  },
  async save(settings: Settings) {
    const db = await getDatabase();
    const next: Settings = { ...settings, updatedAt: toLocalIso(new Date()) };
    await db.run(
      `INSERT OR REPLACE INTO settings
         (id, interval_minutes, max_meals_per_day, min_meals_per_day, recommended_meals_day,
          notifications_enabled, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?)`,
      [
        next.intervalMinutes,
        next.maxMealsPerDay,
        next.minMealsPerDay,
        next.recommendedMealsPerDay,
        next.notificationsEnabled ? 1 : 0,
        next.updatedAt ?? '',
      ],
    );
    return next;
  },
};

function rowToReminderState(row: ReminderRow): ReminderState {
  let scheduledIds: number[] = [];
  if (row.scheduledIds) {
    try {
      const parsed = JSON.parse(row.scheduledIds) as unknown;
      if (Array.isArray(parsed)) {
        scheduledIds = parsed.filter((value): value is number => typeof value === 'number');
      }
    } catch {
      scheduledIds = [];
    }
  }
  return {
    day: row.day,
    slotsUsed: row.slotsUsed,
    lastMealAt: row.lastMealAt,
    scheduledIds,
    updatedAt: row.updatedAt,
  };
}

const sqliteReminderStateRepository: ReminderStateRepository = {
  async get(day: string) {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT day, slots_used AS slotsUsed, last_meal_at AS lastMealAt,
              scheduled_ids AS scheduledIds, updated_at AS updatedAt
       FROM reminder_state WHERE day = ?`,
      [day],
    );
    const row = (result.values ?? [])[0] as ReminderRow | undefined;
    return row ? rowToReminderState(row) : null;
  },
  async list() {
    const db = await getDatabase();
    const result = await db.query(
      `SELECT day, slots_used AS slotsUsed, last_meal_at AS lastMealAt,
              scheduled_ids AS scheduledIds, updated_at AS updatedAt
       FROM reminder_state`,
    );
    return (result.values ?? []).map((row) => rowToReminderState(row as ReminderRow));
  },
  async save(state: ReminderState) {
    const db = await getDatabase();
    await db.run(
      `INSERT OR REPLACE INTO reminder_state (day, slots_used, last_meal_at, scheduled_ids, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        state.day,
        state.slotsUsed,
        state.lastMealAt,
        JSON.stringify(state.scheduledIds),
        state.updatedAt,
      ],
    );
  },
  async clearBefore(day: string) {
    const db = await getDatabase();
    await db.run(`DELETE FROM reminder_state WHERE day < ?`, [day]);
  },
  async clear() {
    const db = await getDatabase();
    await db.run(`DELETE FROM reminder_state`);
  },
};

export async function createSqliteRepositories(): Promise<Repositories> {
  // Garante que o banco e o schema estão prontos antes de expor os repositórios.
  await getDatabase();
  return {
    backend: 'sqlite',
    meals: sqliteMealsRepository,
    settings: sqliteSettingsRepository,
    reminders: sqliteReminderStateRepository,
  };
}
