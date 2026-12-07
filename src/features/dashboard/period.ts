export type DashboardPeriod = 'week' | 'month' | 'year';

export const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'year', label: 'Ano' },
];

export const PERIOD_DAYS: Record<DashboardPeriod, number> = {
  week: 7,
  month: 30,
  year: 365,
};

export const PERIOD_LABELS: Record<DashboardPeriod, string> = {
  week: 'últimos 7 dias',
  month: 'últimos 30 dias',
  year: 'últimos 12 meses',
};
