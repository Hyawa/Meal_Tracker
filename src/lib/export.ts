import type { Meal } from '@/domain/meal';
import { MEAL_META } from '@/domain/meal';
import { formatTime, dayKeyToDate, formatDateLong } from '@/lib/date';
import type { Settings } from '@/domain/settings';

function escapeCsv(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function mealsToCsv(meals: Meal[]): string {
  const header = ['Data', 'Hora', 'Refeicao', 'Observacao'];
  const rows = [...meals]
    .sort((a, b) => a.consumedAt.localeCompare(b.consumedAt))
    .map((meal) => {
      const [date, time] = meal.consumedAt.split('T');
      return [
        date,
        time.slice(0, 5),
        MEAL_META[meal.mealType].label,
        meal.note ?? '',
      ].map(escapeCsv);
    });
  return `\uFEFF${[header, ...rows].map((row) => row.join(';')).join('\r\n')}`;
}

export function buildJsonExport(meals: Meal[], settings: Settings): string {
  return JSON.stringify(
    {
      app: 'registrador-de-refeicoes',
      versao: 1,
      exportadoEm: new Date().toISOString(),
      configuracoes: settings,
      refeicoes: [...meals]
        .sort((a, b) => a.consumedAt.localeCompare(b.consumedAt))
        .map((meal) => ({
          data: meal.consumedAt.slice(0, 10),
          hora: meal.consumedAt.slice(11, 16),
          refeicao: meal.mealType,
          descricao: MEAL_META[meal.mealType].label,
          observacao: meal.note,
          registradoEm: meal.createdAt,
        })),
    },
    null,
    2,
  );
}

export function exportFileName(extension: 'csv' | 'json'): string {
  const today = new Date();
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
  return `refeicoes-${stamp}.${extension}`;
}

export function describeMealExportHeader(meals: Meal[]): string {
  if (meals.length === 0) return 'Nenhum registro para exportar';
  const first = meals[0];
  return `${meals.length} registros · desde ${formatDateLong(dayKeyToDate(first.consumedAt.slice(0, 10)))}`;
}

export function mealTimeLabel(meal: Meal): string {
  return formatTime(meal.consumedAt);
}
