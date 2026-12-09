/* The back room: what is on the shelves and what has gone out of the door.
   Everything here is read straight out of the same SQLite file the shop uses. */

import { api, mode } from './api.js';
import { $, esc, toast } from './ui.js';

/* the stats API already speaks dollars ("506.44"); never run it through money() again */
const dollars = (s) => '$' + s;

export async function renderLedger(mount) {
  mount.innerHTML = '<div class="page"><div class="skeleton" style="height:260px"></div></div>';

  let s;
  try {
    s = await api.stats();
  } catch (err) {
    mount.innerHTML = `<div class="page"><div class="empty"><b>${esc(err.message)}</b></div></div>`;
    return;
  }

  const busiest = s.byCategory.slice().sort((a, b) => b.units - a.units)[0];
  const maxUnits = Math.max(1, ...s.byCategory.map((c) => c.units));

  mount.innerHTML = `
  <div class="page">
    <nav class="crumbs"><a href="#/">The shop</a><span>/</span><span aria-current="page">The ledger</span></nav>

    <div class="ledger__head">
      <div class="section-head" style="margin:0">
        <h2>The ledger</h2>
        <p>Stock, shelves and sales — read live from <b>data/menagerie.db</b>. ${mode.display
          ? 'In the working shop, an order moves these numbers. The display copy takes no orders, so they hold still.'
          : 'Buy something in the shop and it moves here.'}</p>
      </div>
      <div class="buybox__row">
        <button class="btn btn--ghost btn--sm" id="ledger-refresh" type="button">Refresh</button>
        ${mode.display ? '' : '<a class="btn btn--ghost btn--sm" href="#/orders">Look up an order</a>'}
      </div>
    </div>

    <dl class="kpis">
      <div class="kpi"><dt>Objects on the shelves</dt><dd>${s.inventory.products}</dd>
        <small>${s.inventory.units} units in total</small></div>
      <div class="kpi"><dt>Orders written down</dt><dd>${s.sales.orders}</dd>
        <small>${s.sales.orders ? `Average ${dollars(s.sales.average)}` : 'No sales yet'}</small></div>
      <div class="kpi"><dt>Value of sales</dt><dd>${dollars(s.sales.revenue)}</dd>
        <small>${Number(s.sales.discounts) ? `${dollars(s.sales.discounts)} given away in discounts` : 'No discounts given'}</small></div>
      <div class="kpi"><dt>Running low</dt><dd>${s.inventory.low}</dd>
        <small>${s.inventory.outOfStock} entirely sold out · ${s.reviews} buyer notes</small></div>
    </dl>

    <div class="panel">
      <div class="panel__head"><h3>Stock by department</h3><span>${busiest ? `Busiest: ${esc(busiest.name)} with ${busiest.units} units` : ''}</span></div>
      <div class="table-scroll"><table class="table">
        <thead><tr><th>Department</th><th>Objects</th><th>Units on the shelf</th><th style="width:34%">Share</th></tr></thead>
        <tbody>
          ${s.byCategory.map((c) => `
            <tr>
              <td>${esc(c.name)}</td>
              <td class="num">${c.products}</td>
              <td class="num">${c.units}</td>
              <td><span class="bar"><i style="width:${Math.round((c.units / maxUnits) * 100)}%"></i></span></td>
            </tr>`).join('')}
        </tbody>
      </table></div>
    </div>

    <div class="panel">
      <div class="panel__head"><h3>Running low</h3><span>Anything down to eight units or fewer</span></div>
      ${s.lowStock.length ? `<div class="table-scroll"><table class="table">
        <thead><tr><th>Catalogue</th><th>Object</th><th>Department</th><th>Units left</th><th>Status</th></tr></thead>
        <tbody>
          ${s.lowStock.map((r) => `
            <tr>
              <td class="muted" style="font-size:.8rem">${esc(r.sku)}</td>
              <td><a href="#/product/${esc(r.slug)}">${esc(r.name)}</a></td>
              <td class="muted">${esc(r.category)}</td>
              <td class="num">${r.stock}</td>
              <td><span class="pill ${r.stock === 0 ? 'pill--out' : 'pill--low'}">${r.stock === 0 ? 'Sold out' : 'Restock soon'}</span></td>
            </tr>`).join('')}
        </tbody></table></div>` : '<p class="muted" style="padding:16px 18px;margin:0">Every shelf is comfortably full. Suspicious.</p>'}
    </div>

    <div class="panel">
      <div class="panel__head"><h3>Last orders through the till</h3><span>The ten most recent</span></div>
      ${s.recentOrders.length ? `<div class="table-scroll"><table class="table">
        <thead><tr><th>Number</th><th>Customer</th><th>Placed</th><th>Status</th><th>Total</th></tr></thead>
        <tbody>
          ${s.recentOrders.map((o) => `
            <tr>
              <td><a href="#/order/${esc(o.number)}">${esc(o.number)}</a></td>
              <td>${esc(o.customer)}</td>
              <td class="muted" style="font-size:.82rem">${esc(String(o.at).slice(0, 16))}</td>
              <td><span class="pill">${esc(o.status)}</span></td>
              <td class="num">$${esc(o.total)}</td>
            </tr>`).join('')}
        </tbody></table></div>` : mode.display ? `<p class="muted" style="padding:16px 18px;margin:0">
            The till is closed in the display copy, so no orders are written down and no customers are listed.</p>`
        : `<p class="muted" style="padding:16px 18px;margin:0">
            The till is quiet. <a href="#/#shelves">Go and change that</a>, or run
            <code>npm run reset</code> in the terminal to start the ledger over.</p>`}
    </div>

    <p class="ledger__note">
      Three discount codes live in the database: <code>ODDHARBOR10</code>, <code>WINTERWORKS</code> and <code>HANDSFIRST</code>.
      Orders are written inside a single SQLite transaction, so two browsers cannot sell the same last unit.
    </p>
  </div>`;

  $('#ledger-refresh').addEventListener('click', () => renderLedger(mount));
}
