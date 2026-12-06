import { useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function ServiceDirectory({ services, failed, busy, onRetry, onEdit }) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = services?.filter(service => service.name.toLowerCase().includes(search));

  return <Card className="min-w-0">
    <div className="grid gap-2.5 border-b border-border px-3 py-3 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:px-5">
      <div className="relative w-full sm:max-w-sm">
        <Label htmlFor="service-search" className="sr-only">Search services</Label>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id="service-search" type="search" className="pl-9" value={query}
          onChange={event => setQuery(event.target.value)} placeholder="Search services..." />
      </div>
      <DialogTrigger asChild><Button disabled={busy}><Plus />Add service</Button></DialogTrigger>
    </div>
    <Table className="table-fixed sm:table-auto" aria-label="Services catalog">
      <TableHeader><TableRow className="hover:bg-transparent">
        <TableHead>Service name</TableHead>
        <TableHead className="w-24 text-right"><span className="sr-only">Actions</span></TableHead>
      </TableRow></TableHeader>
      <TableBody>
        {matches?.map(service => <TableRow key={service.id}>
          <TableCell className="wrap-anywhere font-medium">{service.name}</TableCell>
          <TableCell className="text-right">
            <Button size="sm" variant="ghost" disabled={busy} aria-haspopup="dialog"
              aria-label={'Edit ' + service.name} onClick={() => onEdit(service)}><Pencil />Edit</Button>
          </TableCell>
        </TableRow>)}
        {!matches?.length && <TableRow className="hover:bg-transparent">
          <TableCell colSpan={2} className="h-24 text-center text-muted-foreground">
            {failed ? <div className="flex flex-wrap items-center justify-center gap-3">
              Services could not be loaded.
              <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>
            </div> : services === null ? <span role="status">Loading services...</span> :
              search ? <span role="status">No services match your search.</span> : 'No services yet.'}
          </TableCell>
        </TableRow>}
      </TableBody>
    </Table>
  </Card>;
}
