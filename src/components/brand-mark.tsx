import { Utensils } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandMark({ className, size = 'default' }: { className?: string; size?: 'default' | 'sm' }) {
  return (
    <div
      className={cn(
        'grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20',
        size === 'default' ? 'size-11' : 'size-8 rounded-xl',
        className,
      )}
      aria-hidden="true"
    >
      <Utensils className={size === 'default' ? 'size-5' : 'size-4'} strokeWidth={2.2} />
    </div>
  );
}
