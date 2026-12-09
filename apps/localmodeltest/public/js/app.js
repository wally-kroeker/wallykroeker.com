/* The Brass Menagerie — front of house.
   Hash router, the shelf filters, the basket button on every card, and the
   small conveniences (search hotkey, sticky topbar, newsletter). */

import { api, mode } from './api.js';
import { $, $$, toast, scrollToId } from './ui.js';
import { cart, promo } from './store.js';
import { money } from './format.js';
import {
  renderDepartments, renderFeatured, loadShelves,
  setCategory, setSearch, setSort, setMax, clearFilters, shopState,
} from './shop.js';
import { renderProduct } from './product.js';
import { initCheckout, open as openBasket, close as closeBasket, renderCheckout, renderOrder, renderOrderLookup } from './checkout.js';
import { renderLedger } from './ledger.js';
import { renderAbout } from './about.js';

const viewHome = $('#view-home');
const viewDynamic = $('#view-dynamic');

/* ---------------------------------------------------------------- routing */
const routes = [
  { re: /^#\/product\/([\w-]+)$/, run: (m) => showDynamic((el) => renderProduct(m[1], el)) },
  { re: /^#\/order\/([\w-]+)$/, run: (m) => showDynamic((el) => (mode.display ? renderLedger(el) : renderOrder(m[1], el))) },
  { re: /^#\/till$/, run: () => showDynamic((el) => renderCheckout(el)) },
  { re: /^#\/orders$/, run: () => showDynamic(mode.display ? renderLedger : renderOrderLookup) },
  { re: /^#\/ledger$/, run: () => showDynamic(renderLedger) },
  { re: /^#\/about$/, run: () => showDynamic(renderAbout) },
];

function showDynamic(render) {
  viewHome.hidden = true;
  viewDynamic.hidden = false;
  render(viewDynamic);
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function showHome(hash = '') {
  viewDynamic.hidden = true;
  viewDynamic.innerHTML = '';
  viewHome.hidden = false;
  const section = hash.replace(/^#\/?/, '').replace(/^#/, '');
  if (section) requestAnimationFrame(() => scrollToId(section));
  else window.scrollTo({ top: 0, behavior: 'auto' });
}

function route() {
  const hash = location.hash || '#/';
  for (const route of routes) {
    const match = hash.match(route.re);
    if (!match) continue;
    closeBasket();
    route.run(match);
    markNav(hash);
    return;
  }
  showHome(hash);
  markNav(hash);
}

function markNav(hash) {
  const onLedger = hash === '#/ledger' || hash === '#/orders';
  $$('.nav a').forEach((a) => {
    a.classList.toggle('is-active', a.dataset.nav === 'ledger' ? onLedger : !onLedger);
  });
}

/* ---------------------------------------------------------------- the shelf controls */
function wireShelves() {
  $('#sort-select').addEventListener('change', (e) => setSort(e.target.value));

  const range = $('#price-range');
  const cap = $('#price-cap');
  const paint = () => {
    const v = Number(range.value);
    const max = Number(range.max);
    cap.textContent = v >= max ? 'Any price' : `$${v}`;
    const pct = ((v - range.min) / (max - range.min)) * 100;
    range.style.background = `linear-gradient(90deg, var(--brass) ${pct}%, rgba(255,255,255,.12) ${pct}%)`;
  };
  range.addEventListener('input', () => { paint(); setMax(range.value); });
  paint();

  $('#category-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cat]');
    if (chip) setCategory(chip.dataset.cat);
  });

  $('#clear-filters').addEventListener('click', clearFilters);

  /* department cards and footer links carry data-dept */
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-dept]');
    if (!link) return;
    e.preventDefault();
    setCategory(link.dataset.dept, { scroll: true });
    closeBasket();
    if (location.hash.startsWith('#/')) history.replaceState(null, '', '#/#shelves');
  });

  /* add to basket from any card */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    e.preventDefault();
    addToBasket(btn.dataset.add, btn);
  });
}

/* ---------------------------------------------------------------- the basket button */
async function addToBasket(slug, button) {
  const line = cart.find(slug);
  if (!line) {
    button.disabled = true;
    try {
      const { product } = await api.product(slug);
      if (product.stock <= 0) { toast('That shelf is empty.', 'bad'); return; }
      cart.add(product, 1);
    } catch (err) {
      toast(err.message, 'bad');
      return;
    } finally {
      button.disabled = false;
    }
  } else {
    cart.setQty(slug, line.qty + 1);
  }

  const qty = cart.qtyOf(slug);
  const name = (line?.name || button.textContent).trim();
  toast(`${name} is in your basket.`, 'good', `${qty} in all · ${money(cart.subtotal())} so far`);
  flash(button);
  window.dispatchEvent(new CustomEvent('cart:changed'));
}

function flash(button) {
  const original = button.innerHTML;
  button.dataset.in = '1';
  button.textContent = 'In the basket';
  setTimeout(() => {
    button.removeAttribute('data-in');
    button.innerHTML = original;
  }, 1100);
}

/* ---------------------------------------------------------------- search */
function wireSearch() {
  const bar = $('#search-bar');
  const input = $('#search-input');
  const toggle = $('#search-toggle');

  const openSearch = () => {
    bar.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    input.focus();
  };
  toggle.addEventListener('click', () => {
    if (bar.hidden) openSearch();
    else { bar.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
  });

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      setSearch(input.value);
      if (input.value.trim().length > 1) {
        const shelves = $('#shelves');
        if (shelves) {
          const y = shelves.getBoundingClientRect().top + window.scrollY - 90;
          if (window.scrollY < y - 400) window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }
    }, 220);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; setSearch(''); bar.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); setSearch(input.value); }
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
    if (e.key === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openSearch(); }
  });
}

/* ---------------------------------------------------------------- topbar */
function wireTopbar() {
  const topbar = $('#topbar');
  const onScroll = () => topbar.classList.toggle('is-stuck', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------------------------------------------------------------- newsletter */
function wireNewsletter() {
  $('#newsletter').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('That email does not look right.', 'bad'); return; }
    e.currentTarget.reset();
    toast('You are on the list.', 'good', 'One letter a season, and nothing else.');
  });
}

/* ---------------------------------------------------------------- boot */
async function boot() {
  try { mode.display = Boolean((await api.health()).display); } catch { /* assume the full shop */ }
  if (mode.display) {
    document.documentElement.dataset.display = '1';
    $('#display-note').hidden = false;
    try { localStorage.removeItem('brass-menagerie.buyer'); } catch {}
  }
  promo.restore();
  initCheckout();
  wireShelves();
  wireSearch();
  wireTopbar();
  wireNewsletter();

  $('#year').textContent = new Date().getFullYear();

  window.addEventListener('hashchange', route);
  route();

  renderDepartments();
  renderFeatured();
  loadShelves();

  /* keep the front page honest if the ledger moves underneath it */
  setInterval(async () => {
    if (document.hidden || viewHome.hidden) return;
    try {
      const s = await api.stats();
      const el = $('[data-stat="products"]');
      if (el) el.textContent = s.inventory.products;
    } catch { /* the shop is closed; no bother */ }
  }, 30000);
}

boot();
