'use client';

import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';

export function Toaster({ theme }) {
  return <Sonner
    theme={theme}
    position="bottom-center"
    closeButton
    icons={{
      success: <CircleCheck className="size-4" />,
      info: <Info className="size-4" />,
      warning: <TriangleAlert className="size-4" />,
      error: <CircleAlert className="size-4" />,
      loading: <LoaderCircle className="size-4 animate-spin" />,
    }}
    style={{
      '--normal-bg': 'var(--popover)',
      '--normal-text': 'var(--popover-foreground)',
      '--normal-border': 'var(--border)',
      '--border-radius': 'var(--radius)',
    }}
    toastOptions={{
      classNames: { success: '[&_[data-icon]]:text-success', error: '[&_[data-icon]]:text-danger' },
    }}
  />;
}
