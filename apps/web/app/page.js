'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CreditCard, Eye, EyeOff, ListChecks, LogOut, Moon, Plus, Sun, Users, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Toaster } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { KEEP_CURRENT_PLAN, PlanFields, PlanList } from '@/components/plans';
import { CardEditor } from '@/components/card-editor';
import { CardPanel } from '@/components/card-panel';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ServiceDirectory } from '@/components/service-directory';
import { Separator } from '@/components/ui/separator';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarHeader,
  SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from '@/components/ui/sidebar';
import { CardDirectory } from '@/components/card-directory';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const emptyCard = { customerName: '', customerMobile: '' };
const sectionTitles = { cards: 'Subscription cards', plans: 'Plans', services: 'Services', users: 'Admins' };
async function request(path, method = 'GET', body, signal) {
  const response = await fetch('/api/' + path, {
    method,
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Portal-Request': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.message), { status: response.status });
  return data;
}

const loadPlans = () => request('plans');
const loadServices = () => request('services');
const loadCards = (filters, signal) => request('cards?' + new URLSearchParams(filters), 'GET', undefined, signal);

function Brand({ className }) {
  return <div className={cn('flex items-center gap-3', className)}>
    <span aria-hidden="true" className="grid size-10 place-items-center rounded-lg border border-primary/35 bg-zinc-950 text-sm font-bold italic tracking-tight text-primary">DC</span>
    <span className="text-sm font-semibold tracking-tight">The Detailing City</span>
  </div>;
}

function Field({ id, label, ...props }) {
  return <div className="grid gap-2.5">
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} {...props} />
  </div>;
}

function PasswordField({ id, label, ...props }) {
  const [visible, setVisible] = useState(false);
  const action = visible ? 'Hide password' : 'Show password';
  return <div className="grid gap-2.5">
    <Label htmlFor={id}>{label}</Label>
    <div className="relative">
      <Input id={id} name="password" type={visible ? 'text' : 'password'} className="pr-12"
        autoCapitalize="none" spellCheck={false} data-password-input {...props} />
      <Button type="button" variant="ghost" size="icon" className="absolute inset-y-0 right-0 h-full"
        aria-label={action} aria-controls={id} title={action} onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  </div>;
}

export default function Portal() {
  const [user, setUser] = useState(undefined);
  const [theme, setTheme] = useState('dark');
  const [busy, setBusy] = useState(false);
  const endSession = useCallback(() => setUser(null), []);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || 'dark');
    let current = true;
    request('me').then(profile => {
      if (current) setUser(profile);
    }).catch(err => {
      if (!current) return;
      setUser(null);
      if (err.status !== 401) toast.error(err.message, { id: 'session-check' });
    });
    return () => { current = false; };
  }, []);

  function switchTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tdc_theme', next); } catch {}
    setTheme(next);
  }

  async function login(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      await request('login', 'POST', input);
      setUser(await request('me'));
      toast.success('Signed in.');
    } catch (err) {
      toast.error(err.message, { id: 'sign-in' });
    } finally {
      setBusy(false);
    }
  }

  const themeLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  const themeButton = <Button variant="outline" size="icon" type="button" onClick={switchTheme} aria-label={themeLabel} title={themeLabel}>
    {theme === 'dark' ? <Sun /> : <Moon />}
  </Button>;

  return <>
    <Toaster theme={theme} />
    {user === undefined ? (
      <main className="grid min-h-svh place-items-center text-sm text-muted-foreground" role="status">Opening subscription portal...</main>
    ) : user ? (
      <Dashboard user={user} themeButton={themeButton} endSession={endSession} />
    ) : (
      <main className="relative grid min-h-svh place-items-center px-4 pt-20 pb-8 sm:py-20">
        <div className="absolute top-4 right-4 sm:top-7 sm:right-7">{themeButton}</div>
        <Card className="w-full max-w-[420px] shadow-lg shadow-black/5 dark:shadow-black/30">
          <CardHeader className="px-5 pt-7 sm:px-9 sm:pt-8">
            <Brand className="mb-5" />
            <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">Manage your customer subscription cards.</p>
          </CardHeader>
          <CardContent className="px-5 pt-6 pb-7 sm:px-9 sm:pt-7 sm:pb-8">
            <form className="grid gap-5" onSubmit={login}>
              <Field id="mobile" label="Mobile number" name="mobile" type="tel" inputMode="numeric" pattern="[0-9]{10}" autoComplete="username" placeholder="Enter your mobile number" required />
              <PasswordField id="password" label="Password" autoComplete="current-password" maxLength={128} required />
              <Button size="lg" className="mt-1 w-full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</Button>
            </form>
          </CardContent>
        </Card>
      </main>
    )}
  </>;
}

function Dashboard({ user, themeButton, endSession }) {
  const [tab, setTab] = useState('cards');
  const [records, setRecords] = useState(null);
  const [editing, setEditing] = useState(null);
  const [viewedCard, setViewedCard] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const inlineEditor = useRef(null);

  useEffect(() => {
    if (editing && (tab === 'plans' || tab === 'users')) inlineEditor.current?.scrollIntoView({ block: 'start' });
  }, [editing, tab]);

  const expireSession = useCallback(() => {
    endSession();
    toast.error('Your session has ended. Sign in again.', { id: 'session-ended' });
  }, [endSession]);

  useEffect(() => {
    if (tab === 'cards') return;
    let current = true;
    request(tab).then(data => {
      if (current) {
        setRecords(data);
        setLoadFailed(false);
      }
    }).catch(err => {
      if (!current) return;
      if (err.status === 401) expireSession();
      else {
        setLoadFailed(true);
        toast.error(err.message, { id: 'records-load' });
      }
    });
    return () => { current = false; };
  }, [tab, revision, expireSession]);

  async function act(action, message, refresh = true) {
    setBusy(true);
    try {
      await action();
      setEditing(null);
      setConfirm(null);
      if (refresh) setRevision(value => value + 1);
      toast.success(message);
    } catch (err) {
      if (err.status === 401) expireSession();
      else toast.error(err.message, { id: 'portal-action' });
    } finally {
      setBusy(false);
    }
  }

  function changeTab(next) {
    if (tab === next) return;
    setRecords(null);
    setEditing(null);
    setViewedCard(null);
    setConfirm(null);
    setLoadFailed(false);
    setTab(next);
  }

  function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = Object.fromEntries(form);
    if (tab === 'users' && !input.password) delete input.password;
    if (tab === 'cards' && input.planId === KEEP_CURRENT_PLAN) delete input.planId;
    if (tab === 'plans') {
      input.durationMonths = Number(input.durationMonths);
      const serviceIds = form.getAll('serviceId');
      const quantities = form.getAll('quantity');
      const kinds = form.getAll('kind');
      if (!serviceIds.length && !editing.benefits?.length) {
        toast.error('Add at least one service to the plan.', { id: 'plan-services-required' });
        return;
      }
      if (serviceIds.length) {
        input.services = serviceIds.map((serviceId, index) => ({
          serviceId, quantity: Number(quantities[index]), kind: kinds[index],
        }));
        if (kinds.filter(kind => kind === 'CHOICE').length === 1) {
          toast.error('Add at least two options for a choose-one service.', { id: 'plan-choice-required' });
          return;
        }
      }
      delete input.serviceId;
      delete input.quantity;
      delete input.kind;
    }
    const path = editing.id ? tab + '/' + editing.id : tab;
    const subject = { users: 'Admin', plans: 'Plan', services: 'Service', cards: 'Subscription card' }[tab];
    const message = subject + (editing.id ? ' updated.' : tab === 'services' ? ' added.' : ' created.');
    act(() => request(path, editing.id ? 'PATCH' : 'POST', input), message);
  }

  function signOut() {
    act(async () => {
      await request('logout', 'POST');
      endSession();
    }, 'Signed out.', false);
  }

  const cards = tab === 'cards';
  const plans = tab === 'plans';
  const services = tab === 'services';
  const sections = [
    ['cards', CreditCard], ['plans', ListChecks], ['services', Wrench],
    ...(user.role === 'SUPER_ADMIN' ? [['users', Users]] : []),
  ];
  return <SidebarProvider>
    <PortalSidebar sections={sections} tab={tab} busy={busy} onSectionChange={changeTab} />
    <SidebarInset className="min-w-0 md:border md:border-border">
      <header className="sticky top-0 z-20 flex min-h-14 shrink-0 items-center justify-between gap-1 rounded-t-[inherit] border-b border-border bg-background px-3 sm:gap-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <SidebarTrigger className="-ml-1 size-11 shrink-0 md:size-8" />
          <Separator orientation="vertical" className="mr-1 shrink-0 data-[orientation=vertical]:h-4" />
          <h1 className="truncate text-sm font-semibold sm:text-base">{sectionTitles[tab]}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="mr-2 hidden text-sm text-muted-foreground md:inline">{user.name}</span>
          {themeButton}
          <Button variant="ghost" size="icon" type="button" aria-label="Sign out" title="Sign out" className="sm:hidden"
            disabled={busy} onClick={signOut}><LogOut /></Button>
          <Button variant="ghost" type="button" className="hidden sm:inline-flex" disabled={busy} onClick={signOut}><LogOut />Sign out</Button>
        </div>
      </header>
      <div className="mx-auto grid min-w-0 w-full max-w-7xl gap-4 px-3 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:gap-5 sm:px-6 sm:py-6">
        {plans && <div className="flex justify-end">
          <Button className="w-full sm:w-auto" disabled={busy} onClick={() => setEditing({})}><Plus />New plan</Button>
        </div>}
        {editing && !cards && !services && <Card ref={inlineEditor} className="min-w-0 scroll-mt-16">
          <CardHeader className="px-4 sm:px-6"><h2 className="text-lg font-semibold tracking-tight">{plans ? (editing.id ? 'Edit plan' : 'New subscription plan') : 'Edit admin'}</h2></CardHeader>
          <CardContent className="px-4 sm:px-6">
            <form key={editing.id || 'new'} className="grid gap-5" onSubmit={save}>
              {plans ? <PlanFields plan={editing} loadServices={loadServices} onExpired={expireSession} /> : <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field id="edit-name" label="Name" name="name" defaultValue={editing.name} maxLength={100} required />
                <Field id="edit-mobile" label="Mobile number" value={editing.mobile} readOnly />
                <PasswordField id="edit-password" label="New password" autoComplete="new-password" minLength={12} maxLength={128} placeholder="Leave blank to keep current password" />
              </div>}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <Button disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</Button>
                <Button variant="outline" type="button" disabled={busy} onClick={() => setEditing(null)}>Close</Button>
              </div>
            </form>
          </CardContent>
        </Card>}
        {confirm && <Card>
          <section aria-labelledby="cancel-heading">
            <CardHeader><h2 id="cancel-heading" className="text-lg font-semibold tracking-tight">Cancel card for {confirm.customerName}?</h2></CardHeader>
            <CardContent className="grid gap-2 sm:flex sm:flex-wrap">
              <Button variant="destructive" disabled={busy} onClick={() => act(() => request('cards/' + confirm.id + '/cancel', 'POST'), 'Subscription cancelled.')}>Cancel subscription</Button>
              <Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Keep subscription</Button>
            </CardContent>
          </section>
        </Card>}
        {cards ? <>
        <Dialog open={editing !== null} onOpenChange={open => {
          if (open) {
            setConfirm(null);
            setEditing(emptyCard);
          } else if (!busy) setEditing(null);
        }}>
          <CardDirectory
            loadCards={loadCards}
            revision={revision}
            onExpired={expireSession}
            busy={busy}
            onEdit={card => { setConfirm(null); setViewedCard(card.id); }}
            onCancel={card => { setEditing(null); setConfirm(card); }}
          />
          {editing && <CardEditor key={editing.id || 'new'} card={editing} busy={busy}
            onSave={save} loadPlans={loadPlans} onExpired={expireSession} />}
        </Dialog>
        {viewedCard && <CardPanel key={viewedCard} cardId={viewedCard}
          onClose={() => setViewedCard(null)} onUpdated={() => setRevision(value => value + 1)}
          onExpired={expireSession} request={request} loadPlans={loadPlans} />}
        </> : services ? <Dialog open={editing !== null} onOpenChange={open => {
          if (!busy) setEditing(open ? {} : null);
        }}>
          <ServiceDirectory services={records} failed={loadFailed} busy={busy} onEdit={setEditing} onRetry={() => {
            setLoadFailed(false);
            setRevision(value => value + 1);
          }} />
          {editing && <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing.id ? 'Edit service' : 'Add service'}</DialogTitle>
              <DialogDescription>{editing.id ? 'The updated name will appear in plans that use this service.' : 'Add a service to make it available when building a plan.'}</DialogDescription>
            </DialogHeader>
            <form className="grid gap-5" onSubmit={save}>
              <Field id="service-name" label="Service name" name="name" defaultValue={editing.name} maxLength={100} required />
              <DialogFooter>
                <DialogClose asChild><Button type="button" variant="outline" disabled={busy}>Close</Button></DialogClose>
                <Button type="submit" disabled={busy}>{busy ? 'Saving...' : editing.id ? 'Save changes' : 'Add service'}</Button>
              </DialogFooter>
            </form>
          </DialogContent>}
        </Dialog> : <>
          {loadFailed && <div className="flex items-center gap-3 text-sm text-muted-foreground">
            Records could not be loaded.
            <Button size="sm" variant="outline" onClick={() => { setLoadFailed(false); setRevision(value => value + 1); }}>Retry</Button>
          </div>}
          {records === null ? (
            !loadFailed && <p role="status" className="text-sm text-muted-foreground">Loading records...</p>
          ) : records.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">{plans ? 'No plans yet.' : 'No admins found.'}</Card>
          ) : plans ? (
            <PlanList plans={records} busy={busy} onEdit={setEditing} />
          ) : (
          <Card className="min-w-0">
            <Table className="table-fixed sm:table-auto" aria-label="Admins">
                <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead><TableHead className="hidden sm:table-cell">Mobile</TableHead>
                  <TableHead className="w-24 text-right sm:w-auto">Actions</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map(admin => <TableRow key={admin.id}>
                  <TableCell className="wrap-anywhere">
                    {admin.name}<span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">{admin.mobile}</span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{admin.mobile}</TableCell>
                  <TableCell className="text-right"><Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(admin)}>Edit</Button></TableCell>
                  </TableRow>)}
                </TableBody>
              </Table>
            </Card>
          )}
        </>}
      </div>
    </SidebarInset>
  </SidebarProvider>;
}

function PortalSidebar({ sections, tab, busy, onSectionChange }) {
  const { isMobile, setOpenMobile } = useSidebar();

  return <Sidebar variant="inset" collapsible="offcanvas">
    <SidebarHeader className="flex-row items-center justify-between p-3">
      <div className="flex min-h-10 items-center px-1"><Brand /></div>
      {isMobile && <SidebarTrigger aria-label="Close sidebar" className="size-11" />}
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupContent>
          <nav aria-label="Portal sections">
            <SidebarMenu>
              {sections.map(([section, Icon]) => <SidebarMenuItem key={section}>
                <SidebarMenuButton type="button" size="lg" isActive={tab === section}
                  aria-current={tab === section ? 'page' : undefined} disabled={busy} onClick={() => {
                    onSectionChange(section);
                    setOpenMobile(false);
                  }}>
                  <Icon /><span>{sectionTitles[section]}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>)}
            </SidebarMenu>
          </nav>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>;
}
