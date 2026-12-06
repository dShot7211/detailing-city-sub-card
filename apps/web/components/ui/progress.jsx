'use client';

import { Progress as Primitive } from 'radix-ui';
import { cn } from '@/lib/utils';

export function Progress({ value, max = 100, className, indicatorClassName, ...props }) {
  return <Primitive.Root data-slot="progress" value={value} max={max}
    className={cn('relative h-2 w-full overflow-hidden rounded-full bg-primary/20', className)} {...props}>
    <Primitive.Indicator data-slot="progress-indicator" className={cn('h-full bg-primary', indicatorClassName)}
      style={{ width: value / max * 100 + '%' }} />
  </Primitive.Root>;
}
