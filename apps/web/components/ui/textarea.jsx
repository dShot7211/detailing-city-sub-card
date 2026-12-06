import { cn } from '@/lib/utils';

export function Textarea({ className, ...props }) {
  return <textarea data-slot="textarea" className={cn(
    'min-h-20 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-base shadow-xs transition-colors placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 md:text-sm',
    className
  )} {...props} />;
}
