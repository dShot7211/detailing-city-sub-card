'use client';

import { Download, MessageCircle, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CardFields } from '@/components/card-editor';
import { DigitalCard } from '@/components/digital-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useSidebar } from '@/components/ui/sidebar';
import { cardDate, cardStatus } from '@/lib/card-display';
import { KEEP_CURRENT_PLAN } from '@/components/plans';

const noChoice = 'no-choice';
function cardImageOptions(element) {
  const width = Math.max(1, element.offsetWidth);
  const height = Math.max(1, element.offsetHeight);
  // Keep longer cards within a practical canvas size on mobile.
  const pixelRatio = Math.min(4096 / Math.max(width, height), Math.sqrt(12_000_000 / (width * height)));
  return { pixelRatio, skipFonts: true };
}

function cardMessage(card, link) {
  const summary = [
    'The Detailing City',
    card.customerName + ' | ' + card.plan,
    'Valid ' + cardDate(card.startsOn) + ' to ' + cardDate(card.endsOn),
    cardStatus(card),
  ];
  if (link) return [...summary, link].join('\n');

  for (const entry of card.serviceSnapshot) {
    if (entry.kind === 'FIXED' || entry.serviceId === card.choiceServiceId) {
      summary.push(entry.name + ': ' + entry.used + '/' + entry.quantity + ' used');
    }
  }
  if (!card.choiceServiceId) {
    const options = card.serviceSnapshot.filter(entry => entry.kind === 'CHOICE');
    if (options.length) summary.push('Choose one: ' + options.map(entry => entry.quantity + ' x ' + entry.name).join(' or '));
  }
  return summary.join('\n');
}

export function CardPanel({ cardId, onClose, onUpdated, onExpired, request, loadPlans }) {
  const { isMobile } = useSidebar();
  // Keep the active panel mounted if the viewport changes while staff are editing.
  const [mobile] = useState(isMobile);
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [template, setTemplate] = useState('progress');
  const [shareImage, setShareImage] = useState(null);
  const preview = useRef(null);
  const path = 'cards/' + cardId;
  const filename = card ? 'detailing-city-' + card.customerMobile + '.png' : null;
  const nativeShare = mobile && typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
  const preparedImage = shareImage?.card === card && shareImage.template === template ? shareImage : null;
  const preparingShare = nativeShare && card && !preparedImage;
  const shareLabel = preparedImage?.file ? 'Share card image' : 'Share on WhatsApp';

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    request(path, 'GET', undefined, controller.signal).then(setCard).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 401) onExpired();
      else {
        setFailed(true);
        toast.error(error.message, { id: 'card-detail' });
      }
    });
    return () => controller.abort();
  }, [path, request, onExpired, attempt]);

  useEffect(() => {
    if (!nativeShare || !card || !preview.current) return;
    const element = preview.current;
    let current = true;

    async function prepareImage() {
      let file = null;
      try {
        const opening = element.closest('[data-card-panel]')?.getAnimations() ?? [];
        await Promise.allSettled(opening.map(animation => animation.finished));
        if (!current) return;
        const { toBlob } = await import('html-to-image');
        if (!current) return;
        const png = await toBlob(element, cardImageOptions(element));
        if (png) {
          const candidate = new File([png], filename, { type: 'image/png' });
          if (navigator.canShare({ files: [candidate] })) file = candidate;
        }
      } catch {
        // Leave click-to-chat available if this device cannot create a shareable image.
      }
      if (current) setShareImage({ card, template, file });
    }

    prepareImage();
    return () => { current = false; };
  }, [nativeShare, card, filename, template]);

  async function save(endpoint, data, message) {
    setBusy(true);
    try {
      const updated = await request(endpoint, 'PATCH', data);
      setCard(updated);
      onUpdated();
      toast.success(message);
    } catch (error) {
      if (error.status === 401) onExpired();
      else toast.error(error.message, { id: 'card-panel-save' });
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!preview.current) return;
    setExporting(true);
    try {
      const { toPng } = await import('html-to-image');
      const element = preview.current;
      if (!element) return;
      const image = await toPng(element, cardImageOptions(element));
      const link = document.createElement('a');
      link.download = filename;
      link.href = image;
      link.click();
    } catch {
      toast.error('The card image could not be downloaded.');
    } finally {
      setExporting(false);
    }
  }

  async function share() {
    if (preparedImage?.file) {
      setExporting(true);
      try {
        await navigator.share({ files: [preparedImage.file], text: cardMessage(card) });
      } catch (error) {
        if (error.name !== 'AbortError') {
          setShareImage({ ...preparedImage, file: null });
          toast.error('Image sharing failed. Try again to open the customer’s WhatsApp chat.');
        }
      } finally {
        setExporting(false);
      }
      return;
    }

    const chat = window.open('about:blank', '_blank');
    if (!chat) {
      toast.error('Allow pop-ups to open WhatsApp.');
      return;
    }
    chat.opener = null;
    setExporting(true);
    try {
      const { token, publicOrigin } = await request(path + '/share', 'POST', { template });
      const origin = publicOrigin || (window.location.protocol === 'https:' ? window.location.origin : null);
      const link = origin ? new URL('/shared-card/' + token, origin).href : null;
      if (!link) toast.info('WhatsApp opened with a summary. Download the card to attach the PNG.');
      chat.location.href = 'https://wa.me/91' + card.customerMobile + '?text=' + encodeURIComponent(cardMessage(card, link));
    } catch (error) {
      chat.close();
      if (error.status === 401) onExpired();
      else toast.error(error.message || 'WhatsApp could not be opened.');
    } finally {
      setExporting(false);
    }
  }

  const [Panel, Content, Header, Title, Description, Close] = mobile
    ? [Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerClose]
    : [Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetClose];
  const rootProps = mobile ? {
    direction: 'bottom',
    dismissible: !busy,
    onOpenChange: setOpen,
    onAnimationEnd: visible => { if (!visible) onClose(); },
  } : { onOpenChange: visible => { if (!visible && !busy) onClose(); } };
  const contentProps = mobile ? {
    className: 'h-[90dvh] overflow-hidden data-[vaul-drawer-direction=bottom]:max-h-[90dvh] data-[vaul-drawer-direction=bottom]:rounded-t-3xl',
  } : {
    side: 'right',
    showCloseButton: false,
    className: 'h-dvh gap-0 overflow-hidden sm:max-w-2xl',
  };

  return <Panel open={open} {...rootProps}>
    <Content {...contentProps} data-card-panel={mobile ? 'mobile' : 'desktop'}
      onCloseAutoFocus={event => {
        const triggers = document.querySelectorAll('[data-card-id="' + CSS.escape(cardId) + '"]');
        const trigger = Array.from(triggers).find(button => button.getClientRects().length);
        if (trigger) {
          event.preventDefault();
          trigger.focus({ preventScroll: true });
        }
      }}>
      <Header className="shrink-0 flex-row items-start justify-between gap-2 border-b border-border text-left">
        <div className="grid gap-1">
          <Title>Subscription card</Title>
          <Description>View the card and record service usage.</Description>
        </div>
        <Close asChild>
          <Button type="button" size="icon" variant="ghost" aria-label="Close" disabled={busy}><X /></Button>
        </Close>
      </Header>
      {failed ? <div className="flex items-center gap-3 px-4 text-sm text-muted-foreground">
        The subscription card could not be loaded.
        <Button variant="outline" size="sm" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Retry</Button>
      </div> : !card ? <p role="status" className="px-4 text-sm text-muted-foreground">Loading card...</p> : (
        <div data-slot="card-panel-scroll" data-vaul-no-drag className="grid min-h-0 gap-6 overflow-y-auto overscroll-contain px-3 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4">
          <div className="mx-auto grid w-full max-w-[440px] gap-2.5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <Select value={template} onValueChange={setTemplate}>
                <SelectTrigger aria-label="Card template" className="sm:w-43"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="progress">Progress bar</SelectItem>
                  <SelectItem value="circles">Wash circles</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Download card" title="Download card"
                  disabled={exporting || busy} onClick={download}><Download /></Button>
                <Button type="button" variant="outline" size="icon" aria-label={shareLabel}
                  title={preparingShare ? 'Preparing full-resolution card' : shareLabel}
                  disabled={exporting || busy || preparingShare} onClick={share}><MessageCircle /></Button>
              </div>
            </div>
            <DigitalCard ref={preview} card={card} template={template} compact />
          </div>
          {!card.cancelledAt && <>
            {!!card.serviceSnapshot.length && <CardServiceEditor key={card.usageVersion} card={card} busy={busy}
              onSave={data => save(path + '/services', data, 'Card services updated.')} />}
            <Separator />
            <form className="grid gap-4" key={JSON.stringify([card.customerName, card.customerMobile, card.planId])} onSubmit={event => {
              event.preventDefault();
              const input = Object.fromEntries(new FormData(event.currentTarget));
              if (input.planId === KEEP_CURRENT_PLAN) delete input.planId;
              save(path, input, 'Subscription card updated.');
            }}>
              <h3 className="text-sm font-semibold">Customer details</h3>
              <CardFields card={card} loadPlans={loadPlans} onExpired={onExpired} />
              <Button type="submit" variant="outline" className="w-full sm:w-fit" disabled={busy}>Save customer details</Button>
            </form>
          </>}
        </div>
      )}
    </Content>
  </Panel>;
}

function CardServiceEditor({ card, busy, onSave }) {
  const [entries, setEntries] = useState(card.serviceSnapshot);
  const [choice, setChoice] = useState(card.choiceServiceId || noChoice);
  const options = entries.filter(entry => entry.kind === 'CHOICE');
  const choiceLocked = card.serviceSnapshot.some(entry => entry.serviceId === card.choiceServiceId && entry.used > 0);

  function updateUsage(entry, used) {
    setEntries(current => current.map(item => item.serviceId === entry.serviceId ? { ...item, used } : item));
  }

  function selectChoice(value) {
    setChoice(value);
    setEntries(current => current.map(entry => entry.kind === 'CHOICE' && entry.serviceId !== value
      ? { ...entry, used: 0 } : entry));
  }

  return <form className="grid gap-4" onSubmit={event => {
    event.preventDefault();
    onSave({
      version: card.usageVersion, choiceServiceId: choice === noChoice ? null : choice,
      entries: entries.map(({ serviceId, used }) => ({ serviceId, used: Number(used) })),
    });
  }}>
    <h3 className="text-sm font-semibold">Service usage</h3>
    {['FIXED', 'CHOICE'].map(kind => {
      const group = entries.filter(entry => entry.kind === kind);
      if (!group.length) return null;
      return <section key={kind} aria-label={kind === 'FIXED' ? 'Fixed allowances' : 'Choose-one allowances'}
        className="grid gap-3 rounded-lg border border-border p-3">
        <h4 className="text-sm font-medium">{kind === 'FIXED' ? 'Fixed services' : 'Choose one'}</h4>
        {kind === 'CHOICE' && <div className="grid gap-2">
          <Label htmlFor="card-chosen-service">Selected option</Label>
          <Select value={choice} onValueChange={selectChoice} disabled={choiceLocked || busy}>
            <SelectTrigger id="card-chosen-service"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={noChoice}>No option selected</SelectItem>
              {options.map(entry => <SelectItem value={entry.serviceId} key={entry.serviceId}>{entry.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {choiceLocked && <p className="text-sm text-muted-foreground">To correct the selection, save its usage as zero first.</p>}
        </div>}
        {group.map(entry => {
          const canUse = kind === 'FIXED' || choice === entry.serviceId;
          return <div className="grid min-w-0 grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_8rem]" key={entry.serviceId}>
            <p className="col-span-2 wrap-anywhere pt-2 text-sm sm:col-span-1 sm:py-2">{entry.name}</p>
            <div className="grid gap-1.5">
              <Label htmlFor={'card-quantity-' + entry.serviceId}>Quantity<span className="sr-only"> for {entry.name}</span></Label>
              <Input id={'card-quantity-' + entry.serviceId} readOnly value={entry.quantity} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={'card-used-' + entry.serviceId}>Used<span className="sr-only"> for {entry.name}</span></Label>
              <div className="flex items-center gap-1">
                <Input id={'card-used-' + entry.serviceId} type="number" inputMode="numeric" min={0} max={entry.quantity} step={1}
                  required value={entry.used} onChange={event => updateUsage(entry, event.target.value)} disabled={!canUse || busy} />
                <Button type="button" variant="outline" size="icon" aria-label={'Record one use of ' + entry.name}
                  disabled={!canUse || busy || Number(entry.used) >= entry.quantity}
                  onClick={() => updateUsage(entry, Number(entry.used) + 1)}><Plus /></Button>
              </div>
            </div>
          </div>;
        })}
      </section>;
    })}
    <Button type="submit" className="w-full sm:w-fit" disabled={busy}>Save service changes</Button>
  </form>;
}
