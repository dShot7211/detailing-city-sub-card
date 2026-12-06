'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({ className, ...props }) {
  return <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-40 bg-black/65" />
    <DialogPrimitive.Content data-slot="dialog-content" className={cn(
      'fixed inset-x-0 bottom-0 z-50 grid max-h-[calc(100dvh-1rem)] w-full gap-5 overflow-y-auto overscroll-contain rounded-t-xl border border-border bg-card px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground shadow-xl sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:p-6',
      className
    )} {...props} />
  </DialogPrimitive.Portal>;
}

export function DialogHeader({ className, ...props }) {
  return <div data-slot="dialog-header" className={cn('grid gap-1.5', className)} {...props} />;
}

export function DialogTitle({ className, ...props }) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn('text-lg font-semibold tracking-tight', className)} {...props} />;
}

export function DialogDescription({ className, ...props }) {
  return <DialogPrimitive.Description data-slot="dialog-description" className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

export function DialogFooter({ className, ...props }) {
  return <div data-slot="dialog-footer" className={cn('grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end', className)} {...props} />;
}
