/* Money, dates, and a few small words. */

export const money = (c) => '$' + (Number(c || 0) / 100).toFixed(2);

export const cents = (dollars) => Math.round(Number(dollars) * 100);

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many ?? one + 's'}`;

export function stockLabel(stock) {
  if (stock <= 0) return { text: 'Sold out', cls: 'stock--out' };
  if (stock <= 3) return { text: `Only ${stock} left`, cls: 'stock--low' };
  if (stock <= 8) return { text: `${stock} on the shelf`, cls: 'stock--low' };
  return { text: 'In stock', cls: '' };
}

/* Reviews carry `daysAgo`; turn that into honest plain English. */
export function ago(days) {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.round(days / 7)} week${days < 14 ? '' : 's'} ago`;
  if (days < 365) return `${Math.round(days / 30)} month${days < 60 ? '' : 's'} ago`;
  return `${Math.floor(days / 365)} year${days < 730 ? '' : 's'} ago`;
}

export const starRow = (rating) => {
  const full = Math.round(rating);
  return '★'.repeat(full) + '·'.repeat(Math.max(0, 5 - full));
};

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}
