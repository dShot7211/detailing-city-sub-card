import { cn } from '@/lib/utils';

export function Card({ className, ...props }) {
  return <div data-slot="card" className={cn('rounded-xl border border-border bg-card text-card-foreground shadow-sm', className)} {...props} />;
}

export function CardHeader({ className, ...props }) {
  return <div data-slot="card-header" className={cn('grid gap-1.5 px-6 pt-6', className)} {...props} />;
}

export function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn('p-6', className)} {...props} />;
}
