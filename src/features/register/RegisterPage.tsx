import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  BellOff,
  BellRing,
  ClipboardList,
  Pencil,
  Plus,
  Settings2,
  Trash,
} from 'lucide-react';
import { useApp } from '@/app/AppProvider';
import { MEAL_META, type Meal } from '@/domain/meal';
import { classifyDay, DAY_STATUS_META } from '@/domain/metrics';
import { formatDateLong, formatTime, greeting } from '@/lib/date';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ProgressRing } from '@/components/ui/progress-ring';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/page-header';
import { BrandMark } from '@/components/brand-mark';
import { MealIcon } from '@/features/register/meal-icon';
import { RegisterMealSheet } from '@/features/register/RegisterMealSheet';
import { STATUS_STYLES } from '@/features/shared/status';

export function RegisterPage() {
  const {
    now,
    todayMeals,
    settings,
    nextReminder,
    pendingSlots,
    permission,
    notificationError,
    requestPermission,
    deleteMeal,
  } = useApp();
  const { toast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Meal | null>(null);

  const count = todayMeals.length;
  const status = classifyDay(count, settings);
  const style = STATUS_STYLES[status];
  const remainingToMin = Math.max(0, settings.minMealsPerDay - count);
  const remainingToRecommended = Math.max(0, settings.recommendedMealsPerDay - count);

  const hint = useMemo(() => {
    if (count === 0) return 'Registre a primeira refeição para iniciar os lembretes de hoje.';
    if (status === 'insufficient') {
      return remainingToMin === 1
        ? `Falta 1 refeição para atingir o mínimo de ${settings.minMealsPerDay}.`
        : `Faltam ${remainingToMin} refeições para atingir o mínimo de ${settings.minMealsPerDay}.`;
    }
    if (status === 'minimum') {
      return remainingToRecommended === 1
        ? `Falta 1 refeição para chegar ao ideal de ${settings.recommendedMealsPerDay}.`
        : `Faltam ${remainingToRecommended} refeições para chegar ao ideal de ${settings.recommendedMealsPerDay}.`;
    }
    if (status === 'ideal') return 'Você atingiu o recomendado hoje. Continue assim.';
    return 'Você passou do recomendado hoje. Sem culpa: siga ouvindo seu corpo.';
  }, [
    count,
    remainingToMin,
    remainingToRecommended,
    settings.minMealsPerDay,
    settings.recommendedMealsPerDay,
    status,
  ]);

  const openNewMeal = () => {
    setEditingMeal(null);
    setSheetOpen(true);
  };

  const openEditMeal = (meal: Meal) => {
    setEditingMeal(meal);
    setSheetOpen(true);
  };

  const reminder = useMemo(() => {
    if (!settings.notificationsEnabled) {
      return {
        icon: BellOff,
        tone: 'bg-muted text-muted-foreground',
        title: 'Lembretes desligados',
        description: 'Ative os avisos em Ajustes para receber a hora das refeições.',
      };
    }
    if (permission === 'denied') {
      return {
        icon: BellOff,
        tone: 'bg-danger-soft text-danger',
        title: 'Notificações bloqueadas',
        description: 'Permita notificações nos ajustes do celular para receber os lembretes.',
      };
    }
    if (todayMeals.length === 0) {
      return {
        icon: BellRing,
        tone: 'bg-muted text-muted-foreground',
        title: 'Aguardando a primeira refeição',
        description: 'Os lembretes começam depois que você registra a primeira refeição do dia.',
      };
    }
    if (notificationError) {
      return {
        icon: BellOff,
        tone: 'bg-danger-soft text-danger',
        title: 'Não foi possível agendar os lembretes',
        description: notificationError,
      };
    }
    if (nextReminder) {
      return {
        icon: BellRing,
        tone: 'bg-primary-soft text-primary',
        title: `Próximo lembrete às ${formatTime(nextReminder)}`,
        description: `Em ${formatDistanceToNow(nextReminder, { locale: ptBR })} · avisos até ${formatTime(
          pendingSlots[pendingSlots.length - 1] ?? nextReminder,
        )}.`,
      };
    }
    return {
      icon: BellOff,
      tone: 'bg-muted text-muted-foreground',
      title: 'Sem lembretes pendentes hoje',
      description: 'Nenhum aviso cruza a meia-noite. Amanhã recomeça com a primeira refeição.',
    };
  }, [
    nextReminder,
    pendingSlots,
    permission,
    notificationError,
    settings.notificationsEnabled,
    todayMeals.length,
  ]);

  const ReminderIcon = reminder.icon;

  const handleRequestPermission = async () => {
    const next = await requestPermission();
    if (next === 'granted') {
      toast('Notificações permitidas. Vamos avisar na hora das refeições.', 'success');
    } else {
      toast('Permissão não concedida. Ative as notificações nos ajustes do celular.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={formatDateLong(now)}
        title={`${greeting(now)}`}
        subtitle="Como está sua rotina hoje?"
        action={<BrandMark />}
      />

      <section className="px-5">
        <Card className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-16 size-44 rounded-full bg-primary-soft/70 blur-2xl"
          />
          <div className="relative flex flex-col items-center gap-3 px-5 pb-5 pt-6 text-center">
            <ProgressRing
              value={count}
              max={Math.max(settings.recommendedMealsPerDay, 1)}
              toneClassName={style.ring}
              label={`${count} de ${settings.recommendedMealsPerDay} refeições`}
            >
              <div className="flex flex-col items-center">
                <div className="flex items-baseline gap-0.5">
                  <span className="text-[34px] font-semibold leading-none tabular-nums">{count}</span>
                  <span className="text-sm font-medium text-muted-foreground">
                    /{settings.recommendedMealsPerDay}
                  </span>
                </div>
                <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  refeições
                </span>
              </div>
            </ProgressRing>

            <Badge tone={style.badge} className="px-3 py-1 text-[12px]">
              {DAY_STATUS_META[status].label}
            </Badge>
            <p className="max-w-[32ch] text-[13px] leading-relaxed text-muted-foreground">{hint}</p>

            <Button size="lg" className="mt-1 w-full" onClick={openNewMeal}>
              <Plus className="size-5" aria-hidden="true" />
              Registrar refeição
            </Button>
          </div>
        </Card>
      </section>

      <section className="px-5">
        <Card className="flex items-start gap-3 p-4">
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', reminder.tone)}>
            <ReminderIcon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-foreground">{reminder.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {reminder.description}
            </p>
            {settings.notificationsEnabled &&
            permission !== 'granted' &&
            permission !== 'unsupported' ? (
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={() => void handleRequestPermission()}
              >
                <BellRing className="size-4" aria-hidden="true" />
                Permitir notificações
              </Button>
            ) : null}
            {settings.notificationsEnabled && pendingSlots.length > 1 ? (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Próximos horários">
                {pendingSlots.slice(0, 5).map((slot) => (
                  <span
                    key={slot.toISOString()}
                    className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground"
                  >
                    {formatTime(slot)}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <Link
            to="/ajustes"
            aria-label="Ajustar lembretes"
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Settings2 className="size-4" aria-hidden="true" />
          </Link>
        </Card>
      </section>

      <section className="px-5">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-foreground">Linha do tempo de hoje</h2>
          <span className="text-xs tabular-nums text-muted-foreground">
            {count} {count === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {todayMeals.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Nenhuma refeição registrada"
            description="Seu dia começa com o primeiro registro. Toque em “Registrar refeição”."
            action={
              <Button size="sm" variant="outline" onClick={openNewMeal}>
                <Plus className="size-4" aria-hidden="true" />
                Registrar
              </Button>
            }
          />
        ) : (
          <Card className="divide-y divide-border/70 overflow-hidden p-0">
            {todayMeals.map((meal) => (
              <div key={meal.id} className="flex items-center gap-3 px-3.5 py-3">
                <span className="w-11 shrink-0 text-right text-[13px] font-semibold tabular-nums text-muted-foreground">
                  {formatTime(meal.consumedAt)}
                </span>
                <MealIcon type={meal.mealType} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium leading-tight">
                    {MEAL_META[meal.mealType].label}
                  </p>
                  <p className={cn('truncate text-xs text-muted-foreground', !meal.note && 'italic')}>
                    {meal.note ?? 'Sem observação'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEditMeal(meal)}
                  aria-label={`Editar ${MEAL_META[meal.mealType].label} das ${formatTime(meal.consumedAt)}`}
                  className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(meal)}
                  aria-label={`Excluir ${MEAL_META[meal.mealType].label} das ${formatTime(meal.consumedAt)}`}
                  className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  <Trash className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </Card>
        )}
      </section>

      <p className="px-6 pb-1 text-center text-[11px] leading-relaxed text-muted-foreground">
        Mínimo de {settings.minMealsPerDay} e ideal de {settings.recommendedMealsPerDay} refeições por
        dia, segundo seus ajustes.
      </p>

      <RegisterMealSheet open={sheetOpen} onOpenChange={setSheetOpen} meal={editingMeal} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Excluir este registro?"
        description={
          deleteTarget
            ? `${MEAL_META[deleteTarget.mealType].label} das ${formatTime(deleteTarget.consumedAt)}. Os lembretes serão recalculados.`
            : undefined
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          void deleteMeal(deleteTarget.id)
            .then(() => toast('Registro excluído.', 'success'))
            .catch(() => toast('Não foi possível excluir o registro.', 'error'));
        }}
      />
    </div>
  );
}
