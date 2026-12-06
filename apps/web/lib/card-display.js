const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });
const todayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

export function cardStatus(card) {
  const today = todayFormat.format(new Date());
  if (card.cancelledAt) return 'Cancelled';
  if (today < card.startsOn.slice(0, 10)) return 'Scheduled';
  if (today > card.endsOn.slice(0, 10)) return 'Expired';
  return 'Active';
}

export function cardDate(value) {
  return dateFormat.format(new Date(value));
}
