/* Small helpers: escaping, plates (the drawn "photographs"), cards and toasts. */

import { glyph, icon } from './glyphs.js';
import { money, stockLabel, starRow } from './format.js';

/* Product photos sit beside the js folder, wherever the shop is mounted. */
const PHOTOS = new URL('../img/products/', import.meta.url).pathname;

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const FALLBACK = { from: '#2a221b', to: '#4a3418', ink: '#f3d9a4' };

/** Inline style carrying the product's own palette. */
export function artVars(art = {}) {
  const a = art || {};
  return `--art-a:${a.from || FALLBACK.from};--art-b:${a.to || FALLBACK.to};--art-ink:${a.ink || FALLBACK.ink}`;
}

/** A drawn plate: gradient, orbit rings, and the object itself. */
export function plate(product, { size = 'card', flag = null } = {}) {
  const art = product.art || {};
  const cls = size === 'stage' ? 'stage__glyph' : 'plate__glyph';
  const rings = size === 'stage' ? '<span class="stage__orbit"></span>'
    : '<span class="plate__rings"><span></span><span></span><span></span></span>';
  return `
    <div class="${size === 'stage' ? 'stage' : 'plate'}" style="${artVars(art)}">
      ${rings}
      <span class="${cls}">${glyph(art.glyph || product.glyph || 'star')}</span>
      ${size === 'card' ? '<span class="plate__sheen"></span>' : ''}
      ${product.slug ? `<img class="plate__photo" src="${PHOTOS}${encodeURIComponent(product.slug)}.webp"
        alt="${esc(product.name)}${product.tagline ? ' — ' + esc(product.tagline) : ''}"
        loading="lazy" decoding="async" onerror="this.remove()">` : ''}
      ${flag ? `<span class="plate__flag${flag.sale ? ' plate__flag--sale' : ''}${flag.out ? ' plate__flag--out' : ''}">${esc(flag.text)}</span>` : ''}
      ${size === 'stage' ? `<span class="stage__specs">${esc(product.sku)} · ${esc(product.madeIn || '')}</span>` : ''}
    </div>`;
}

export function priceHTML(product) {
  const now = Number(product.price);
  const was = product.compareAt ? Number(product.compareAt) : null;
  return `<span class="price">${money(now * 100)}</span>${was ? `<span class="price--was">${money(was * 100)}</span>` : ''}`;
}

export function flagFor(product) {
  if (product.stock <= 0) return { text: 'Sold out', out: true };
  if (product.compareAt) return { text: 'Reduced', sale: true };
  if (product.featured) return { text: "Maker's pick" };
  return null;
}

export function cardHTML(product) {
  const stock = stockLabel(product.stock);
  return `
    <article class="card" data-slug="${esc(product.slug)}">
      <a class="card__link" href="#/product/${esc(product.slug)}" aria-label="${esc(product.name)} — ${esc(product.tagline)}"></a>
      ${plate(product, { flag: flagFor(product) })}
      <div class="card__body">
        <span class="card__cat">${esc(product.categoryName || '')}</span>
        <h3 class="card__name">${esc(product.name)}</h3>
        <p class="card__tagline">${esc(product.tagline)}</p>
        <div class="rating">
          <span class="stars" aria-hidden="true">${starRow(product.rating)}</span>
          <span>${product.rating.toFixed(1)} · ${product.ratingCount} note${product.ratingCount === 1 ? '' : 's'}</span>
          <span class="stock ${stock.cls}">${esc(stock.text)}</span>
        </div>
        <div class="card__foot">
          ${priceHTML(product)}
          <button class="btn btn--sm card__add" type="button" data-add="${esc(product.slug)}" ${product.stock <= 0 ? 'disabled' : ''}>
            ${product.stock <= 0 ? 'Sold out' : 'Add to basket'}
          </button>
        </div>
      </div>
    </article>`;
}

export function miniCardHTML(product) {
  const stock = stockLabel(product.stock);
  return `
    <article class="card card--mini" data-slug="${esc(product.slug)}">
      <a class="card__link" href="#/product/${esc(product.slug)}" aria-label="${esc(product.name)}"></a>
      ${plate(product)}
      <div class="card__body">
        <h3 class="card__name">${esc(product.name)}</h3>
        <p class="card__tagline">${esc(product.tagline)}</p>
        <div class="card__foot">
          ${priceHTML(product)}
          <span class="stock ${stock.cls}">${esc(stock.text)}</span>
        </div>
      </div>
    </article>`;
}

/* ---------------------------------------------------------------- toasts */
const toastHost = $('#toasts');

export function toast(message, kind = 'good', detail = '') {
  if (!toastHost) return;
  const el = document.createElement('div');
  el.className = `toast${kind === 'bad' ? ' toast--bad' : ''}`;
  el.innerHTML = `<span class="toast__mark">${icon(kind === 'bad' ? 'info' : 'check')}</span>
    <span><b>${esc(message)}</b>${detail ? `<br><span class="muted">${esc(detail)}</span>` : ''}</span>`;
  toastHost.append(el);
  const kill = () => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 260);
  };
  const timer = setTimeout(kill, kind === 'bad' ? 5200 : 3400);
  el.addEventListener('click', () => { clearTimeout(timer); kill(); });
}

export const skeleton = (n = 8) => `<div class="grid">${'<div class="skeleton"></div>'.repeat(n)}</div>`;

/** Scroll the page to an anchor without fighting the hash router. */
export function scrollToId(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const y = target.getBoundingClientRect().top + window.scrollY - 78;
  window.scrollTo({ top: y, behavior: 'smooth' });
}
