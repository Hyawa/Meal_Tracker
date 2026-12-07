import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { aggregateByMonth, type DayStat } from '@/domain/metrics';
import type { Settings } from '@/domain/settings';
import { dayKeyToDate, weekdayShort } from '@/lib/date';
import { CHART_COLORS, STATUS_STYLES } from '@/features/shared/status';
import type { DashboardPeriod } from '@/features/dashboard/period';

interface ChartDatum {
  label: string;
  value: number;
  color: string;
  suffix: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ChartDatum }>;
}

function ChartTooltip({ active, payload }: ChartTooltipProps) {
  const datum = payload?.[0]?.payload;
  if (!active || !datum) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs shadow-md">
      <p className="font-medium text-foreground">{datum.label}</p>
      <p className="text-muted-foreground">
        {datum.value.toLocaleString('pt-BR')} {datum.suffix}
      </p>
    </div>
  );
}

export function PeriodChart({
  days,
  period,
  settings,
}: {
  days: DayStat[];
  period: DashboardPeriod;
  settings: Settings;
}) {
  const data = useMemo<ChartDatum[]>(() => {
    if (period === 'year') {
      return aggregateByMonth(days).map((bucket) => ({
        label: bucket.label,
        value: bucket.averagePerDay,
        color: CHART_COLORS.primary,
        suffix: 'refeições/dia em média',
      }));
    }
    return days.map((stat) => ({
      label:
        period === 'week'
          ? weekdayShort(stat.day)
          : `${stat.day.slice(8)}/${stat.day.slice(5, 7)}`,
      value: stat.count,
      color: STATUS_STYLES[stat.status].chart,
      suffix: stat.count === 1 ? 'refeição' : 'refeições',
    }));
  }, [days, period]);

  const hasData = data.some((datum) => datum.value > 0);
  if (!hasData) {
    return (
      <div className="grid h-44 place-items-center rounded-xl bg-muted/50 px-4 text-center">
        <p className="max-w-[26ch] text-[13px] leading-relaxed text-muted-foreground">
          Registre refeições para ver seu histórico e identificar padrões.
        </p>
      </div>
    );
  }

  const maxValue = Math.max(
    settings.recommendedMealsPerDay,
    ...data.map((datum) => datum.value),
  );
  const upperBound = Math.ceil(maxValue) + 1;

  return (
    <div className="h-48 w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 2, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            interval={period === 'month' ? 4 : 0}
            tick={{ fontSize: 10, fill: CHART_COLORS.mutedForeground }}
          />
          <YAxis
            allowDecimals={period === 'year'}
            tickLine={false}
            axisLine={false}
            width={28}
            domain={[0, upperBound]}
            tick={{ fontSize: 10, fill: CHART_COLORS.mutedForeground }}
          />
          <ReferenceLine
            y={settings.recommendedMealsPerDay}
            stroke={CHART_COLORS.primary}
            strokeDasharray="2 5"
            strokeOpacity={0.4}
          />
          <ReferenceLine
            y={settings.minMealsPerDay}
            stroke={CHART_COLORS.mutedForeground}
            strokeDasharray="4 4"
            strokeOpacity={0.7}
          />
          <Tooltip
            cursor={{ fill: 'rgba(23, 113, 92, 0.07)' }}
            content={<ChartTooltip />}
          />
          <Bar dataKey="value" radius={[5, 5, 0, 0]}>
            {data.map((datum, index) => (
              <Cell key={`${datum.label}-${index}`} fill={datum.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Cor de fundo do mapa de calor por status do dia. */
export function heatmapClass(status: DayStat['status']): string {
  switch (status) {
    case 'insufficient':
      return 'bg-danger/80';
    case 'minimum':
      return 'bg-warning/85';
    case 'ideal':
      return 'bg-primary';
    case 'above':
      return 'bg-accent/85';
    default:
      return 'bg-muted';
  }
}

const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function Heatmap({ days }: { days: DayStat[] }) {
  if (days.length === 0) return null;

  const first = dayKeyToDate(days[0].day);
  const offset = first.getDay();
  const padded: Array<DayStat | null> = [
    ...Array.from({ length: offset }, () => null),
    ...days,
  ];

  if (days.length <= 62) {
    return (
      <div className="space-y-1.5">
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAY_INITIALS.map((label, index) => (
            <span
              key={`${label}-${index}`}
              aria-hidden="true"
              className="text-center text-[10px] font-medium text-muted-foreground/70"
            >
              {label}
            </span>
          ))}
          {padded.map((stat, index) =>
            stat ? (
              <div
                key={stat.day}
                title={`${stat.day}: ${stat.count} ${
                  stat.count === 1 ? 'refeição' : 'refeições'
                }`}
                aria-label={`${stat.day}: ${stat.count} refeições`}
                className={`aspect-square w-full rounded-md ${heatmapClass(stat.status)}`}
              />
            ) : (
              <div key={`empty-${index}`} className="aspect-square w-full" />
            ),
          )}
        </div>
      </div>
    );
  }

  const weeks: Array<Array<DayStat | null>> = [];
  for (let index = 0; index < padded.length; index += 7) {
    weeks.push(padded.slice(index, index + 7));
  }

  return (
    <div className="overflow-x-auto no-scrollbar pb-0.5">
      <div
        role="img"
        aria-label="Mapa de calor da sua rotina alimentar"
        className="flex w-max gap-[3px]"
      >
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="flex flex-col gap-[3px]">
            {Array.from({ length: 7 }, (_, dayIndex) => {
              const stat = week[dayIndex] ?? null;
              if (!stat) {
                return <div key={`empty-${dayIndex}`} className="size-2.5" />;
              }
              return (
                <div
                  key={stat.day}
                  title={`${stat.day}: ${stat.count} ${
                    stat.count === 1 ? 'refeição' : 'refeições'
                  }`}
                  className={`size-2.5 rounded-[3px] ${heatmapClass(stat.status)}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
