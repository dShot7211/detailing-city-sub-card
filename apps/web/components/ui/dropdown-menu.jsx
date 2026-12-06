'use client';

import * as Primitive from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export const DropdownMenu = Primitive.Root;
export const DropdownMenuTrigger = Primitive.Trigger;

export function DropdownMenuContent({ className, sideOffset = 5, ...props }) {
  return <Primitive.Portal>
    <Primitive.Content data-slot="dropdown-menu-content" sideOffset={sideOffset} className={cn(
      'z-50 min-w-44 rounded-lg border border-border bg-[var(--popover)] p-1 text-[var(--popover-foreground)] shadow-lg',
      className
    )} {...props} />
  </Primitive.Portal>;
}

export function DropdownMenuItem({ className, ...props }) {
  return <Primitive.Item data-slot="dropdown-menu-item" className={cn(
    'flex min-h-11 cursor-pointer sm:min-h-8 items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none select-none focus:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:size-4',
    className
  )} {...props} />;
}
