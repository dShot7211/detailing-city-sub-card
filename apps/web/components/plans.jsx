import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlanServices } from '@/components/plan-services';

export const KEEP_CURRENT_PLAN = 'keep-current';

const durationOptions = [
  [3, '3 months'],
  [6, '6 months'],
  [12, '1 year'],
];

const durations = Object.fromEntries(durationOptions);
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function PlanFields({ plan, loadServices, onExpired }) {
  return <div className="grid gap-4 sm:grid-cols-3">
    <div className="grid gap-2.5">
      <Label htmlFor="plan-name">Plan name</Label>
      <Input id="plan-name" name="name" defaultValue={plan.name} maxLength={100} required />
    </div>
    <div className="grid gap-2.5">
      <Label htmlFor="plan-duration">Duration</Label>
      <Select name="durationMonths" defaultValue={plan.durationMonths ? String(plan.durationMonths) : undefined} required>
        <SelectTrigger id="plan-duration"><SelectValue placeholder="Select duration" /></SelectTrigger>
        <SelectContent>
          {durationOptions.map(([value, label]) => <SelectItem key={value} value={String(value)}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    <div className="grid gap-2.5">
      <Label htmlFor="plan-price">Price (INR)</Label>
      <Input id="plan-price" name="price" type="text" inputMode="decimal" maxLength={10}
        defaultValue={plan.pricePaise === undefined ? '' : (plan.pricePaise / 100).toFixed(2)} required />
    </div>
    <PlanServices plan={plan} loadServices={loadServices} onExpired={onExpired} />
  </div>;
}

export function PlanList({ plans, busy, onEdit }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {plans.map(plan => {
      const fixed = plan.serviceEntries.filter(entry => entry.kind === 'FIXED');
      const choices = plan.serviceEntries.filter(entry => entry.kind === 'CHOICE');
      return <Card key={plan.id} className="min-w-0">
      <CardHeader>
        <h2 className="break-words text-lg font-semibold tracking-tight">{plan.name}</h2>
        <p className="text-sm text-muted-foreground">{durations[plan.durationMonths]}</p>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-2xl font-semibold tracking-tight">{currency.format(plan.pricePaise / 100)}</p>
        {!!(fixed.length || plan.benefits.length) && <div className="grid gap-1.5">
          <h3 className="text-sm font-medium">{fixed.length ? 'Fixed services' : 'Benefits'}</h3>
          <ul className="list-disc space-y-1 break-words pl-5 text-sm">
            {fixed.map(entry => <li key={entry.serviceId}>{entry.quantity} &times; {entry.service.name}</li>)}
            {plan.benefits.map((benefit, index) => <li key={index}>{benefit}</li>)}
          </ul>
        </div>}
        {!!choices.length && <div className="grid gap-1.5">
          <h3 className="text-sm font-medium">Choose one</h3>
          <ul className="list-disc space-y-1 break-words pl-5 text-sm">
            {choices.map(entry => <li key={entry.serviceId}>{entry.quantity} &times; {entry.service.name}</li>)}
          </ul>
        </div>}
        <Button size="sm" variant="outline" className="w-full sm:w-fit" disabled={busy} onClick={() => onEdit(plan)}>Edit plan</Button>
      </CardContent>
      </Card>;
    })}
  </div>;
}

export function CardPlanField({ card, loadPlans, onExpired }) {
  const existing = card.planId;
  const legacy = card.id && !existing;
  const [planId, setPlanId] = useState(existing || (legacy ? KEEP_CURRENT_PLAN : ''));
  const [plans, setPlans] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadPlans().then(result => {
      if (current) setPlans(result);
    }).catch(error => {
      if (!current) return;
      if (error.status === 401) onExpired();
      else {
        toast.error(error.message, { id: 'card-plans-load' });
        setFailed(true);
      }
    });
    return () => { current = false; };
  }, [attempt, loadPlans, onExpired]);

  return <div className="grid gap-2.5">
    <Label htmlFor="card-plan">Subscription plan</Label>
    <Select name="planId" value={planId} onValueChange={setPlanId} required>
      <SelectTrigger id="card-plan" aria-describedby="card-plan-help"><SelectValue placeholder="Select a plan" /></SelectTrigger>
      <SelectContent>
        {legacy && <SelectItem value={KEEP_CURRENT_PLAN}>Keep current plan: {card.plan}</SelectItem>}
        {existing && !plans?.some(plan => plan.id === existing) && <SelectItem value={existing}>{card.plan}</SelectItem>}
        {plans?.map(plan => <SelectItem key={plan.id} value={plan.id}>
          {plan.name} / {durations[plan.durationMonths]} / {currency.format(plan.pricePaise / 100)}
        </SelectItem>)}
      </SelectContent>
    </Select>
    <p id="card-plan-help" className="text-sm text-muted-foreground">
      {failed ? 'Plans could not be loaded.' : plans === null ? 'Loading plans...' : !plans.length ? 'Create a plan in the Plans section first.' : 'Validity is set automatically from the plan duration.'}
    </p>
    {failed && <Button size="sm" variant="outline" className="w-fit" type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Retry plans</Button>}
  </div>;
}
