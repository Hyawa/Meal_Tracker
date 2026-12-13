/**
 * Ponte com o processo principal do Electron (definida em electron/preload.cjs).
 * Quando o app roda no navegador ou no Capacitor, `window.mealTrackerDesktop`
 * não existe e as funções caem nos caminhos web/nativos.
 */

export interface DesktopNotificationItem {
  id: number;
  /** ISO 8601 com horário local. */
  at: string;
  title: string;
  body: string;
}

export type DesktopPermission = 'granted' | 'denied' | 'unsupported';

export interface DesktopBridge {
  platform: string;
  isDesktop: boolean;
  notifications: {
    checkPermission(): Promise<DesktopPermission>;
    schedule(items: DesktopNotificationItem[]): Promise<number[]>;
    cancel(ids: number[]): Promise<void>;
    cancelAll(): Promise<void>;
    show(payload: { title: string; body: string }): Promise<boolean>;
  };
  files: {
    save(payload: { filename: string; content: string }): Promise<'saved' | 'cancelled' | 'failed'>;
  };
}

declare global {
  interface Window {
    mealTrackerDesktop?: DesktopBridge;
  }
}

export function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = window.mealTrackerDesktop;
  return bridge?.isDesktop ? bridge : null;
}

export function isDesktopApp(): boolean {
  return getDesktopBridge() !== null;
}
