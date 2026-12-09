/* The shop floor: departments, the bench, and the shelves with their filters. */

import { api } from './api.js';
import { $, $$, esc, cardHTML, miniCardHTML, skeleton, toast, artVars } from './ui.js';
import { glyph } from './glyphs.js';
import { money } from './format.js';

const state = {
  category: '',
  q: '',
  sort: 'featured',
  max: '',
  categories: [],
  loading: false,
};

const grid = $('#grid');
const countEl = $('#result-count');
const emptyEl = $('#grid-empty');

/* ------------------------------------------------------------ departments */
export async function renderDepartments() {
  const host = $('#departments-grid');
  const footer = $('#footer-departments');
  try {
    const { categories } = await api.categories();
    state.categories = categories;

    host.innerHTML = categories.map((c) => `
      <a class="dept" href="#/#shelves" data-dept="${esc(c.slug)}" style="${artVars({ from: 'rgba(216,162,74,.18)', to: 'transparent', ink: '#f0c987' })}">
        <span class="dept__glyph">${glyph(c.glyph)}</span>
        <h3>${esc(c.name)}</h3>
        <p>${esc(c.blurb)}</p>
        <span class="dept__meta">${c.products} object${c.products === 1 ? '' : 's'} · from $${esc(c.from)}</span>
      </a>`).join('');

    footer.innerHTML = categories
      .map((c) => `<li><a href="#/#shelves" data-dept="${esc(c.slug)}">${esc(c.name)}</a></li>`)
      .join('');

    $('#category-chips').innerHTML = [
      `<button class="chip is-on" type="button" data-cat="">Everything<span>${categories.reduce((n, c) => n + c.products, 0)}</span></button>`,
      ...categories.map((c) => `<button class="chip" type="button" data-cat="${esc(c.slug)}">${esc(c.name)}<span>${c.products}</span></button>`),
    ].join('');

    const hero = $('#view-home [data-stat="products"]');
    if (hero) hero.textContent = categories.reduce((n, c) => n + c.products, 0);
  } catch (err) {
    host.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
  }
}

/* ------------------------------------------------------------ the bench */
export async function renderFeatured() {
  const host = $('#featured-row');
  host.innerHTML = skeleton(4);
  try {
    const { items } = await api.products({ limit: 8, sort: 'featured' });
    host.innerHTML = items.map(miniCardHTML).join('');
  } catch (err) {
    host.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
  }
}

/* ------------------------------------------------------------ the shelves */
export async function loadShelves() {
  if (state.loading) return;
  state.loading = true;
  grid.innerHTML = skeleton(8);
  countEl.textContent = 'Searching the shelves…';
  emptyEl.hidden = true;

  try {
    const res = await api.products({
      category: state.category,
      q: state.q,
      sort: state.sort,
      max: state.max,
      limit: 60,
    });

    emptyEl.hidden = res.items.length > 0;
    grid.innerHTML = res.items.map(cardHTML).join('');

    const bits = [];
    bits.push(`${res.total} object${res.total === 1 ? '' : 's'}`);
    if (state.q) bits.push(`matching “${state.q}”`);
    if (state.category) bits.push(`in ${state.categories.find((c) => c.slug === state.category)?.name || state.category}`);
    if (state.max) bits.push(`under ${money(state.max * 100)}`);
    countEl.textContent = bits.join(' · ');
  } catch (err) {
    grid.innerHTML = '';
    countEl.textContent = err.message;
    emptyEl.hidden = false;
  } finally {
    state.loading = false;
  }
}

export function setCategory(slug, { scroll = false } = {}) {
  state.category = slug;
  $$('#category-chips .chip').forEach((chip) => chip.classList.toggle('is-on', chip.dataset.cat === slug));
  loadShelves();
  if (scroll) $('#shelves').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function setSearch(q) {
  state.q = q.trim();
  loadShelves();
}

export function setSort(value) {
  state.sort = value;
  loadShelves();
}

export function setMax(value) {
  state.max = value === '' ? '' : String(value);
  loadShelves();
}

export function clearFilters() {
  state.category = '';
  state.q = '';
  state.max = '';
  state.sort = 'featured';
  $('#sort-select').value = 'featured';
  $('#price-range').value = $('#price-range').max;
  $('#price-cap').textContent = `$${$('#price-range').max}`;
  $('#search-input').value = '';
  $$('#category-chips .chip').forEach((chip) => chip.classList.toggle('is-on', chip.dataset.cat === ''));
  loadShelves();
}

export const shopState = state;
export { toast };
