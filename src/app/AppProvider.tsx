import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createId } from '@/lib/id';
import { dayKey } from '@/lib/date';
import {
  createMeal,
  sortMealsAsc,
  type Meal,
  type MealType,
} from '@/domain/meal';
import type { Settings } from '@/domain/settings';
import { validateSettings } from '@/domain/settings';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import type { Repositories } from '@/data/types';
import { getRepositories } from '@/data/repositories';
import {
  checkNotificationPermission,
  isNativePlatform,
  requestNotificationPermission,
  sendTestNotification,
  type NotificationPermissionState,
} from '@/services/notification.service';
import { clearReminders, syncReminders } from '@/services/reminder.service';
import { useToast } from '@/components/ui/toast';
import {
  exportFileName,
  buildJsonExport,
  mealsToCsv,
} from '@/lib/export';
import { shareTextFile, type ShareFileResult } from '@/lib/share';

interface RegisterMealInput {
  mealType: MealType;
  at?: Date;
  note?: string | null;
}

export interface AppContextValue {
  ready: boolean;
  error: string | null;
  now: Date;
  today: string;
  meals: Meal[];
  todayMeals: Meal[];
  settings: Settings;
  pendingSlots: Date[];
  nextReminder: Date | null;
  permission: NotificationPermissionState;
  backend: 'sqlite' | 'web' | null;
  registerMeal: (input: RegisterMealInput) => Promise<Meal>;
  updateMeal: (meal: Meal) => Promise<void>;
  deleteMeal: (id: string) => Promise<void>;
  saveSettings: (next: Settings) => Promise<void>;
  clearAllData: () => Promise<void>;
  requestPermission: () => Promise<NotificationPermissionState>;
  testNotification: () => Promise<void>;
  exportData: (format: 'csv' | 'json') => Promise<ShareFileResult>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp deve ser usado dentro de AppProvider');
  return context;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();

  const [now, setNow] = useState(() => new Date());
  const [meals, setMeals] = useState<Meal[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermissionState>('prompt');
  const [backend, setBackend] = useState<'sqlite' | 'web' | null>(null);
  const [pendingSlots, setPendingSlots] = useState<Date[]>([]);

  const repositoriesRef = useRef<Repositories | null>(null);
  const mealsRef = useRef<Meal[]>([]);
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);
  const todayRef = useRef(dayKey(now));

  const applyReminders = useCallback(
    async (nextMeals: Meal[], nextSettings: Settings, at: Date) => {
      try {
        const result = await syncReminders({ meals: nextMeals, settings: nextSettings, now: at });
        setPendingSlots(result.slots);
      } catch (syncError) {
        console.error('Falha ao sincronizar lembretes.', syncError);
        setPendingSlots([]);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const repositories = await getRepositories();
        const [storedMeals, storedSettings] = await Promise.all([
          repositories.meals.list(),
          repositories.settings.get(),
        ]);
        if (cancelled) return;

        repositoriesRef.current = repositories;
        setBackend(repositories.backend);

        const sortedMeals = sortMealsAsc(storedMeals);
        mealsRef.current = sortedMeals;
        setMeals(sortedMeals);

        settingsRef.current = storedSettings;
        setSettings(storedSettings);

        let currentPermission = await checkNotificationPermission();
        if (isNativePlatform() && currentPermission === 'prompt') {
          currentPermission = await requestNotificationPermission();
        }
        if (cancelled) return;
        setPermission(currentPermission);

        setReady(true);
        await applyReminders(sortedMeals, storedSettings, new Date());
        todayRef.current = dayKey(new Date());
        setNow(new Date());
      } catch (bootstrapError) {
        console.error('Falha ao iniciar o aplicativo.', bootstrapError);
        if (!cancelled) {
          setError('Não foi possível carregar seus dados. Tente reabrir o aplicativo.');
          setReady(true);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [applyReminders]);

  useEffect(() => {
    if (!ready) return;

    const tick = () => {
      const current = new Date();
      setNow(current);
      const currentDay = dayKey(current);
      if (currentDay !== todayRef.current) {
        todayRef.current = currentDay;
        void applyReminders(mealsRef.current, settingsRef.current, current);
      }
    };

    const interval = window.setInterval(tick, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
        void applyReminders(mealsRef.current, settingsRef.current, new Date());
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [applyReminders, ready]);

  const registerMeal = useCallback(
    async ({ mealType, at, note }: RegisterMealInput) => {
      const repositories = repositoriesRef.current;
      if (!repositories) throw new Error('Armazenamento ainda não disponível.');

      const timestamp = at ?? new Date();
      const meal = createMeal({ consumedAt: timestamp, mealType, note }, createId(), new Date());
      const saved = await repositories.meals.add(meal);

      const nextMeals = sortMealsAsc([...mealsRef.current, saved]);
      mealsRef.current = nextMeals;
      setMeals(nextMeals);
      setNow(new Date());

      await applyReminders(nextMeals, settingsRef.current, new Date());
      return saved;
    },
    [applyReminders],
  );

  const updateMeal = useCallback(
    async (meal: Meal) => {
      const repositories = repositoriesRef.current;
      if (!repositories) throw new Error('Armazenamento ainda não disponível.');
      const saved = await repositories.meals.update(meal);
      const nextMeals = sortMealsAsc(
        mealsRef.current.map((current) => (current.id === saved.id ? saved : current)),
      );
      mealsRef.current = nextMeals;
      setMeals(nextMeals);
      await applyReminders(nextMeals, settingsRef.current, new Date());
    },
    [applyReminders],
  );

  const deleteMeal = useCallback(
    async (id: string) => {
      const repositories = repositoriesRef.current;
      if (!repositories) throw new Error('Armazenamento ainda não disponível.');
      await repositories.meals.remove(id);
      const nextMeals = mealsRef.current.filter((meal) => meal.id !== id);
      mealsRef.current = nextMeals;
      setMeals(nextMeals);
      await applyReminders(nextMeals, settingsRef.current, new Date());
    },
    [applyReminders],
  );

  const saveSettings = useCallback(
    async (next: Settings) => {
      const repositories = repositoriesRef.current;
      if (!repositories) throw new Error('Armazenamento ainda não disponível.');
      const validation = validateSettings(next);
      if (!validation.ok) {
        const firstError = Object.values(validation.errors)[0];
        throw new Error(firstError ?? 'Configurações inválidas.');
      }
      const saved = await repositories.settings.save(next);
      settingsRef.current = saved;
      setSettings(saved);
      await applyReminders(mealsRef.current, saved, new Date());
    },
    [applyReminders],
  );

  const clearAllData = useCallback(async () => {
    const repositories = repositoriesRef.current;
    if (!repositories) throw new Error('Armazenamento ainda não disponível.');
    await repositories.meals.clear();
    await clearReminders();
    mealsRef.current = [];
    setMeals([]);
    setPendingSlots([]);
    toast('Registros apagados.', 'success');
  }, [toast]);

  const requestPermission = useCallback(async () => {
    const next = await requestNotificationPermission();
    setPermission(next);
    return next;
  }, []);

  const testNotification = useCallback(async () => {
    const sent = await sendTestNotification();
    if (sent) {
      toast('Notificação de teste enviada.', 'success');
    } else {
      toast('Ative a permissão de notificações para ver o teste.', 'error');
    }
  }, [toast]);

  const exportData = useCallback(
    async (format: 'csv' | 'json') => {
      if (meals.length === 0) {
        toast('Ainda não há registros para exportar.', 'error');
        return 'failed';
      }
      const content = format === 'csv' ? mealsToCsv(meals) : buildJsonExport(meals, settings);
      const result = await shareTextFile({
        filename: exportFileName(format),
        content,
        mime: format === 'csv' ? 'text/csv' : 'application/json',
        title: format === 'csv' ? 'Exportar refeições (CSV)' : 'Exportar refeições (JSON)',
      });
      if (result === 'failed') {
        toast('Não foi possível exportar os dados.', 'error');
      } else if (result === 'downloaded' || result === 'shared') {
        toast('Dados preparados para compartilhar.', 'success');
      }
      return result;
    },
    [meals, settings, toast],
  );

  const today = dayKey(now);
  const todayMeals = useMemo(
    () => meals.filter((meal) => dayKey(meal.consumedAt) === today),
    [meals, today],
  );
  const nextReminder = useMemo(() => {
    const upcoming = pendingSlots.find((slot) => slot.getTime() > now.getTime());
    return upcoming ?? null;
  }, [now, pendingSlots]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      error,
      now,
      today,
      meals,
      todayMeals,
      settings,
      pendingSlots,
      nextReminder,
      permission,
      backend,
      registerMeal,
      updateMeal,
      deleteMeal,
      saveSettings,
      clearAllData,
      requestPermission,
      testNotification,
      exportData,
    }),
    [
      ready,
      error,
      now,
      today,
      meals,
      todayMeals,
      settings,
      pendingSlots,
      nextReminder,
      permission,
      backend,
      registerMeal,
      updateMeal,
      deleteMeal,
      saveSettings,
      clearAllData,
      requestPermission,
      testNotification,
      exportData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
