/* Bits shared by the dynamic views. */

import { miniCardHTML } from './ui.js';

export function renderMiniCards(items, emptyText = 'Nothing else filed under this shelf yet.') {
  if (!items || !items.length) return `<p class="muted">${emptyText}</p>`;
  return items.map(miniCardHTML).join('');
}

export function money(c) {
  return '$' + (Number(c || 0) / 100).toFixed(2);
}
