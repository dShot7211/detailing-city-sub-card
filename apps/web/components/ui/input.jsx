import { cn } from '@/lib/utils';

export function Input({ className, type, ...props }) {
  return <input type={type} data-slot="input" className={cn(
    'h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-base shadow-xs transition-colors placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 read-only:text-muted-foreground sm:h-10 md:text-sm',
    className
  )} {...props} />;
}
