const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function todayInIndia() {
  const parts = Object.fromEntries(indiaDate.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
}

export function lastValidDay(start, months) {
  const year = start.getUTCFullYear();
  const targetMonth = start.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  const renewalDay = Math.min(start.getUTCDate(), lastDay);
  return new Date(Date.UTC(year, targetMonth, renewalDay - 1));
}
