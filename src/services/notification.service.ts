import { Capacitor } from '@capacitor/core';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface ReminderNotification {
  id: number;
  at: Date;
  title: string;
  body: string;
}

const WEB_CHANNEL_NAME = 'meal-reminders';

let channelReady = false;
const webTimers = new Map<number, ReturnType<typeof setTimeout>>();

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function notificationsSupported(): boolean {
  return isNativePlatform() || typeof globalThis.Notification !== 'undefined';
}

async function loadPlugin() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return LocalNotifications;
}

function normalizePermission(state: string | undefined): NotificationPermissionState {
  if (state === 'granted' || state === 'denied') return state;
  if (
    state === 'prompt' ||
    state === 'prompt-with-rationale' ||
    state === 'limited' ||
    state === 'default'
  ) {
    return 'prompt';
  }
  return state === 'unsupported' ? 'unsupported' : 'prompt';
}

export async function checkNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const plugin = await loadPlugin();
      const status = await plugin.checkPermissions();
      return normalizePermission(status.display);
    } catch {
      return 'unsupported';
    }
  }
  if (typeof globalThis.Notification === 'undefined') return 'unsupported';
  return normalizePermission(globalThis.Notification.permission);
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (isNativePlatform()) {
    try {
      const plugin = await loadPlugin();
      const status = await plugin.requestPermissions();
      return normalizePermission(status.display);
    } catch {
      return 'unsupported';
    }
  }
  if (typeof globalThis.Notification === 'undefined') return 'unsupported';
  if (globalThis.Notification.permission === 'granted') return 'granted';
  try {
    return normalizePermission(await globalThis.Notification.requestPermission());
  } catch {
    return 'denied';
  }
}

export async function ensureNotificationChannel(): Promise<void> {
  if (!isNativePlatform() || channelReady) return;
  try {
    const plugin = await loadPlugin();
    await plugin.createChannel({
      id: WEB_CHANNEL_NAME,
      name: 'Lembretes de refeições',
      description: 'Avisos para manter sua rotina alimentar ao longo do dia.',
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
    });
    channelReady = true;
  } catch (error) {
    console.warn('Não foi possível criar o canal de notificações.', error);
  }
}

/**
 * Abre as configurações de alarmes exatos (Android 12+).
 * Deve ser chamado apenas por ação do usuário, pois sai do app.
 */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    const plugin = await loadPlugin();
    const status = await plugin.checkExactNotificationSetting();
    if (status.exact_alarm === 'granted') return true;
    const updated = await plugin.changeExactNotificationSetting();
    return updated.exact_alarm === 'granted';
  } catch {
    return false;
  }
}

async function scheduleOnWeb(items: ReminderNotification[]): Promise<number[]> {
  const scheduled: number[] = [];
  for (const item of items) {
    const delay = item.at.getTime() - Date.now();
    if (delay <= 0) continue;
    const timer = setTimeout(() => {
      webTimers.delete(item.id);
      if (typeof globalThis.Notification === 'undefined') return;
      if (globalThis.Notification.permission !== 'granted') return;
      try {
        new globalThis.Notification(item.title, { body: item.body, tag: `meal-${item.id}` });
      } catch {
        // Alguns navegadores bloqueiam a construção direta no mobile.
      }
    }, delay);
    webTimers.set(item.id, timer);
    scheduled.push(item.id);
  }
  return scheduled;
}

export async function scheduleNotifications(
  items: ReminderNotification[],
): Promise<number[]> {
  if (items.length === 0) return [];

  if (isNativePlatform()) {
    try {
      await ensureNotificationChannel();
      const plugin = await loadPlugin();
      await plugin.schedule({
        notifications: items.map((item) => ({
          id: item.id,
          title: item.title,
          body: item.body,
          channelId: WEB_CHANNEL_NAME,
          schedule: { at: item.at, allowWhileIdle: true },
        })),
      });
      return items.map((item) => item.id);
    } catch (error) {
      console.error('Falha ao agendar notificações nativas.', error);
      return [];
    }
  }

  return scheduleOnWeb(items);
}

export async function cancelNotifications(ids: number[]): Promise<void> {
  if (ids.length === 0) return;

  if (isNativePlatform()) {
    try {
      const plugin = await loadPlugin();
      await plugin.cancel({ notifications: ids.map((id) => ({ id })) });
    } catch (error) {
      console.warn('Falha ao cancelar notificações nativas.', error);
    }
    return;
  }

  for (const id of ids) {
    const timer = webTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      webTimers.delete(id);
    }
  }
}

export async function cancelAllNotifications(): Promise<void> {
  if (isNativePlatform()) {
    try {
      const plugin = await loadPlugin();
      await plugin.cancelAll();
    } catch (error) {
      console.warn('Falha ao cancelar notificações.', error);
    }
    return;
  }
  for (const timer of webTimers.values()) clearTimeout(timer);
  webTimers.clear();
}

/** Envia uma notificação de teste imediata (usada em Ajustes). */
export async function sendTestNotification(): Promise<boolean> {
  const permission = await checkNotificationPermission();
  if (permission !== 'granted') return false;

  if (isNativePlatform()) {
    try {
      await ensureNotificationChannel();
      const plugin = await loadPlugin();
      await plugin.schedule({
        notifications: [
          {
            id: 1,
            title: 'Lembrete de teste',
            body: 'É assim que o aviso de refeição vai aparecer.',
            channelId: WEB_CHANNEL_NAME,
            schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          },
        ],
      });
      return true;
    } catch (error) {
      console.error('Falha ao enviar notificação de teste.', error);
      return false;
    }
  }

  try {
    new globalThis.Notification('Lembrete de teste', {
      body: 'É assim que o aviso de refeição vai aparecer.',
    });
    return true;
  } catch {
    return false;
  }
}
