import { notFound } from 'next/navigation';
import { DigitalCard } from '@/components/digital-card';

export const metadata = {
  title: 'Subscription card | The Detailing City',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function SharedCardPage({ params }) {
  const { token } = await params;
  if (token.length > 1000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) notFound();
  const api = process.env.API_URL || 'http://127.0.0.1:4000';
  const response = await fetch(new URL('/shared-cards/' + token, api), {
    cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error('Unable to load the subscription card.');
  const { card, template } = await response.json();
  return <main className="mx-auto w-full max-w-xl px-3 py-6 sm:px-6 sm:py-10">
    <DigitalCard card={card} template={template} />
  </main>;
}
