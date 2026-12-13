import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  BellOff,
  BellRing,
  Database,
  Download,
  FileDown,
  FileSpreadsheet,
  Info,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Timer,
  Trash,
} from 'lucide-react';
import { useApp } from '@/app/AppProvider';
import { SETTINGS_LIMITS, validateSettings, type Settings } from '@/domain/settings';
import { formatMinutesAsDuration } from '@/lib/date';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { FieldHint } from '@/components/ui/input';
import { Stepper } from '@/components/ui/stepper';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/page-header';
import { BrandMark } from '@/components/brand-mark';
import { isDesktopApp } from '@/lib/desktop';
import {
  getNotificationDiagnostics,
  isAndroid,
  type NotificationDiagnostics,
} from '@/services/notification.service';

const INTERVAL_PRESETS = [120, 180, 240];

const PERMISSION_LABELS = {
  granted: { label: 'Concedida', tone: 'success' as const },
  denied: { label: 'Bloqueada', tone: 'danger' as const },
  prompt: { label: 'Não solicitada', tone: 'warning' as const },
  unsupported: { label: 'Indisponível', tone: 'outline' as const },
};

const EXACT_ALARM_LABELS = {
  granted: { label: 'Permitidos', tone: 'success' as const },
  denied: { label: 'Desativados', tone: 'warning' as const },
  unsupported: { label: 'Não se aplica', tone: 'outline' as const },
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível salvar as alterações.';
}

export function SettingsPage() {
  const {
    settings,
    saveSettings,
    permission,
    exactAlarm,
    notificationError,
    requestPermission,
    requestExactAlarm,
    testNotification,
    exportData,
    clearAllData,
    meals,
    backend,
  } = useApp();
  const { toast } = useToast();

  const [draft, setDraft] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<NotificationDiagnostics | null>(null);
  const savedTimer = useRef<number | null>(null);
  const [recentlySaved, setRecentlySaved] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const validation = useMemo(() => validateSettings(draft), [draft]);
  const dirty = useMemo(
    () =>
      draft.intervalMinutes !== settings.intervalMinutes ||
      draft.maxMealsPerDay !== settings.maxMealsPerDay ||
      draft.minMealsPerDay !== settings.minMealsPerDay ||
      draft.recommendedMealsPerDay !== settings.recommendedMealsPerDay ||
      draft.notificationsEnabled !== settings.notificationsEnabled,
    [draft, settings],
  );

  useEffect(() => {
    if (!dirty || !validation.ok) return;
    const timeout = window.setTimeout(() => {
      setSaving(true);
      saveSettings(draft)
        .then(() => {
          setSaving(false);
          setRecentlySaved(true);
          if (savedTimer.current) window.clearTimeout(savedTimer.current);
          savedTimer.current = window.setTimeout(() => setRecentlySaved(false), 2400);
        })
        .catch((error) => {
          setSaving(false);
          toast(errorMessage(error), 'error');
        });
    }, 600);
    return () => window.clearTimeout(timeout);
  }, [dirty, draft, saveSettings, toast, validation.ok]);

  useEffect(
    () => () => {
      if (savedTimer.current) window.clearTimeout(savedTimer.current);
    },
    [],
  );

  const permissionMeta = PERMISSION_LABELS[permission];
  const exactAlarmMeta = EXACT_ALARM_LABELS[exactAlarm];
  const isNative = isAndroid();
  const isDesktop = isDesktopApp();

  // Diagnóstico: mostra quantos avisos o sistema realmente tem agendados.
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const next = await getNotificationDiagnostics();
        if (active) setDiagnostics(next);
      } catch {
        if (active) setDiagnostics(null);
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [permission, exactAlarm]);

  const updateMin = (value: number) => {
    setDraft((current) => ({
      ...current,
      minMealsPerDay: value,
      recommendedMealsPerDay: Math.max(value, current.recommendedMealsPerDay),
    }));
  };

  const updateRecommended = (value: number) => {
    setDraft((current) => ({
      ...current,
      recommendedMealsPerDay: value,
      minMealsPerDay: Math.min(value, current.minMealsPerDay),
    }));
  };

  const handleRequestPermission = async () => {
    const next = await requestPermission();
    if (next === 'granted') {
      toast('Notificações permitidas. Vamos avisar você na hora das refeições.', 'success');
    } else {
      toast('Permissão não concedida. Ative as notificações nos ajustes do celular.', 'error');
    }
  };

  const handleExactAlarm = async () => {
    const granted = await requestExactAlarm();
    toast(
      granted
        ? 'Alarmes exatos permitidos. Os lembretes serão pontuais.'
        : 'Alarmes exatos não permitidos. Os avisos continuam, mas podem atrasar.',
      granted ? 'success' : 'error',
    );
  };

  const handleExport = async (format: 'csv' | 'json') => {
    await exportData(format);
  };

  const summary = useMemo(() => {
    const { minMealsPerDay: min, recommendedMealsPerDay: recommended } = draft;
    const rows: Array<{ label: string; value: string; dot: string }> = [
      {
        label: 'Insuficiente',
        value: min <= 1 ? 'nenhuma refeição' : `menos de ${min}`,
        dot: 'bg-danger',
      },
    ];
    if (recommended - 1 >= min) {
      rows.push({
        label: 'No mínimo',
        value: `${min} a ${recommended - 1}`,
        dot: 'bg-warning',
      });
    }
    rows.push({ label: 'Ideal', value: `${recommended}`, dot: 'bg-primary' });
    rows.push({ label: 'Acima', value: `mais de ${recommended}`, dot: 'bg-accent' });
    return rows;
  }, [draft]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Preferências"
        title="Ajustes"
        subtitle="Personalize os lembretes e as referências da sua rotina."
        action={<BrandMark />}
      />

      <section className="space-y-4 px-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="size-4 text-primary" aria-hidden="true" />
              Rotina e lembretes
            </CardTitle>
            <CardDescription>
              As mudanças são salvas automaticamente e reagendam os avisos de hoje.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium">Intervalo entre refeições</p>
                <p className="text-xs text-muted-foreground">
                  Próximo aviso = último registro + intervalo.
                </p>
              </div>
              <Stepper
                value={draft.intervalMinutes}
                min={SETTINGS_LIMITS.intervalMinutes.min}
                max={SETTINGS_LIMITS.intervalMinutes.max}
                step={SETTINGS_LIMITS.intervalMinutes.step}
                onChange={(value) => setDraft((current) => ({ ...current, intervalMinutes: value }))}
                format={formatMinutesAsDuration}
                ariaLabel="intervalo entre refeições"
              />
            </div>

            <div className="flex gap-2">
              {INTERVAL_PRESETS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() =>
                    setDraft((current) => ({ ...current, intervalMinutes: minutes }))
                  }
                  className={cn(
                    'flex-1 rounded-lg border px-2 py-1.5 text-[12px] font-semibold transition-colors',
                    draft.intervalMinutes === minutes
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-card text-muted-foreground hover:bg-muted',
                  )}
                >
                  {formatMinutesAsDuration(minutes)}
                </button>
              ))}
            </div>

            <div className="h-px bg-border/70" />

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium">Avisos por dia</p>
                <p className="text-xs text-muted-foreground">
                  Inclui refeições e lembretes pendentes.
                </p>
              </div>
              <Stepper
                value={draft.maxMealsPerDay}
                min={SETTINGS_LIMITS.maxMealsPerDay.min}
                max={SETTINGS_LIMITS.maxMealsPerDay.max}
                onChange={(value) =>
                  setDraft((current) => ({ ...current, maxMealsPerDay: value }))
                }
                ariaLabel="máximo de avisos por dia"
              />
            </div>

            <div className="h-px bg-border/70" />

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  {draft.notificationsEnabled ? (
                    <BellRing className="size-4 text-primary" aria-hidden="true" />
                  ) : (
                    <BellOff className="size-4 text-muted-foreground" aria-hidden="true" />
                  )}
                  Lembretes de refeição
                </p>
                <p className="text-xs text-muted-foreground">
                  {draft.notificationsEnabled
                    ? 'Avisos calculados a partir da primeira refeição do dia.'
                    : 'Nenhum aviso será agendado enquanto estiver desligado.'}
                </p>
              </div>
              <Switch
                checked={draft.notificationsEnabled}
                onCheckedChange={(value) =>
                  setDraft((current) => ({ ...current, notificationsEnabled: value }))
                }
                label="Lembretes de refeição"
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                {saving
                  ? 'Salvando…'
                  : recentlySaved
                    ? 'Alterações salvas'
                    : dirty
                      ? 'Ajuste pendente…'
                      : 'Tudo salvo'}
              </span>
              {!validation.ok ? (
                <span className="text-[11px] font-medium text-danger">
                  {Object.values(validation.errors)[0]}
                </span>
              ) : (
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {formatMinutesAsDuration(draft.intervalMinutes)} · {draft.maxMealsPerDay}/dia
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
              Referências de saúde
            </CardTitle>
            <CardDescription>
              Usadas para classificar seus dias no histórico. Os padrões são 3 e 5 refeições.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium">Mínimo diário</p>
                <p className="text-xs text-muted-foreground">Abaixo disso o dia é insuficiente.</p>
              </div>
              <Stepper
                value={draft.minMealsPerDay}
                min={SETTINGS_LIMITS.minMealsPerDay.min}
                max={SETTINGS_LIMITS.minMealsPerDay.max}
                onChange={updateMin}
                ariaLabel="mínimo diário de refeições"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium">Ideal diário</p>
                <p className="text-xs text-muted-foreground">Referência de uma rotina completa.</p>
              </div>
              <Stepper
                value={draft.recommendedMealsPerDay}
                min={SETTINGS_LIMITS.recommendedMealsPerDay.min}
                max={SETTINGS_LIMITS.recommendedMealsPerDay.max}
                onChange={updateRecommended}
                ariaLabel="ideal diário de refeições"
              />
            </div>

            <div className="space-y-1.5 rounded-xl bg-muted/60 p-3">
              {summary.map((row) => (
                <div key={row.label} className="flex items-center justify-between text-[12px]">
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    <span className={cn('size-2 rounded-full', row.dot)} />
                    {row.label}
                  </span>
                  <span className="font-medium tabular-nums text-foreground">{row.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Permissão de notificações
            </CardTitle>
            <CardDescription>
              {isNative
                ? 'O Android precisa de permissão para exibir os avisos. Sem ela, só o histórico funciona.'
                : isDesktop
                  ? 'O sistema operacional exibe os avisos mesmo com a janela minimizada na bandeja.'
                  : 'O navegador precisa de permissão para exibir os avisos. Sem ela, só o histórico funciona.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3">
              <div className="flex items-center gap-2">
                <Smartphone className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-[13px] font-medium">Status das notificações</span>
              </div>
              <Badge tone={permissionMeta.tone}>{permissionMeta.label}</Badge>
            </div>

            {isNative ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3">
                <div className="flex items-center gap-2">
                  <AlarmClock className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="text-[13px] font-medium">Alarmes exatos</span>
                </div>
                <Badge tone={exactAlarmMeta.tone}>{exactAlarmMeta.label}</Badge>
              </div>
            ) : null}

            {isNative ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3">
                <div className="flex items-center gap-2">
                  <BellRing className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="text-[13px] font-medium">Avisos agendados no sistema</span>
                </div>
                <span className="text-[13px] font-semibold tabular-nums">
                  {diagnostics ? diagnostics.pending : '—'}
                </span>
              </div>
            ) : null}

            {notificationError ? (
              <p
                role="status"
                className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] font-medium leading-relaxed text-danger"
              >
                {notificationError}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {permission !== 'granted' ? (
                <Button size="sm" onClick={() => void handleRequestPermission()}>
                  <BellRing className="size-4" aria-hidden="true" />
                  Permitir notificações
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => void testNotification()}>
                <Play className="size-4" aria-hidden="true" />
                Enviar teste
              </Button>
              {isNative ? (
                <Button size="sm" variant="outline" onClick={() => void handleExactAlarm()}>
                  <AlarmClock className="size-4" aria-hidden="true" />
                  Alarmes exatos
                </Button>
              ) : null}
            </div>

            <FieldHint>
              {isNative
                ? 'Alguns fabricantes (Xiaomi, Samsung) atrasam avisos com o app fechado. Permita alarmes exatos e retire o app da economia de bateria para melhorar a pontualidade.'
                : isDesktop
                  ? 'No desktop os lembretes continuam ativos enquanto o app estiver aberto — inclusive minimizado na bandeja do sistema.'
                  : 'No navegador, os lembretes só aparecem enquanto esta aba estiver aberta. No Android eles funcionam em segundo plano.'}
            </FieldHint>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="size-4 text-primary" aria-hidden="true" />
              Exportar dados
            </CardTitle>
            <CardDescription>
              Compartilhe o histórico com um profissional de saúde. {meals.length}{' '}
              {meals.length === 1 ? 'registro' : 'registros'}.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              disabled={meals.length === 0}
              onClick={() => void handleExport('csv')}
            >
              <FileSpreadsheet className="size-4" aria-hidden="true" />
              CSV
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={meals.length === 0}
              onClick={() => void handleExport('json')}
            >
              <FileDown className="size-4" aria-hidden="true" />
              JSON
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-4 text-primary" aria-hidden="true" />
              Seus dados
            </CardTitle>
            <CardDescription>
              {backend === 'sqlite'
                ? 'Armazenados em SQLite no seu celular, sem servidor e sem sincronização.'
                : isDesktop
                  ? 'Armazenados localmente neste computador, sem servidor e sem sincronização.'
                  : 'Armazenados localmente neste navegador (modo de desenvolvimento).'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full border-danger/30 text-danger hover:bg-danger-soft hover:text-danger"
              onClick={() => setConfirmOpen(true)}
              disabled={meals.length === 0}
            >
              <Trash className="size-4" aria-hidden="true" />
              Apagar todos os registros
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="size-4 text-primary" aria-hidden="true" />
              Sobre o aplicativo
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              O Registrador de Refeições ajuda pessoas com Diglofobia a manter uma rotina alimentar
              regular. Todo o processamento acontece no dispositivo, sem enviar dados para fora.
            </p>
            <p className="text-[12px] font-medium text-foreground">
              Este aplicativo não substitui orientação médica.
            </p>
            <p className="text-[11px] text-muted-foreground">Versão 0.1.0 · Android e desktop</p>
          </CardContent>
        </Card>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Apagar todos os registros?"
        description="Todo o histórico de refeições será removido do dispositivo. Esta ação não pode ser desfeita. Suas configurações serão mantidas."
        confirmLabel="Apagar tudo"
        destructive
        onConfirm={() => {
          void clearAllData().catch(() => toast('Não foi possível apagar os registros.', 'error'));
        }}
      />
    </div>
  );
}
