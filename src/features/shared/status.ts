import type { DayStatus } from '@/domain/metrics';
import type { BadgeProps } from '@/components/ui/badge';

export interface StatusStyle {
  badge: NonNullable<BadgeProps['tone']>;
  text: string;
  soft: string;
  chart: string;
  ring: string;
}

export const STATUS_STYLES: Record<DayStatus, StatusStyle> = {
  empty: {
    badge: 'default',
    text: 'text-muted-foreground',
    soft: 'bg-muted',
    chart: '#d9d2c5',
    ring: 'text-border',
  },
  insufficient: {
    badge: 'danger',
    text: 'text-danger',
    soft: 'bg-danger-soft',
    chart: '#c9584f',
    ring: 'text-danger',
  },
  minimum: {
    badge: 'warning',
    text: 'text-warning',
    soft: 'bg-warning-soft',
    chart: '#d99a2b',
    ring: 'text-warning',
  },
  ideal: {
    badge: 'success',
    text: 'text-success',
    soft: 'bg-success-soft',
    chart: '#2f8f6f',
    ring: 'text-primary',
  },
  above: {
    badge: 'warning',
    text: 'text-accent',
    soft: 'bg-warning-soft',
    chart: '#b45309',
    ring: 'text-accent',
  },
};

export const CHART_COLORS = {
  primary: '#17715c',
  muted: '#e7e0d4',
  grid: '#ece6db',
  foreground: '#1d2a24',
  mutedForeground: '#6c7a72',
};
