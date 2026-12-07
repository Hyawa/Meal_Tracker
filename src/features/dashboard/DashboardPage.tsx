import { useMemo, useState } from 'react';
import {
  differenceInCalendarDays,
  startOfMonth,
  subMonths,
} from 'date-fns';
import {
  ChartColumn,
  ChevronRight,
  Flame,
  HeartPulse,
  Sparkles,
  Target,
  TrendingDown,
  TriangleExclamationPoint,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useApp } from '@/app/AppProvider';
import {
  computePeriodMetrics,
  DAY_STATUS_META,
  healthAlertMessage,
  type DayStat,
} from '@/domain/metrics';
import {
  formatDateShort,
  rangeDayKeys,
  relativeDayLabel,
  weekdayShort,
} from '@/lib/date';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SegmentedControl } from '@/components/ui/segmented';
import { PageHeader } from '@/components/page-header';
import { BrandMark } from '@/components/brand-mark';
import { Heatmap, PeriodChart, heatmapClass } from '@/features/dashboard/PeriodChart';
import { DayDetailSheet } from '@/features/dashboard/DayDetailSheet';
import {
  PERIOD_DAYS,
  PERIOD_LABELS,
  PERIOD_OPTIONS,
  type DashboardPeriod,
} from '@/features/dashboard/period';
import { STATUS_STYLES } from '@/features/shared/status';

function formatDecimal(value: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
  hintClassName,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  hintClassName?: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-none tabular-nums">{value}</p>
      <p className={cn('mt-1.5 text-[11px] font-medium', hintClassName ?? 'text-muted-foreground')}>
        {hint}
      </p>
    </Card>
  );
}

export function DashboardPage() {
  const { now, today, meals, settings } = useApp();
  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const [selectedDay, setSelectedDay] = useState<DayStat | null>(null);

  const days = useMemo(() => {
    if (period === 'year') {
      const start = startOfMonth(subMonths(now, 11));
      const length = differenceInCalendarDays(now, start) + 1;
      return rangeDayKeys(now, length);
    }
    return rangeDayKeys(now, PERIOD_DAYS[period]);
  }, [now, period]);
  const metrics = useMemo(
    () => computePeriodMetrics({ days, meals, settings, today }),
    [days, meals, settings, today],
  );

  const recentDays = useMemo(
    () =>
      metrics.days
        .filter((stat) => stat.count > 0)
        .reverse()
        .slice(0, 14),
    [metrics.days],
  );

  const trendHint =
    metrics.trendPct === null
      ? 'sem período anterior'
      : `${metrics.trendPct > 0 ? '+' : ''}${metrics.trendPct}% vs. antes`;
  const trendClassName =
    metrics.trendPct === null
      ? 'text-muted-foreground'
      : metrics.trendPct > 0
        ? 'text-success'
        : metrics.trendPct < 0
          ? 'text-danger'
          : 'text-muted-foreground';

  const streakLabel =
    metrics.currentStreak === 1 ? '1 dia' : `${metrics.currentStreak} dias`;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Seu histórico"
        title="Como está sua alimentação?"
        subtitle={`Resumo dos ${PERIOD_LABELS[period]}.`}
        action={<BrandMark />}
      />

      <section className="px-5">
        <SegmentedControl
          options={PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
          ariaLabel="Período do histórico"
        />
      </section>

      <section className="grid grid-cols-2 gap-3 px-5">
        <SummaryCard
          icon={ChartColumn}
          label="Média por dia"
          value={formatDecimal(metrics.averagePerDay)}
          hint={trendHint}
          hintClassName={trendClassName}
        />
        <SummaryCard
          icon={Target}
          label="Dias ideais"
          value={`${metrics.idealPct}%`}
          hint={`${metrics.idealDays} de ${metrics.days.length} dias`}
          hintClassName="text-success"
        />
        <SummaryCard
          icon={TrendingDown}
          label="Abaixo do mínimo"
          value={`${metrics.belowMinPct}%`}
          hint={`${metrics.belowMinDays} dias no período`}
          hintClassName={metrics.belowMinDays > 0 ? 'text-danger' : 'text-muted-foreground'}
        />
        <SummaryCard
          icon={Flame}
          label="Sequência atual"
          value={streakLabel}
          hint={`recorde: ${metrics.maxStreak}`}
          hintClassName={metrics.currentStreak > 0 ? 'text-primary' : 'text-muted-foreground'}
        />
      </section>

      {metrics.healthAlert ? (
        <section className="px-5">
          <div
            role="status"
            className="flex gap-3 rounded-2xl border border-danger/25 bg-danger-soft p-4"
          >
            <TriangleExclamationPoint
              className="mt-0.5 size-5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <div>
              <p className="text-[13px] font-semibold text-danger">Atenção à sua rotina</p>
              <p className="mt-1 text-xs leading-relaxed text-danger/90">
                {healthAlertMessage(metrics.consecutiveBelowMin)}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-danger/75">
                Este aplicativo é uma ferramenta de apoio e não substitui avaliação médica.
              </p>
            </div>
          </div>
        </section>
      ) : metrics.daysWithRecords >= 3 && metrics.idealPct >= 50 ? (
        <section className="px-5">
          <div
            role="status"
            className="flex gap-3 rounded-2xl border border-success/20 bg-success-soft p-4"
          >
            <Sparkles className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="text-[13px] font-semibold text-success">Boa aderência no período</p>
              <p className="mt-1 text-xs leading-relaxed text-success/85">
                {metrics.idealPct}% dos dias ficaram no ideal. Manter a regularidade é o que mais
                ajuda a conter as crises.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="px-5">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>
                {period === 'year' ? 'Média diária por mês' : 'Refeições por dia'}
              </CardTitle>
              <CardDescription>
                {period === 'year'
                  ? 'Cada barra é a média de refeições por dia no mês.'
                  : 'A linha tracejada marca o mínimo diário.'}
              </CardDescription>
            </div>
            <Badge tone="outline" className="shrink-0">
              {metrics.daysWithRecords} com registro
            </Badge>
          </CardHeader>
          <CardContent>
            <PeriodChart days={metrics.days} period={period} settings={settings} />
          </CardContent>
        </Card>
      </section>

      <section className="px-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Mapa de calor</CardTitle>
            <CardDescription>
              {period === 'year' ? 'Um ano de rotina, dia a dia.' : 'Seus últimos dias em uma olhada.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Heatmap days={metrics.days} />
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {(['insufficient', 'minimum', 'ideal', 'above'] as const).map((status) => (
                <span
                  key={status}
                  className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
                >
                  <span className={cn('size-2.5 rounded-[3px]', heatmapClass(status))} />
                  {DAY_STATUS_META[status].label}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="px-5">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-foreground">Dias com registro</h2>
          <span className="text-xs text-muted-foreground">toque para ver os detalhes</span>
        </div>

        {recentDays.length === 0 ? (
          <EmptyState
            icon={HeartPulse}
            title="Ainda não há registros neste período"
            description="Comece registrando uma refeição. Em poucos dias você já enxerga seu padrão."
          />
        ) : (
          <Card className="overflow-hidden p-0">
            {recentDays.map((stat) => (
              <button
                key={stat.day}
                type="button"
                onClick={() => setSelectedDay(stat)}
                className="flex w-full items-center gap-3 border-b border-border/70 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">{relativeDayLabel(dayDate(stat.day), now)}</p>
                  <p className="text-[11px] first-letter:uppercase text-muted-foreground">
                    {weekdayShort(stat.day)} · {formatDateShort(stat.day)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-[13px] font-semibold tabular-nums">
                    {stat.count} {stat.count === 1 ? 'refeição' : 'refeições'}
                  </span>
                  <Badge tone={STATUS_STYLES[stat.status].badge}>
                    {DAY_STATUS_META[stat.status].label}
                  </Badge>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            ))}
          </Card>
        )}
      </section>

      <p className="px-6 pb-1 text-center text-[11px] leading-relaxed text-muted-foreground">
        Média considerando todos os dias do período. Dias sem registro contam como abaixo do
        mínimo.
      </p>

      <DayDetailSheet
        stat={selectedDay}
        onOpenChange={(open) => {
          if (!open) setSelectedDay(null);
        }}
      />
    </div>
  );
}

function dayDate(key: string): Date {
  return new Date(`${key}T00:00:00`);
}
