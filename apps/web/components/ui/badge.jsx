import { cn } from '@/lib/utils';

export function Badge({ className, ...props }) {
  return <span data-slot="badge" className={cn(
    'inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-accent px-2.5 py-1 text-xs font-medium',
    className
  )} {...props} />;
}
