import { beforeEach, describe, expect, it, vi } from 'vitest';

const plugin = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  createChannel: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  cancelAll: vi.fn(),
  getPending: vi.fn(),
  checkExactNotificationSetting: vi.fn(),
  changeExactNotificationSetting: vi.fn(),
}));

/**
 * O proxy do Capacitor responde a qualquer propriedade, inclusive `then`.
 * Resolver uma promise com o plugin faz o runtime tentar aguardá-lo e falhar
 * com `"LocalNotifications.then()" is not implemented on android`.
 */
Object.defineProperty(plugin, 'then', {
  configurable: true,
  enumerable: false,
  value: () => {
    throw new Error('"LocalNotifications.then()" is not implemented on android');
  },
});

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
  },
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: plugin,
}));

import {
  scheduleNotifications,
  sendTestNotification,
  type ReminderNotification,
} from '@/services/notification.service';

const reminder: ReminderNotification = {
  id: 20_800_100,
  at: new Date(Date.now() + 60 * 60 * 1000),
  title: 'Hora de se alimentar',
  body: 'Registre sua refeição.',
};

beforeEach(() => {
  vi.clearAllMocks();
  plugin.createChannel.mockResolvedValue(undefined);
  plugin.checkPermissions.mockResolvedValue({ display: 'granted' });
  plugin.requestPermissions.mockResolvedValue({ display: 'granted' });
  plugin.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'denied' });
  plugin.schedule.mockResolvedValue({ notifications: [{ id: reminder.id }] });
});

describe('scheduleNotifications (Android)', () => {
  it('não agenda e explica quando a permissão está bloqueada', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'denied' });

    const result = await scheduleNotifications([reminder]);

    expect(result.scheduledIds).toEqual([]);
    expect(result.error).toMatch(/bloquead/i);
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it('agenda sem alarme exato quando o Android não permite alarmes exatos', async () => {
    const result = await scheduleNotifications([reminder]);

    expect(result).toEqual({ scheduledIds: [reminder.id], error: null });
    expect(plugin.createChannel).toHaveBeenCalledTimes(1);
    const payload = plugin.schedule.mock.calls[0][0];
    expect(payload.notifications[0].isExactNotification).toBe(false);
    expect(payload.notifications[0].channelId).toBe('meal-reminders');
    expect(payload.notifications[0].schedule.at).toBeInstanceOf(Date);
  });

  it('usa alarme exato quando o sistema permite', async () => {
    plugin.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'granted' });

    await scheduleNotifications([reminder]);

    const payload = plugin.schedule.mock.calls[0][0];
    expect(payload.notifications[0].isExactNotification).toBe(true);
  });

  it('devolve a mensagem de erro quando o plugin recusa o agendamento', async () => {
    plugin.schedule.mockRejectedValue(
      Object.assign(new Error('Notifications are not enabled on this device.'), {
        code: 'OS-PLUG-LNOT-0005',
      }),
    );

    const result = await scheduleNotifications([reminder]);

    expect(result.scheduledIds).toEqual([]);
    expect(result.error).toBe('Notifications are not enabled on this device.');
  });

  it('não envia o canal quando o Android não conseguiu criá-lo', async () => {
    plugin.createChannel.mockRejectedValue(new Error('channel fail'));
    vi.resetModules();
    const fresh = await import('@/services/notification.service');

    await fresh.scheduleNotifications([reminder]);

    const payload = plugin.schedule.mock.calls[0][0];
    expect(payload.notifications[0].channelId).toBeUndefined();
  });
});

describe('sendTestNotification', () => {
  it('explica por que o teste não pôde ser enviado', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'denied' });

    const result = await sendTestNotification();

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/bloquead/i);
  });

  it('envia um teste quando há permissão', async () => {
    const result = await sendTestNotification();

    expect(result).toEqual({ ok: true, error: null });
    expect(plugin.schedule).toHaveBeenCalledTimes(1);
  });
});
