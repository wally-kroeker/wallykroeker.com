/* The basket: a small piece of state that lives in localStorage and knows
   how to talk to the shelf. Cart lines mirror {slug, name, price_cents, stock, art, glyph}. */

import { money, cents } from './format.js';

const KEY = 'brass-menagerie.basket.v1';
const listeners = new Set();

const FALLBACK_ART = { from: '#2a221b', to: '#4a3418', ink: '#f3d9a4' };

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((l) => l && l.slug && l.price_cents > 0) : [];
  } catch {
    return [];
  }
}

let lines = read();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* private mode: the basket just won't survive a reload */
  }
  emit();
}

function emit() {
  for (const fn of listeners) fn(lines);
}

export const cart = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  lines: () => lines,

  count: () => lines.reduce((n, l) => n + l.qty, 0),

  subtotal: () => lines.reduce((n, l) => n + l.qty * l.price_cents, 0),

  has: (slug) => lines.some((l) => l.slug === slug),

  qtyOf: (slug) => lines.find((l) => l.slug === slug)?.qty || 0,

  find: (slug) => lines.find((l) => l.slug === slug),

  add(product, qty = 1) {
    const line = lines.find((l) => l.slug === product.slug);
    const stock = product.stock ?? 99;
    if (line) {
      const next = Math.min(line.qty + qty, stock);
      const held = next - line.qty;
      line.qty = next;
      if (held <= 0) return { ok: false, reason: stock === 0 ? 'out' : 'cap' };
    } else {
      if (stock <= 0) return { ok: false, reason: 'out' };
      const cents = product.price_cents ?? product.priceCents ?? Math.round(Number(product.price) * 100);
      if (!Number.isFinite(cents)) return { ok: false, reason: 'out' };
      lines.push({
        slug: product.slug,
        name: product.name,
        price_cents: cents,
        stock,
        qty: Math.min(qty, stock),
        glyph: (product.art && product.art.glyph) || product.glyph,
        art: product.art || FALLBACK_ART,
      });
    }
    persist();
    return { ok: true };
  },

  setQty(slug, qty) {
    const line = lines.find((l) => l.slug === slug);
    if (!line) return;
    const next = Math.max(0, Math.min(qty, line.stock));
    if (next === 0) return cart.remove(slug);
    line.qty = next;
    persist();
  },

  remove(slug) {
    lines = lines.filter((l) => l.slug !== slug);
    persist();
  },

  clear() {
    lines = [];
    persist();
  },
};

/* The promo code, once accepted, is remembered with the subtotal it was
   checked against — the server re-checks it when the order is placed. */
export const promo = {
  current: null,
  remember(code, subtotalCents, discount, description) {
    this.current = {
      code,
      subtotal: subtotalCents,
      discount: Number(discount) || 0,
      description: description || '',
    };
    try { localStorage.setItem(KEY + '.promo', JSON.stringify(this.current)); } catch {}
  },
  restore() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY + '.promo') || 'null');
      if (raw && raw.code) this.current = raw;
    } catch {}
  },
  forget() {
    this.current = null;
    try { localStorage.removeItem(KEY + '.promo'); } catch {}
  },
};

export { cents, money };
