'use client';

import { Root } from '@radix-ui/react-label';
import { cn } from '@/lib/utils';

export function Label({ className, ...props }) {
  return <Root data-slot="label" className={cn('text-sm font-medium leading-none', className)} {...props} />;
}
