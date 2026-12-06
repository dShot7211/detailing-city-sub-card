import { cn } from '@/lib/utils';

export function Table({ className, ...props }) {
  return <div data-slot="table-container" className="relative w-full overflow-x-auto">
    <table data-slot="table" className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>;
}

export function TableHeader({ className, ...props }) {
  return <thead data-slot="table-header" className={cn('bg-accent/50 [&_tr]:border-b', className)} {...props} />;
}

export function TableBody({ className, ...props }) {
  return <tbody data-slot="table-body" className={cn('[&_tr:last-child]:border-0', className)} {...props} />;
}

export function TableRow({ className, ...props }) {
  return <tr data-slot="table-row" className={cn('border-b border-border transition-colors hover:bg-accent/65 data-[state=selected]:bg-accent', className)} {...props} />;
}

export function TableHead({ className, ...props }) {
  return <th data-slot="table-head" scope="col" className={cn('h-11 px-4 text-left align-middle text-xs font-medium whitespace-nowrap text-muted-foreground sm:px-5 sm:text-sm', className)} {...props} />;
}

export function TableCell({ className, ...props }) {
  return <td data-slot="table-cell" className={cn('px-4 py-3 align-middle sm:px-5', className)} {...props} />;
}
