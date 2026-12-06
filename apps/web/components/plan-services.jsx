'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

const serviceGroups = [
  { kind: 'FIXED', title: 'Fixed services', label: 'Service', action: 'Add service', description: 'The customer receives every fixed service at the quantity set below.' },
  { kind: 'CHOICE', title: 'Choose one', label: 'Option', action: 'Add option', description: 'Add at least two alternatives. The customer receives the quantity of the option they choose.' },
];

export function PlanServices({ plan, loadServices, onExpired }) {
  const [catalog, setCatalog] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState(() => (plan.serviceEntries || []).map((entry, key) => ({ ...entry, key })));
  const nextKey = useRef(rows.length);
  const available = catalog?.some(service => !rows.some(row => row.serviceId === service.id));

  useEffect(() => {
    let current = true;
    loadServices().then(services => {
      if (current) setCatalog(services);
    }).catch(error => {
      if (!current) return;
      if (error.status === 401) onExpired();
      else {
        setFailed(true);
        toast.error(error.message, { id: 'plan-services-load' });
      }
    });
    return () => { current = false; };
  }, [attempt, loadServices, onExpired]);

  function addRow(kind) {
    const key = nextKey.current++;
    setRows(current => [...current, { key, serviceId: '', quantity: 1, kind }]);
  }

  function selectService(key, serviceId) {
    setRows(current => current.map(row => row.key === key ? { ...row, serviceId } : row));
  }

  return <section className="grid min-w-0 gap-4 sm:col-span-3" aria-labelledby="plan-services-heading">
    <Separator />
    <h3 id="plan-services-heading" className="text-sm font-semibold">Included services</h3>
    {failed ? (
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        Services could not be loaded.
        <Button variant="outline" size="sm" type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Retry</Button>
      </div>
    ) : catalog === null ? (
      <p role="status" className="text-sm text-muted-foreground">Loading services...</p>
    ) : catalog.length === 0 ? (
      <p className="text-sm text-muted-foreground">Add a service in the Services section first.</p>
    ) : null}
    {serviceGroups.map(group => {
      const groupRows = rows.filter(row => row.kind === group.kind);
      const fixed = group.kind === 'FIXED';
      return <section key={group.kind} aria-labelledby={'service-group-' + group.kind} className="grid min-w-0 gap-3 rounded-lg border border-border p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h4 id={'service-group-' + group.kind} className="text-sm font-medium">{group.title}</h4>
            <p className="text-sm text-muted-foreground">{group.description}</p>
          </div>
          <Button variant="outline" size="sm" type="button" onClick={() => addRow(group.kind)}
            disabled={!available || rows.length >= 30 || rows.some(row => !row.serviceId)}>
            <Plus />{group.action}
          </Button>
        </div>
        {groupRows.map((row, index) => (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto] sm:gap-3" key={row.key}>
            <input type="hidden" name="kind" value={row.kind} />
            <div className="col-span-2 grid min-w-0 gap-2 sm:col-span-1">
              <Label htmlFor={'included-service-' + row.key}>{group.label}<span className="sr-only"> {index + 1}</span></Label>
              <Select name="serviceId" value={row.serviceId} onValueChange={serviceId => selectService(row.key, serviceId)} required>
                <SelectTrigger id={'included-service-' + row.key}><SelectValue placeholder="Select service" /></SelectTrigger>
                <SelectContent>
                  {row.serviceId && row.service && !catalog?.some(service => service.id === row.serviceId) &&
                    <SelectItem value={row.serviceId}>{row.service.name}</SelectItem>}
                  {catalog?.filter(service => service.id === row.serviceId || !rows.some(other => other.serviceId === service.id))
                    .map(service => <SelectItem key={service.id} value={service.id}>{service.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={'service-quantity-' + row.key}>Quantity<span className="sr-only">{fixed ? ' ' : ' for option '}{index + 1}</span></Label>
              <Input id={'service-quantity-' + row.key} name="quantity" type="number" inputMode="numeric"
                min={1} max={999} step={1} defaultValue={row.quantity} required />
            </div>
            <Button variant="ghost" size="icon" type="button" className="mb-0.5 text-muted-foreground"
              aria-label={'Remove ' + group.label.toLowerCase() + ' ' + (index + 1)}
              onClick={() => setRows(current => current.filter(entry => entry.key !== row.key))}>
              <Trash2 />
            </Button>
          </div>
        ))}
      </section>;
    })}
    {!!plan.benefits?.length && <div className="grid gap-2 text-sm text-muted-foreground">
      <p>Adding services replaces these previous benefits when you save.</p>
      <ul className="list-disc space-y-1 pl-5">
        {plan.benefits.map((benefit, index) => <li key={index}>{benefit}</li>)}
      </ul>
    </div>}
  </section>;
}
