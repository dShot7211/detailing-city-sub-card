'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className, children, ...props }) {
  return <SelectPrimitive.Trigger data-slot="select-trigger" className={cn(
    'flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-base shadow-xs sm:h-10 sm:text-sm transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 data-placeholder:text-muted-foreground [&>[data-slot=select-value]]:truncate',
    className
  )} {...props}>
    <span data-slot="select-value" className="min-w-0">{children}</span>
    <SelectPrimitive.Icon asChild><ChevronDown className="size-4 shrink-0 text-muted-foreground" /></SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>;
}

export function SelectContent({ className, children, ...props }) {
  return <SelectPrimitive.Portal>
    <SelectPrimitive.Content data-slot="select-content" position="popper" align="start" sideOffset={5} className={cn(
      'relative z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) max-w-(--radix-select-content-available-width) overflow-hidden rounded-lg border border-border bg-[var(--popover)] text-[var(--popover-foreground)] shadow-lg',
      className
    )} {...props}>
      <SelectPrimitive.ScrollUpButton className="flex justify-center py-1"><ChevronUp className="size-4" /></SelectPrimitive.ScrollUpButton>
      <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
      <SelectPrimitive.ScrollDownButton className="flex justify-center py-1"><ChevronDown className="size-4" /></SelectPrimitive.ScrollDownButton>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>;
}

export function SelectItem({ className, children, ...props }) {
  return <SelectPrimitive.Item data-slot="select-item" className={cn(
    'relative flex min-h-11 cursor-pointer sm:min-h-8 select-none items-center rounded-md py-2 pr-8 pl-2.5 text-sm break-words outline-none focus:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50',
    className
  )} {...props}>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    <SelectPrimitive.ItemIndicator className="absolute right-2 inline-flex"><Check className="size-4" /></SelectPrimitive.ItemIndicator>
  </SelectPrimitive.Item>;
}
