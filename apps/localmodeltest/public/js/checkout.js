/* The basket drawer, the till, and the receipt. */

import { api, mode } from './api.js';
import { $, $$, esc, toast, artVars, plate } from './ui.js';
import { cart, promo } from './store.js';
import { money } from './format.js';
import { glyph, icon } from './glyphs.js';
import { renderMiniCards } from './views-shared.js';

const SHIP = { flat: 900, freeOver: 12000, taxRate: 0.08 };

let drawer, scrim, body, foot, cartCount;

export function initCheckout() {
  drawer = $('#drawer');
  scrim = $('#scrim');
  body = $('#drawer-body');
  foot = $('#drawer-foot');
  cartCount = $('#cart-count');

  $('#drawer-close').addEventListener('click', close);
  $('#cart-open').addEventListener('click', open);
  $('#basket-jump').addEventListener('click', open);
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) close(); });
  window.addEventListener('cart:open', open);
  window.addEventListener('cart:changed', render);

  cart.subscribe(() => { render(); bump(); });
  render();
}

function bump() {
  const n = cart.count();
  cartCount.textContent = n;
  cartCount.dataset.count = n;
  cartCount.dataset.bump = String(Date.now());
  cartCount.parentElement.setAttribute('aria-label', `Basket, ${n} item${n === 1 ? '' : 's'}`);
}

/* ------------------------------------------------------------ open/close */
let lastFocus = null;

export function open() {
  if (!drawer.hidden) { render(); return; }
  lastFocus = document.activeElement;
  drawer.hidden = false;
  drawer.removeAttribute('aria-hidden');
  scrim.hidden = false;
  document.body.classList.add('no-scroll');
  render();
  $('#drawer-close').focus();
}

export function close() {
  drawer.hidden = true;
  drawer.setAttribute('aria-hidden', 'true');
  scrim.hidden = true;
  document.body.classList.remove('no-scroll');
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

/* ------------------------------------------------------------ totals */
export function totalsFor(subtotalCents, discountCents = 0) {
  const after = Math.max(0, subtotalCents - discountCents);
  const shipping = after === 0 ? 0 : after >= SHIP.freeOver ? 0 : SHIP.flat;
  const tax = Math.round(after * SHIP.taxRate);
  return { subtotal: subtotalCents, discount: discountCents, shipping, tax, total: after + shipping + tax, after };
}

function freeShippingHint(after) {
  if (after <= 0) return '';
  if (after >= SHIP.freeOver) return 'Shipping is on us.';
  const left = SHIP.freeOver - after;
  return `<b>${money(left)}</b> more and shipping is on us.`;
}

/* ------------------------------------------------------------ the drawer */
function render() {
  bump();
  const lines = cart.lines();
  recheckPromo();

  if (!lines.length) {
    body.innerHTML = `
      <div class="empty" style="border:0;padding:30px 6px">
        <span class="dept__glyph" style="display:inline-grid;width:56px;height:56px">${glyph('box')}</span>
        <h3 style="margin:14px 0 6px">An empty basket</h3>
        <p class="muted" style="margin:0 0 18px">Nobody has bought anything yet. Perhaps you could help.</p>
        <a class="btn btn--primary" href="#/#shelves" data-close-drawer>Look at the shelves</a>
      </div>`;
    foot.innerHTML = '';
    promo.forget();
    return;
  }

  body.innerHTML = lines.map((l) => `
    <div class="line" data-slug="${esc(l.slug)}" style="${artVars(l.art)}">
      <span class="line__plate">${glyph(l.glyph || 'star')}</span>
      <span>
        <span class="line__name">${esc(l.name)}</span><br>
        <span class="line__unit">${money(l.price_cents)} each · ${l.stock} on the shelf</span>
      </span>
      <span class="line__right">
        <span class="line__price">${money(l.qty * l.price_cents)}</span>
        <span class="stepper">
          <button type="button" data-step="-1" aria-label="One fewer">−</button>
          <output>${l.qty}</output>
          <button type="button" data-step="1" aria-label="One more" ${l.qty >= l.stock ? 'disabled' : ''}>+</button>
        </span>
        <button class="btn btn--ghost btn--sm" type="button" data-remove="${esc(l.slug)}">${icon('trash')} Put back</button>
      </span>
    </div>`).join('');

  renderFoot();
  recheckPromo().then(() => { if (!drawer.hidden && cart.lines().length) renderFoot(); });
}

/** A code that was fine five minutes ago may not be now: the basket moved.
    The server has the final word, but the drawer should not lie in the meantime. */
let checking = false;
async function recheckPromo() {
  if (checking || !promo.current) return;
  const subtotal = cart.subtotal();
  if (!cart.lines().length || subtotal >= promo.current.subtotal) {
    if (subtotal !== promo.current.subtotal) {
      try {
        const res = await api.promo(promo.current.code, (subtotal / 100).toFixed(2));
        promo.remember(res.code, subtotal, res.discount, res.description);
      } catch {
        promo.forget();
      }
    }
    return;
  }
  promo.forget();
}

function renderFoot() {
  const subtotal = cart.subtotal();
  const discount = promo.current?.discount || 0;
  const t = totalsFor(subtotal, discount);

  foot.innerHTML = `
    <form class="promo" id="promo-form">
      <input name="code" placeholder="Discount code" value="${esc(promo.current?.code || '')}" aria-label="Discount code">
      <button class="btn btn--ghost btn--sm" type="submit">Apply</button>
    </form>
    <p class="promo__msg" id="promo-msg"></p>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      ${t.discount ? `<div class="discount"><span>Discount</span><span>−${money(t.discount)}</span></div>` : ''}
      <div><span>Shipping</span><span>${t.shipping ? money(t.shipping) : 'Free'}</span></div>
      <div><span>Sales tax (8%)</span><span>${money(t.tax)}</span></div>
      <div class="grand"><span>Total</span><span>${money(t.total)}</span></div>
      <span class="ship-hint">${freeShippingHint(t.after)}</span>
    </div>
    <div style="display:grid;gap:8px;margin-top:14px">
      <button class="btn btn--primary btn--block" type="button" id="to-till">Send it to the till</button>
      ${mode.display ? '<p class="muted" style="margin:0;font-size:.8rem;text-align:center">Display copy: the basket works, the till takes nothing.</p>' : ''}
      <button class="btn btn--ghost btn--sm btn--block" type="button" id="empty-basket">Empty the basket</button>
    </div>`;

  sayPromo();

  $('#to-till').addEventListener('click', toTill);
  $('#empty-basket').addEventListener('click', () => {
    cart.clear();
    promo.forget();
    toast('Basket emptied.', 'good');
  });
  $('#promo-form').addEventListener('submit', applyPromo);
}

function sayPromo() {
  const msg = $('#promo-msg');
  if (!msg) return;
  if (promo.current) {
    msg.textContent = `${promo.current.code} — ${promo.current.description}`;
    msg.className = 'promo__msg promo__msg--ok';
  } else {
    msg.textContent = 'Try ODDHARBOR10. There are others, if you know where to look.';
    msg.className = 'promo__msg';
  }
}

async function applyPromo(event) {
  event.preventDefault();
  const input = $('#promo-form input');
  const code = input.value.trim().toUpperCase();
  const msg = $('#promo-msg');
  if (!code) { promo.forget(); sayPromo(); return; }
  msg.textContent = 'Checking…';
  msg.className = 'promo__msg';
  try {
    const res = await api.promo(code, (cart.subtotal() / 100).toFixed(2));
    promo.remember(res.code, cart.subtotal(), res.discount, res.description);
    toast(`${res.code} accepted.`, 'good', res.description);
    renderFoot();
  } catch (err) {
    promo.forget();
    msg.textContent = err.message;
    msg.className = 'promo__msg promo__msg--bad';
  }
}

/* ------------------------------------------------------------ drawer actions */
document.addEventListener('click', (event) => {
  const step = event.target.closest('[data-step]');
  if (step) {
    const line = step.closest('.line');
    cart.setQty(line.dataset.slug, cart.qtyOf(line.dataset.slug) + Number(step.dataset.step));
    return;
  }
  const rm = event.target.closest('[data-remove]');
  if (rm) {
    cart.remove(rm.dataset.remove);
    if (!cart.lines().length) promo.forget();
    return;
  }
  if (event.target.closest('[data-close-drawer]')) close();
});

/* ------------------------------------------------------------ the till */
function toTill() {
  if (!cart.lines().length) return;
  close();
  location.hash = '#/till';
}

export function renderCheckout(mount, { from = 'basket' } = {}) {
  const lines = cart.lines();
  if (!lines.length) {
    mount.innerHTML = `<div class="page"><div class="empty">
      <h2>There is nothing to pay for.</h2>
      <p class="muted">The basket is empty. Let us put that right.</p>
      <p><a class="btn btn--primary" href="#/#shelves">Back to the shelves</a></p></div></div>`;
    return;
  }

  const subtotal = cart.subtotal();
  const discount = promo.current?.discount || 0;
  const t = totalsFor(subtotal, discount);
  const saved = localStorage.getItem('brass-menagerie.buyer');

  mount.innerHTML = `
  <div class="page" style="max-width:980px">
    <nav class="crumbs"><a href="#/">The shop</a><span>/</span><a href="#/#shelves">Shelves</a><span>/</span><span aria-current="page">The till</span></nav>
    <div class="section-head"><h2>Where shall we send it?</h2>
      <p>${mode.display
        ? 'Nowhere, as it happens. This is where the till would ask.'
        : 'Three questions and then it goes to the workshop. No account, no newsletter, no dark patterns.'}</p></div>

    <div class="detail" style="grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr)">
      ${mode.display ? `<div class="form" id="till-closed">
        <h3 style="margin:0">The till is closed in the display copy.</h3>
        <p class="muted" style="margin:0">In the working shop this page asks for a name, an email and an address, writes the order
        into SQLite in one transaction, takes the stock off the shelf and hands back a receipt. This public copy
        asks for none of that and keeps nothing. Your basket lives only in this browser.</p>
        <div class="buybox__row">
          <a class="btn btn--primary" href="#/#shelves">Keep looking</a>
          <button class="btn btn--ghost" type="button" id="back-to-basket">Back to the basket</button>
        </div>
      </div>` : `<form class="form" id="till-form" novalidate>
        <div class="row">
          <label>Your name<input name="customer" required autocomplete="name" placeholder="Ada Larkspur"></label>
          <label>Email<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label>
        </div>
        <label>Where it should arrive<textarea name="address" required autocomplete="street-address" rows="3" placeholder="14 Harbour Lane&#10;Odd Harbour"></textarea></label>
        <label>Anything the workshop should know? (optional)<textarea name="note" rows="2" maxlength="300" placeholder="Leave it with a neighbour, or engrave something on the underside."></textarea></label>
        <label class="muted" style="display:flex;gap:9px;align-items:flex-start;font-size:.86rem">
          <input type="checkbox" name="save" ${saved ? 'checked' : ''} style="width:auto;margin-top:3px">
          Remember my name and address on this machine.
        </label>
        <p class="form__err" id="till-err" role="alert"></p>
        <div class="buybox__row">
          <button class="btn btn--primary" type="submit" id="place-order">Place the order · ${money(t.total)}</button>
          <button class="btn btn--ghost" type="button" id="back-to-basket">Back to the basket</button>
        </div>
        <p class="muted" style="font-size:.8rem">This is a demonstration shop built for a portfolio. No card is asked for, none is charged, and no money changes hands — but the stock really does go down, and the ledger really does remember.</p>
      </form>`}

      <aside class="receipt" style="margin:0">
        <div class="receipt__head"><h3 style="margin:0;font-size:1.1rem">Your basket</h3><span class="receipt__num">${cart.count()} item${cart.count() === 1 ? '' : 's'}</span></div>
        <table>
          <tbody>
          ${lines.map((l) => `<tr><td>${esc(l.name)}<br><span class="muted" style="font-size:.8rem">${l.qty} × ${money(l.price_cents)}</span></td><td class="num">${money(l.qty * l.price_cents)}</td></tr>`).join('')}
          <tr><td class="muted">Subtotal</td><td class="num">${money(t.subtotal)}</td></tr>
          ${t.discount ? `<tr><td class="muted">Discount (${esc(promo.current.code)})</td><td class="num">−${money(t.discount)}</td></tr>` : ''}
          <tr><td class="muted">Shipping</td><td class="num">${t.shipping ? money(t.shipping) : 'Free'}</td></tr>
          <tr><td class="muted">Sales tax</td><td class="num">${money(t.tax)}</td></tr>
          <tr class="grand"><td>Total</td><td class="num">${money(t.total)}</td></tr>
          </tbody>
        </table>
      </aside>
    </div>
  </div>`;

  $('#back-to-basket').addEventListener('click', () => open());
  if (mode.display) return;

  /* prefill */
  if (saved) {
    try {
      const who = JSON.parse(saved);
      $('#till-form [name=customer]').value = who.customer || '';
      $('#till-form [name=email]').value = who.email || '';
      $('#till-form [name=address]').value = who.address || '';
    } catch {}
  }

  $('#till-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const errEl = $('#till-err');
    const button = $('#place-order');
    const values = Object.fromEntries(new FormData(form));
    values.customer = String(values.customer || '').trim();
    values.email = String(values.email || '').trim();
    values.address = String(values.address || '').trim();

    errEl.textContent = '';
    if (!values.customer || !values.email || !values.address) {
      errEl.textContent = 'A name, an email, and somewhere to send it — that is the whole form.';
      return;
    }
    if (form.save.checked) {
      try { localStorage.setItem('brass-menagerie.buyer', JSON.stringify({ customer: values.customer, email: values.email, address: values.address })); } catch {}
    }

    button.disabled = true;
    button.textContent = 'Talking to the workshop…';
    try {
      const res = await api.place({
        customer: values.customer,
        email: values.email,
        address: values.address,
        note: String(values.note || '').trim(),
        promo: promo.current?.code || null,
        items: cart.lines().map((l) => ({ slug: l.slug, qty: l.qty })),
      });
      cart.clear();
      promo.forget();
      bump();
      location.hash = `#/order/${res.order.number}`;
    } catch (err) {
      errEl.textContent = err.message;
      button.disabled = false;
      button.textContent = `Place the order · ${money(totalsFor(cart.subtotal(), promo.current?.discount || 0).total)}`;
      render();
    }
  });
}

/* ------------------------------------------------------------ the receipt */
const TRACK = ['packed', 'at the workshop', 'on a lorry', 'out for delivery', 'delivered'];

export async function renderOrder(number, mount) {
  mount.innerHTML = '<div class="page"><div class="skeleton" style="height:300px"></div></div>';
  let order;
  try {
    order = await api.order(number);
  } catch (err) {
    mount.innerHTML = `<div class="page"><div class="empty">
      <h2>${esc(err.message)}</h2>
      <p class="muted">Order numbers look like BM-2612-40193.</p>
      <p><a class="btn btn--ghost" href="#/">Back to the shop</a></p></div></div>`;
    return;
  }
  renderOrderIn(mount, order);
}

function renderOrderIn(mount, order) {
  const at = TRACK.indexOf(order.status);
  mount.innerHTML = `
  <div class="page" style="max-width:820px">
    <div class="stamp-wrap"><div class="stamp">Order<br>placed</div></div>
    <div class="section-head" style="text-align:center;justify-items:center">
      <h2>Thank you, ${esc(order.customer.split(' ')[0])}.</h2>
      <p>It is written in the ledger, and someone has already started walking to the shelf.</p>
    </div>

    <div class="receipt">
      <div class="receipt__head">
        <div><span class="receipt__num">${esc(order.number)}</span>
          <p class="muted" style="margin:4px 0 0;font-size:.84rem">Placed ${esc(new Date(order.placedAt.replace(' ', 'T') + 'Z').toLocaleString())}</p></div>
        <span class="pill">${esc(order.status)}</span>
      </div>

      <div class="status-track">
        ${TRACK.map((s, i) => `<span class="${i <= at ? 'is-on' : ''}">${esc(s)}</span>`).join('')}
      </div>

      <table>
        <thead><tr><th>Object</th><th>Catalogue</th><th>Qty</th><th>Each</th><th>Total</th></tr></thead>
        <tbody>
          ${order.items.map((i) => `<tr>
            <td>${i.slug ? `<a href="#/product/${esc(i.slug)}">${esc(i.name)}</a>` : esc(i.name)}</td>
            <td class="muted" style="font-size:.8rem">${esc(i.sku)}</td>
            <td>${i.qty}</td><td class="num">$${esc(i.unit)}</td><td class="num">$${esc(i.line)}</td>
          </tr>`).join('')}
          <tr><td colspan="4" class="muted">Subtotal</td><td class="num">$${esc(order.totals.subtotal)}</td></tr>
          ${Number(order.totals.discount) ? `<tr><td colspan="4" class="muted">Discount ${order.promo ? `(${esc(order.promo)})` : ''}</td><td class="num">−$${esc(order.totals.discount)}</td></tr>` : ''}
          <tr><td colspan="4" class="muted">Shipping</td><td class="num">${Number(order.totals.shippingCents) === 0 ? 'Free' : `$${esc(order.totals.shipping)}`}</td></tr>
          <tr><td colspan="4" class="muted">Sales tax</td><td class="num">$${esc(order.totals.tax)}</td></tr>
          <tr class="grand"><td colspan="4">Paid by promise</td><td class="num">$${esc(order.totals.total)}</td></tr>
        </tbody>
      </table>

      <div class="receipt__foot">
        <div>
          <strong>Going to</strong>
          <p class="muted" style="margin:4px 0 0;font-size:.88rem;white-space:pre-line">${esc(order.address)}</p>
          <p class="muted" style="margin:4px 0 0;font-size:.84rem">${esc(order.email)}</p>
          ${order.note ? `<p class="muted" style="margin:8px 0 0;font-size:.84rem"><i>“${esc(order.note)}”</i></p>` : ''}
        </div>
        <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start">
          <a class="btn btn--ghost btn--sm" href="#/ledger">See the ledger</a>
          <a class="btn btn--primary btn--sm" href="#/#shelves">Keep looking</a>
        </div>
      </div>
    </div>
  </div>`;
}

/* ------------------------------------------------------------ look up an order */
export function renderOrderLookup(mount) {
  mount.innerHTML = `
  <div class="page" style="max-width:640px">
    <div class="section-head"><h2>Find an order</h2>
      <p>Every order gets a number of the form <b>BM-YYMM-NNNNN</b>. It is in the email, or it is in the ledger below.</p></div>
    <form class="form" id="lookup">
      <label>Order number<input name="number" required placeholder="BM-2612-40193" style="text-transform:uppercase"></label>
      <p class="form__err" id="lookup-err" role="alert"></p>
      <div><button class="btn btn--primary" type="submit">Look it up</button></div>
    </form>
    <div id="lookup-result"></div>
  </div>`;

  $('#lookup').addEventListener('submit', async (e) => {
    e.preventDefault();
    const number = String(new FormData(e.currentTarget).get('number') || '').trim().toUpperCase();
    $('#lookup-err').textContent = '';
    try {
      const order = await api.order(number);
      renderOrderIn($('#lookup-result'), order);
    } catch (err) {
      $('#lookup-err').textContent = err.message;
      $('#lookup-result').innerHTML = '';
    }
  });
}
