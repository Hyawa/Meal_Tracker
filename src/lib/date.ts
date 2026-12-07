import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  endOfDay,
  format,
  isSameDay,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

/** Formato ISO local usado no banco: 2026-12-06T07:15:00 (sem fuso). */
export const LOCAL_ISO_FORMAT = "yyyy-MM-dd'T'HH:mm:ss";

export const DAY_KEY_FORMAT = 'yyyy-MM-dd';

export function toLocalIso(date: Date): string {
  return format(date, LOCAL_ISO_FORMAT);
}

export function parseLocalIso(value: string): Date {
  return parseISO(value);
}

/** Chave do dia local (YYYY-MM-DD). */
export function dayKey(date: Date | string): string {
  return format(typeof date === 'string' ? parseLocalIso(date) : date, DAY_KEY_FORMAT);
}

export function dayKeyToDate(key: string): Date {
  return parseISO(`${key}T00:00:00`);
}

export function formatTime(date: Date | string): string {
  return format(typeof date === 'string' ? parseLocalIso(date) : date, 'HH:mm');
}

export function formatMinutesAsDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h${String(mins).padStart(2, '0')}`;
}

export function formatDateLong(date: Date): string {
  return format(date, "EEEE, d 'de' MMMM", { locale: ptBR });
}

export function formatDateShort(date: Date | string): string {
  return format(typeof date === 'string' ? parseLocalIso(date) : date, "d 'de' MMM", {
    locale: ptBR,
  });
}

export function formatDateFullLong(date: Date | string): string {
  return format(typeof date === 'string' ? parseLocalIso(date) : date, "d 'de' MMMM 'de' yyyy", {
    locale: ptBR,
  });
}

export function weekdayShort(date: Date | string): string {
  return format(typeof date === 'string' ? parseLocalIso(date) : date, 'EEEEEE', {
    locale: ptBR,
  });
}

export function relativeDayLabel(date: Date, now: Date = new Date()): string {
  if (isSameDay(date, now)) return 'Hoje';
  if (isSameDay(date, subDays(now, 1))) return 'Ontem';
  return formatDateShort(date);
}

export function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function startOfLocalDay(date: Date): Date {
  return startOfDay(date);
}

export function endOfLocalDay(date: Date): Date {
  return endOfDay(date);
}

/**
 * Lista de chaves de dia terminando em `end` (inclusive), em ordem crescente.
 */
export function rangeDayKeys(end: Date, length: number): string[] {
  const keys: string[] = [];
  for (let index = length - 1; index >= 0; index -= 1) {
    keys.push(dayKey(addDays(startOfDay(end), -index)));
  }
  return keys;
}

export function previousDayKeys(firstKey: string, length: number): string[] {
  const keys: string[] = [];
  const first = dayKeyToDate(firstKey);
  for (let index = length; index >= 1; index -= 1) {
    keys.push(dayKey(addDays(first, -index)));
  }
  return keys;
}

export function daysBetween(startKey: string, endKey: string): number {
  return differenceInCalendarDays(dayKeyToDate(endKey), dayKeyToDate(startKey));
}

export function addMinutesTo(date: Date, minutes: number): Date {
  return addMinutes(date, minutes);
}

/** Rótulo curto do período para comparação: "5 – 11 de dez". */
export function formatRangeLabel(keys: string[]): string {
  if (keys.length === 0) return '';
  const first = dayKeyToDate(keys[0]);
  const last = dayKeyToDate(keys[keys.length - 1]);
  if (keys.length === 1) return formatDateShort(first);
  return `${format(first, 'd')} – ${formatDateShort(last)}`;
}

export function formatMonthLabel(date: Date): string {
  return format(date, "MMM", { locale: ptBR });
}
