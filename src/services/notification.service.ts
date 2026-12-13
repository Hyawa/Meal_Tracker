import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { getDesktopBridge, isDesktopApp } from '@/lib/desktop';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ExactAlarmState = 'granted' | 'denied' | 'unsupported';

export interface ReminderNotification {
  id: number;
  at: Date;
  title: string;
  body: string;
}

export interface ScheduleNotificationsResult {
  /** Ids efetivamente agendados pelo sistema. */
  scheduledIds: number[];
  /** Motivo legÃ­vel quando nada foi agendado. */
  error: string | null;
}

export interface TestNotificationResult {
  ok: boolean;
  error: string | null;
}

export interface NotificationDiagnostics {
  permission: NotificationPermissionState;
  exactAlarm: ExactAlarmState;
  /** Quantos avisos o sistema Android tem pendentes para este app. */
  pending: number;
  channel: 'created' | 'failed' | 'unknown';
}

const CHANNEL_NAME = 'meal-reminders';

let channelState: 'unknown' | 'created' | 'failed' = 'unknown';
const webTimers = new Map<number, ReturnType<typeof setTimeout>>();

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function isAndroid(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export function notificationsSupported(): boolean {
  return isNativePlatform() || isDesktopApp() || typeof globalThis.Notification !== 'undefined';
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

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  if (error && typeof error === 'object') {
    const candidate = error as { message?: unknown; code?: unknown; errorMessage?: unknown };
    if (typeof candidate.message === 'string' && candidate.message) return candidate.message;
    if (typeof candidate.errorMessage === 'string' && candidate.errorMessage) {
      return candidate.errorMessage;
    }
    if (typeof candidate.code === 'string' && candidate.code) return candidate.code;
  }
  return 'Falha desconhecida ao falar com o sistema de notificaÃ§Ãµes.';
}

export async function checkNotificationPermission(): Promise<NotificationPermissionState> {
  const desktop = getDesktopBridge();
  if (desktop) {
    try {
      return normalizePermission(await desktop.notifications.checkPermission());
    } catch {
      return 'unsupported';
    }
  }
  if (isNativePlatform()) {
    try {
      const plugin = LocalNotifications;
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
  const desktop = getDesktopBridge();
  if (desktop) {
    // O Electron nÃ£o pede permissÃ£o: se o sistema suporta notificaÃ§Ãµes, jÃ¡ estÃ¡ liberado.
    return checkNotificationPermission();
  }
  if (isNativePlatform()) {
    try {
      const plugin = LocalNotifications;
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

/**
 * Cria (uma Ãºnica vez por processo) o canal usado pelos lembretes.
 *
 * No Android 8+ um `channelId` inexistente faz a notificaÃ§Ã£o ser descartada em
 * silÃªncio pelo sistema. Por isso o resultado Ã© memorizado e, quando a criaÃ§Ã£o
 * falha, o agendamento cai no canal padrÃ£o do plugin em vez de sumir.
 */
export async function ensureNotificationChannel(): Promise<boolean> {
  if (!isAndroid()) return true;
  if (channelState === 'created') return true;
  try {
    const plugin = LocalNotifications;
    await plugin.createChannel({
      id: CHANNEL_NAME,
      name: 'Lembretes de refeiÃ§Ãµes',
      description: 'Avisos para manter sua rotina alimentar ao longo do dia.',
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
    });
    channelState = 'created';
    return true;
  } catch (error) {
    channelState = 'failed';
    console.warn('NÃ£o foi possÃ­vel criar o canal de notificaÃ§Ãµes.', error);
    return false;
  }
}

/**
 * Estado da permissÃ£o de alarmes exatos (Android 12+).
 *
 * Importante: a partir da versÃ£o 8.3 do plugin, agendar uma notificaÃ§Ã£o com
 * `isExactNotification` (padrÃ£o `true`) enquanto esta permissÃ£o estÃ¡ negada
 * abre a tela â€œAlarmes e lembretesâ€ do sistema â€” inclusive quando o agendamento
 * Ã© automÃ¡tico, sem aÃ§Ã£o do usuÃ¡rio. Isso interrompe o fluxo e pode deixar o
 * app sem nenhum alarme agendado. Por isso consultamos o estado antes e sÃ³
 * pedimos alarmes exatos quando jÃ¡ estÃ£o liberados.
 */
export async function checkExactAlarmSetting(): Promise<ExactAlarmState> {
  if (!isNativePlatform()) return 'unsupported';
  try {
    const plugin = LocalNotifications;
    if (typeof plugin.checkExactNotificationSetting !== 'function') return 'unsupported';
    const status = await plugin.checkExactNotificationSetting();
    if (status.exact_alarm === 'granted') return 'granted';
    if (status.exact_alarm === 'denied') return 'denied';
    return 'unsupported';
  } catch {
    return 'unsupported';
  }
}

/**
 * Abre as configuraÃ§Ãµes de alarmes exatos (Android 12+).
 * Deve ser chamado apenas por aÃ§Ã£o do usuÃ¡rio, pois sai do app.
 */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    const plugin = LocalNotifications;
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
        // Alguns navegadores bloqueiam a construÃ§Ã£o direta no mobile.
      }
    }, delay);
    webTimers.set(item.id, timer);
    scheduled.push(item.id);
  }
  return scheduled;
}

export async function scheduleNotifications(
  items: ReminderNotification[],
): Promise<ScheduleNotificationsResult> {
  if (items.length === 0) return { scheduledIds: [], error: null };

  const desktop = getDesktopBridge();
  if (desktop) {
    try {
      const scheduledIds = await desktop.notifications.schedule(
        items.map((item) => ({
          id: item.id,
          at: item.at.toISOString(),
          title: item.title,
          body: item.body,
        })),
      );
      return { scheduledIds, error: null };
    } catch (error) {
      console.error('Falha ao agendar notificaÃ§Ãµes no desktop.', error);
      return { scheduledIds: [], error: describeError(error) };
    }
  }

  if (isNativePlatform()) {
    const permission = await checkNotificationPermission();
    if (permission !== 'granted') {
      return {
        scheduledIds: [],
        error:
          permission === 'denied'
            ? 'As notificaÃ§Ãµes estÃ£o bloqueadas no sistema. Permita os avisos nas configuraÃ§Ãµes do aplicativo.'
            : 'Permita as notificaÃ§Ãµes para receber os lembretes.',
      };
    }

    const channelReady = await ensureNotificationChannel();
    const exactAlarm = await checkExactAlarmSetting();

    try {
      const plugin = LocalNotifications;
      const result = await plugin.schedule({
        notifications: items.map((item) => ({
          id: item.id,
          title: item.title,
          body: item.body,
          // SÃ³ usa um canal prÃ³prio se ele realmente existe (ver ensureNotificationChannel).
          ...(channelReady ? { channelId: CHANNEL_NAME } : {}),
          // Evita a tela automÃ¡tica de "Alarmes e lembretes" quando nÃ£o permitido.
          isExactNotification: exactAlarm === 'granted',
          schedule: { at: item.at, allowWhileIdle: true },
        })),
      });
      const scheduledIds = (result.notifications ?? [])
        .map((notification) => notification.id)
        .filter((id): id is number => typeof id === 'number');
      return {
        scheduledIds: scheduledIds.length > 0 ? scheduledIds : items.map((item) => item.id),
        error: null,
      };
    } catch (error) {
      console.error('Falha ao agendar notificaÃ§Ãµes nativas.', error);
      return { scheduledIds: [], error: describeError(error) };
    }
  }

  const permission =
    typeof globalThis.Notification === 'undefined'
      ? 'unsupported'
      : normalizePermission(globalThis.Notification.permission);
  if (permission !== 'granted') {
    return {
      scheduledIds: [],
      error:
        permission === 'denied'
          ? 'As notificaÃ§Ãµes estÃ£o bloqueadas no navegador. Libere os avisos para este site.'
          : 'Permita as notificaÃ§Ãµes no navegador para receber os lembretes.',
    };
  }

  return { scheduledIds: await scheduleOnWeb(items), error: null };
}

export async function cancelNotifications(ids: number[]): Promise<void> {
  if (ids.length === 0) return;

  const desktop = getDesktopBridge();
  if (desktop) {
    try {
      await desktop.notifications.cancel(ids);
    } catch (error) {
      console.warn('Falha ao cancelar notificaÃ§Ãµes no desktop.', error);
    }
    return;
  }

  if (isNativePlatform()) {
    try {
      const plugin = LocalNotifications;
      await plugin.cancel({ notifications: ids.map((id) => ({ id })) });
    } catch (error) {
      console.warn('Falha ao cancelar notificaÃ§Ãµes nativas.', error);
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
  const desktop = getDesktopBridge();
  if (desktop) {
    try {
      await desktop.notifications.cancelAll();
    } catch (error) {
      console.warn('Falha ao cancelar notificaÃ§Ãµes no desktop.', error);
    }
    return;
  }

  if (isNativePlatform()) {
    try {
      const plugin = LocalNotifications;
      await plugin.cancelAll();
    } catch (error) {
      console.warn('Falha ao cancelar notificaÃ§Ãµes.', error);
    }
    return;
  }
  for (const timer of webTimers.values()) clearTimeout(timer);
  webTimers.clear();
}

/** Envia uma notificaÃ§Ã£o de teste imediata (usada em Ajustes). */
export async function sendTestNotification(): Promise<TestNotificationResult> {
  const permission = await checkNotificationPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      error:
        permission === 'denied'
          ? 'As notificaÃ§Ãµes estÃ£o bloqueadas no sistema. Libere os avisos nas configuraÃ§Ãµes do aplicativo.'
          : 'Permita as notificaÃ§Ãµes para ver o teste.',
    };
  }

  const desktop = getDesktopBridge();
  if (desktop) {
    try {
      const ok = await desktop.notifications.show({
        title: 'Lembrete de teste',
        body: 'Ã‰ assim que o aviso de refeiÃ§Ã£o vai aparecer.',
      });
      return { ok, error: ok ? null : 'O sistema nÃ£o exibiu a notificaÃ§Ã£o de teste.' };
    } catch (error) {
      console.error('Falha ao enviar notificaÃ§Ã£o de teste.', error);
      return { ok: false, error: describeError(error) };
    }
  }

  if (isNativePlatform()) {
    const channelReady = await ensureNotificationChannel();
    const exactAlarm = await checkExactAlarmSetting();
    try {
      const plugin = LocalNotifications;
      await plugin.schedule({
        notifications: [
          {
            id: 1,
            title: 'Lembrete de teste',
            body: 'Ã‰ assim que o aviso de refeiÃ§Ã£o vai aparecer.',
            ...(channelReady ? { channelId: CHANNEL_NAME } : {}),
            isExactNotification: exactAlarm === 'granted',
            schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
          },
        ],
      });
      return { ok: true, error: null };
    } catch (error) {
      console.error('Falha ao enviar notificaÃ§Ã£o de teste.', error);
      return { ok: false, error: describeError(error) };
    }
  }

  try {
    new globalThis.Notification('Lembrete de teste', {
      body: 'Ã‰ assim que o aviso de refeiÃ§Ã£o vai aparecer.',
    });
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

/** Coleta o estado atual do sistema de notificaÃ§Ãµes para exibir em Ajustes. */
export async function getNotificationDiagnostics(): Promise<NotificationDiagnostics> {
  const permission = await checkNotificationPermission();

  if (!isNativePlatform()) {
    return {
      permission,
      exactAlarm: 'unsupported',
      pending: 0,
      channel: channelState,
    };
  }

  const exactAlarm = await checkExactAlarmSetting();
  let pending = 0;
  try {
    const plugin = LocalNotifications;
    const result = await plugin.getPending();
    pending = result.notifications?.length ?? 0;
  } catch {
    pending = 0;
  }

  return { permission, exactAlarm, pending, channel: channelState };
}
