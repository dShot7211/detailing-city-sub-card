'use client';

import { useState } from 'react';
import { CardPlanField } from '@/components/plans';
import { Button } from '@/components/ui/button';
import { DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function CardEditor({ card, busy, onSave, loadPlans, onExpired }) {
  return <DialogContent>
    <DialogHeader>
      <DialogTitle>{card.id ? 'Edit subscription card' : 'New subscription card'}</DialogTitle>
      <DialogDescription>Enter the customer details and select a subscription plan.</DialogDescription>
    </DialogHeader>
    <form className="grid gap-6" onSubmit={onSave}>
      <CardFields card={card} loadPlans={loadPlans} onExpired={onExpired} />
      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline" disabled={busy}>Close</Button></DialogClose>
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : card.id ? 'Save changes' : 'Create card'}</Button>
      </DialogFooter>
    </form>
  </DialogContent>;
}

export function CardFields({ card, loadPlans, onExpired }) {
  const [mobile, setMobile] = useState(card.customerMobile);
  return <div className="grid items-start gap-4 sm:grid-cols-2">
    <div className="grid gap-2.5">
      <Label htmlFor="card-customer-name">Customer name</Label>
      <Input id="card-customer-name" name="customerName" defaultValue={card.customerName} maxLength={100} required />
    </div>
    <div className="grid gap-2.5">
      <Label htmlFor="card-customer-mobile">Customer mobile</Label>
      <Input id="card-customer-mobile" name="customerMobile" type="tel" inputMode="numeric"
        value={mobile} onChange={event => setMobile(event.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
        pattern="[0-9]{10}" title="Enter a 10-digit mobile number." placeholder="10-digit mobile number" required />
    </div>
    <div className="min-w-0 sm:col-span-2">
      <CardPlanField card={card} loadPlans={loadPlans} onExpired={onExpired} />
    </div>
  </div>;
}
