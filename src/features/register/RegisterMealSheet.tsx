import { useEffect, useState } from 'react';
import { Check, Clock3, Plus } from 'lucide-react';
import { MEAL_META, MEAL_TYPES, suggestMealType, toDateInputValue, type Meal, type MealType } from '@/domain/meal';
import { formatTime, parseLocalIso, toLocalIso } from '@/lib/date';
import { cn } from '@/lib/utils';
import { useApp } from '@/app/AppProvider';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { MealIcon } from '@/features/register/meal-icon';

export interface RegisterMealSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meal?: Meal | null;
}

export function RegisterMealSheet({ open, onOpenChange, meal }: RegisterMealSheetProps) {
  const { registerMeal, updateMeal } = useApp();
  const { toast } = useToast();

  const [mealType, setMealType] = useState<MealType>('lunch');
  const [time, setTime] = useState('12:00');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const base = meal ? parseLocalIso(meal.consumedAt) : new Date();
    setMealType(meal?.mealType ?? suggestMealType(base));
    setTime(mealtimeValue(base));
    setNote(meal?.note ?? '');
    setError(null);
    setSaving(false);
  }, [meal, open]);

  const handleNow = () => {
    const current = new Date();
    setTime(mealtimeValue(current));
    if (!meal) setMealType(suggestMealType(current));
  };

  const handleSubmit = async () => {
    setError(null);
    const base = meal ? parseLocalIso(meal.consumedAt) : new Date();
    const [hours, minutes] = time.split(':').map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
      setError('Informe um horário válido.');
      return;
    }
    const consumedAt = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate(),
      hours,
      minutes,
      0,
      0,
    );
    if (consumedAt.getTime() > Date.now() + 60_000) {
      setError('O horário não pode estar no futuro.');
      return;
    }

    setSaving(true);
    try {
      if (meal) {
        await updateMeal({
          ...meal,
          consumedAt: toLocalIso(consumedAt),
          mealType,
          note: note.trim() ? note.trim() : null,
        });
        toast('Registro atualizado.', 'success');
      } else {
        await registerMeal({ mealType, at: consumedAt, note });
        toast('Refeição registrada. Próximo lembrete recalculado.', 'success');
      }
      onOpenChange(false);
    } catch (submitError) {
      console.error(submitError);
      setError('Não foi possível salvar o registro. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={meal ? 'Editar refeição' : 'Registrar refeição'}
      description={
        meal
          ? 'Ajuste o tipo, o horário ou a observação deste registro.'
          : 'Um toque para manter sua rotina em dia.'
      }
    >
      <div className="space-y-5 pb-1 pt-2">
        <div role="radiogroup" aria-label="Tipo de refeição" className="grid grid-cols-2 gap-2">
          {MEAL_TYPES.map((type) => {
            const selected = mealType === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setMealType(type)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all',
                  selected
                    ? 'border-primary bg-primary-soft/70 shadow-sm'
                    : 'border-border bg-card hover:border-primary/30 hover:bg-muted/60',
                )}
              >
                <MealIcon type={type} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">
                    {MEAL_META[type].shortLabel}
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {MEAL_META[type].description}
                  </span>
                </span>
                {selected ? <Check className="size-4 text-primary" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="meal-time">Horário</Label>
            <button
              type="button"
              onClick={handleNow}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold text-primary transition-colors hover:bg-primary-soft"
            >
              <Clock3 className="size-3.5" aria-hidden="true" />
              Agora
            </button>
          </div>
          <Input
            id="meal-time"
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="tabular-nums"
            required
          />
          <FieldHint>O próximo lembrete é calculado a partir deste horário.</FieldHint>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="meal-note">Observação (opcional)</Label>
            <span className="text-[11px] tabular-nums text-muted-foreground">{note.length}/280</span>
          </div>
          <Textarea
            id="meal-note"
            value={note}
            maxLength={280}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Como você se sentiu? O que comeu?"
          />
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
            {error}
          </p>
        ) : null}

        <Button
          size="lg"
          className="w-full"
          onClick={() => void handleSubmit()}
          disabled={saving}
        >
          {meal ? <Check className="size-5" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
          {saving ? 'Salvando…' : meal ? 'Salvar alterações' : 'Registrar refeição'}
        </Button>
      </div>
    </Sheet>
  );
}

function mealtimeValue(date: Date): string {
  return toDateInputValue(date).slice(11, 16) || formatTime(date);
}
