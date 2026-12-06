import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cardDate, cardStatus } from '@/lib/card-display';
import { cn } from '@/lib/utils';
import styles from './digital-card.module.css';

function ServiceUsage({ service, template }) {
  const remaining = service.quantity - service.used;
  return <div className={styles.usage}>
    <div className={styles.line}>
      <span>{service.name}</span><strong>{service.used} / {service.quantity} used</strong>
    </div>
    {template === 'circles' && service.quantity <= 30 ? (
      <div className={styles.stamps} aria-hidden="true">
        {Array.from({ length: service.quantity }, (_, index) => (
          <span key={index} data-used={index < service.used}>{index < service.used ? '\u2713' : index + 1}</span>
        ))}
      </div>
    ) : <Progress value={service.used} max={service.quantity} aria-label={service.name + ' used'}
      className={styles.track} indicatorClassName={styles.fill} />}
    <span className={styles.secondary}>{remaining} remaining</span>
  </div>;
}

function ChoiceOptions({ options, selectedId }) {
  return <section className={styles.group} aria-label="Choose one">
    <strong>Choose one</strong>
    <ul className={styles.choices}>
      {options.map(({ serviceId, name, quantity, used }) => {
        const chosen = serviceId === selectedId;
        const redeemed = chosen && used === quantity;
        const status = chosen
          ? redeemed ? 'Redeemed' : used > 0 ? 'Partially redeemed' : 'Not redeemed'
          : selectedId ? 'Not chosen' : 'Available';
        return <li key={serviceId} className={styles.choice} data-chosen={chosen}>
          <div className={styles.choiceName}>
            <span>{name}</span>
            {chosen && <Badge className={styles.chosen}>Chosen</Badge>}
          </div>
          <div className={styles.choiceInfo}>
            <strong>{redeemed && <Check size={12} aria-hidden="true" />}{status}</strong>
            <span>{chosen ? used + ' of ' + quantity + ' used' : quantity + ' included'}</span>
          </div>
        </li>;
      })}
    </ul>
  </section>;
}

export function DigitalCard({ card, template = 'progress', compact = false, ref }) {
  const fixed = card.serviceSnapshot.filter(entry => entry.kind === 'FIXED');
  const options = card.serviceSnapshot.filter(entry => entry.kind === 'CHOICE');
  return <article ref={ref} className={cn(styles.pass, compact && styles.compact)} aria-label="Digital subscription card">
    <header className={styles.brand}>
      <div className={styles.mark} aria-hidden="true">DC</div>
      <div className={styles.brandText}><strong>The Detailing City</strong><span>{card.plan}</span></div>
      <Badge className={styles.status}>{cardStatus(card)}</Badge>
    </header>
    <div className={styles.member}>
      <div><span className={styles.label}>Cardholder</span><strong className={styles.name}>{card.customerName}</strong></div>
      <div className={styles.mobile}><span className={styles.label}>Mobile</span><strong>{card.customerMobile}</strong></div>
      <div className={styles.validity}><span>Valid</span><span>{cardDate(card.startsOn)} &ndash; {cardDate(card.endsOn)}</span></div>
    </div>
    {!!fixed.length && <section className={styles.group} aria-label="Fixed services">
      {fixed.map(service => <ServiceUsage key={service.serviceId} service={service} template={template} />)}
    </section>}
    {!!options.length && <ChoiceOptions options={options} selectedId={card.choiceServiceId} />}
  </article>;
}
