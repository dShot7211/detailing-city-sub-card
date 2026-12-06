'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Ellipsis, Pencil, Plus, Search, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cardDate, cardStatus } from '@/lib/card-display';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const pageSize = 10;
const statusColors = {
  Active: 'bg-success/10 text-success',
  Scheduled: 'bg-primary/15 text-foreground',
  Expired: 'bg-accent text-muted-foreground',
  Cancelled: 'bg-danger/10 text-danger',
};

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase();
}

export function CardDirectory({ loadCards, revision, onExpired, onEdit, onCancel, busy }) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({ q: '', page: 1 });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const trimmed = query.trim();
  const { q, page } = filters;
  const key = JSON.stringify([q, page, revision, attempt]);
  const latest = result?.key === key ? result : null;
  const pending = trimmed !== q || !latest;
  const data = !pending ? latest.data : null;

  useEffect(() => {
    if (trimmed === q) return;
    const timer = setTimeout(() => setFilters({ q: trimmed, page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [trimmed, q]);

  useEffect(() => {
    const controller = new AbortController();
    loadCards({ q, page, pageSize }, controller.signal).then(items => {
      if (!controller.signal.aborted) setResult({ key, data: items });
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 401) onExpired();
      else {
        setResult({ key, failed: true });
        toast.error(error.message, { id: 'cards-load' });
      }
    });
    return () => controller.abort();
  }, [key, q, page, loadCards, onExpired]);

  const empty = pending ? <span role="status">Loading cards...</span> : latest.failed ? (
    <div className="flex flex-wrap items-center justify-center gap-3">
      Cards could not be loaded.
      <Button size="sm" variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>
    </div>
  ) : q ? 'No customers match your search.' : 'No subscription cards yet.';

  return <Card className="min-w-0">
    <div className="grid gap-2.5 border-b border-border px-3 py-3 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:px-5">
      <div className="relative w-full sm:max-w-sm">
        <Label htmlFor="card-search" className="sr-only">Search by customer name or mobile</Label>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id="card-search" type="search" className="pl-9" value={query} maxLength={100}
          onChange={event => setQuery(event.target.value)} placeholder="Search name or mobile" />
      </div>
      <DialogTrigger asChild><Button disabled={busy}><Plus />New card</Button></DialogTrigger>
    </div>
    <div className="lg:hidden" aria-busy={pending}>
      {data?.items.length ? <ul aria-label="Customer subscription cards" className="divide-y divide-border">
        {data.items.map(card => <MobileCardRow key={card.id} card={card} busy={busy} onEdit={onEdit} onCancel={onCancel} />)}
      </ul> : <div className="px-3 py-8 text-center text-sm text-muted-foreground">{empty}</div>}
    </div>
    <div className="hidden lg:block" aria-busy={pending}>
      <Table aria-label="Customer subscription cards">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[31%]">Customer</TableHead>
            <TableHead>Plan</TableHead>
            <TableHead>Validity</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-16 text-right"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.items.length ? data.items.map(card => (
            <CustomerRow key={card.id} card={card} busy={busy} onEdit={onEdit} onCancel={onCancel} />
          )) : <TableRow className="hover:bg-transparent">
            <TableCell colSpan={5} className="h-28 text-center text-muted-foreground">
              {empty}
            </TableCell>
          </TableRow>}
        </TableBody>
      </Table>
    </div>
    {data && <DirectoryPagination data={data} onPage={number => setFilters({ q, page: number })} />}
  </Card>;
}

function CustomerIdentity({ card, onEdit, className }) {
  return <button type="button" className={cn('flex min-w-0 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-ring', className)}
    aria-haspopup="dialog" data-card-id={card.id} onClick={event => { event.stopPropagation(); onEdit(card); }}>
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/18 text-xs font-semibold text-foreground">{initials(card.customerName)}</span>
    <span className="min-w-0">
      <span className="block wrap-anywhere font-semibold hover:underline">{card.customerName}</span>
      <span className="mt-0.5 block text-xs text-muted-foreground">{card.customerMobile}</span>
    </span>
  </button>;
}

function CardStatus({ card }) {
  const status = cardStatus(card);
  return <Badge className={statusColors[status]}>
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{status}
  </Badge>;
}

function CardActions({ card, busy, onEdit, onCancel }) {
  if (card.cancelledAt) return null;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" disabled={busy} aria-label={'Actions for ' + card.customerName}><Ellipsis /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem onSelect={() => onEdit(card)}><Pencil />View and edit</DropdownMenuItem>
      <DropdownMenuItem className="text-danger" onSelect={() => onCancel(card)}><XCircle />Cancel subscription</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

function MobileCardRow({ card, busy, onEdit, onCancel }) {
  return <li className="grid min-w-0 cursor-pointer gap-2 px-3 py-3 sm:px-5" onClick={() => onEdit(card)}>
    <div className="flex min-w-0 items-start justify-between gap-2">
      <CustomerIdentity card={card} onEdit={onEdit} className="min-h-11 flex-1" />
      <div onClick={event => event.stopPropagation()}>
        <CardActions card={card} busy={busy} onEdit={onEdit} onCancel={onCancel} />
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <p className="min-w-0 flex-1 basis-40 wrap-anywhere text-sm font-medium">{card.plan}</p>
      <CardStatus card={card} />
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">{cardDate(card.startsOn)} &ndash; {cardDate(card.endsOn)}</p>
  </li>;
}

function CustomerRow({ card, busy, onEdit, onCancel }) {
  return <TableRow className="cursor-pointer" onClick={() => onEdit(card)}>
    <TableCell><CustomerIdentity card={card} onEdit={onEdit} /></TableCell>
    <TableCell>{card.plan}</TableCell>
    <TableCell className="whitespace-nowrap">
      {cardDate(card.startsOn)}
      <span className="block text-xs text-muted-foreground">to {cardDate(card.endsOn)}</span>
    </TableCell>
    <TableCell><CardStatus card={card} /></TableCell>
    <TableCell className="text-right" onClick={event => event.stopPropagation()}>
      <CardActions card={card} busy={busy} onEdit={onEdit} onCancel={onCancel} />
    </TableCell>
  </TableRow>;
}

function DirectoryPagination({ data, onPage }) {
  const { page, pageCount, pageSize, total } = data;
  const firstItem = (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);
  const numbers = Array.from(new Set([1, page - 1, page, page + 1, pageCount]))
    .filter(number => number >= 1 && number <= pageCount).sort((a, b) => a - b);

  return <div className="grid gap-2 border-t border-border px-3 py-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-5">
    <p className="text-sm text-muted-foreground" role="status">
      {total ? 'Showing ' + firstItem + '–' + lastItem + ' of ' + total : 'Showing 0 cards'}
    </p>
    {pageCount > 1 && <nav className="flex items-center justify-between gap-1 sm:flex-wrap" aria-label="Subscription card pagination">
      <Button size="icon" variant="outline" aria-label="Previous page" disabled={page === 1} onClick={() => onPage(page - 1)}><ChevronLeft /></Button>
      <span className="text-sm sm:hidden" aria-current="page">Page {page} of {pageCount}</span>
      {numbers.map((number, index) => <span key={number} className="hidden items-center gap-1 sm:flex">
        {index > 0 && number - numbers[index - 1] > 1 && <span className="px-1 text-muted-foreground" aria-hidden="true">...</span>}
        <Button size="icon" variant={number === page ? 'default' : 'ghost'} aria-label={'Page ' + number}
          aria-current={number === page ? 'page' : undefined} onClick={() => { if (number !== page) onPage(number); }}>{number}</Button>
      </span>)}
      <Button size="icon" variant="outline" aria-label="Next page" disabled={page === pageCount} onClick={() => onPage(page + 1)}><ChevronRight /></Button>
    </nav>}
  </div>;
}
