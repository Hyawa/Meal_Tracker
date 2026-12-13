import { cn } from '@/lib/utils';
import { BrandGlyph } from '@/components/brand-glyph';

export function BrandMark({
  className,
  size = 'default',
}: {
  className?: string;
  size?: 'default' | 'sm';
}) {
  return (
    <div
      className={cn(
        'grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20',
        size === 'default' ? 'size-11' : 'size-8 rounded-xl',
        className,
      )}
      aria-hidden="true"
    >
      <BrandGlyph className={size === 'default' ? 'size-6' : 'size-4'} />
    </div>
  );
}
