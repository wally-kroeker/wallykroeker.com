/* One object, up close: the plate, the notes, the reviews. */

import { api, mode } from './api.js';
import { $, esc, plate, priceHTML, toast } from './ui.js';
import { money, ago, starRow, stockLabel, initials } from './format.js';
import { cart } from './store.js';
import { renderMiniCards } from './views-shared.js';

export async function renderProduct(slug, mount) {
  mount.innerHTML = '<div class="page"><div class="skeleton" style="height:420px"></div></div>';
  let data;
  try {
    data = await api.product(slug);
  } catch (err) {
    mount.innerHTML = `<div class="page"><div class="empty"><p><b>${esc(err.message)}</b></p>
      <p class="muted">It may have been sold, or it may never have existed. Both are possible here.</p>
      <p><a class="btn btn--ghost" href="#/#shelves">Back to the shelves</a></p></div></div>`;
    return;
  }

  const p = data.product;
  const stock = stockLabel(p.stock);
  const inBasket = cart.qtyOf(p.slug);
  const save = p.compareAt ? Number(p.compareAt) - Number(p.price) : 0;

  mount.innerHTML = `
  <div class="page">
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="#/">The shop</a><span>/</span>
      <a href="#/#shelves">${esc(p.categoryName)}</a><span>/</span>
      <span aria-current="page">${esc(p.name)}</span>
    </nav>

    <div class="detail">
      <div class="detail__stage">
        ${plate(p, { size: 'stage', flag: p.featured ? { text: "Maker's pick" } : null })}
      </div>

      <div class="detail__info">
        <span class="card__cat">${esc(p.categoryName)} · ${esc(p.sku)}</span>
        <h1>${esc(p.name)}</h1>
        <p class="detail__tagline">${esc(p.tagline)}</p>

        <div class="detail__price">
          ${priceHTML(p)}
          ${save > 0 ? `<span class="detail__save">Save ${money(save * 100)}</span>` : ''}
        </div>
        <div class="detail__meta">
          <span class="rating"><span class="stars" aria-hidden="true">${starRow(p.rating)}</span> ${p.rating.toFixed(1)} from ${p.ratingCount} note${p.ratingCount === 1 ? '' : 's'}</span>
          <span class="stock ${stock.cls}">${esc(stock.text)}</span>
          <span>Made in <b>${esc(p.madeIn)}</b></span>
          <span>Ships at <b>${p.weightG} g</b></span>
        </div>

        <div class="buybox">
          <div class="buybox__row">
            <div class="stepper" role="group" aria-label="How many">
              <button type="button" data-qty="-1" aria-label="One fewer">−</button>
              <output id="qty-out">${Math.max(1, inBasket || 1)}</output>
              <button type="button" data-qty="1" aria-label="One more">+</button>
            </div>
            <button class="btn btn--primary" id="add-detail" type="button" ${p.stock <= 0 ? 'disabled' : ''}>
              ${p.stock <= 0 ? 'Sold out' : 'Add to basket'}
            </button>
            <button class="btn btn--ghost" id="basket-jump-2" type="button">Go to basket</button>
          </div>
          <p class="buybox__note" id="add-note">
            ${p.stock <= 0
              ? 'Nothing left on this shelf. Send us a card and we will tell you when the next one is finished.'
              : `There are ${p.stock} of these on the shelf. Free shipping over $120; wrapped by hand either way.`}
          </p>
        </div>

        <div class="detail__desc">
          ${p.description.split(/\n{2,}/).map((para) => `<p>${esc(para)}</p>`).join('')}
        </div>

        ${p.lore ? `
        <details class="lore" ${window.location.hash.includes('lore') ? 'open' : ''}>
          <summary>From the workshop files</summary>
          <div class="lore__body">${loreHTML(p.lore)}</div>
        </details>` : ''}

        <table class="specs">
          <tbody>
            <tr><th>Made by</th><td>${esc(p.madeIn)}</td></tr>
            <tr><th>Ships from</th><td>Odd Harbour, third floor</td></tr>
            <tr><th>Weight</th><td>${p.weightG} g packed</td></tr>
            <tr><th>Catalogue</th><td>${esc(p.sku)}</td></tr>
            <tr><th>Arrived</th><td>${esc(new Date(p.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }))}</td></tr>
          </tbody>
        </table>

        ${p.tags.length ? `<div class="taglist">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}

        ${p.print ? `
        <details class="printcard">
          <summary>Printed to order in Odd Harbour</summary>
          <div class="lore__body">
            <p>We make this one to order on our own machines — a four-toolhead printer that
            swaps filament in about five seconds. Yours starts as a design file and finishes
            by hand.</p>
            <p><b>Material:</b> ${esc(p.print.material)}<br>
               <b>Finish:</b> ${esc(p.print.finish)}<br>
               <b>On the bed:</b> about ${p.print.printTimeHrs} hours</p>
            <p class="printcard__note">${esc(p.print.note)}</p>
          </div>
        </details>` : ''}
      </div>
    </div>

    <section class="reviews" id="reviews">
      <div class="reviews__head">
        <h2>Notes from the buyers</h2>
        <span class="score">${p.rating.toFixed(1)}</span>
        <span class="muted">${data.reviews.length} of ${p.ratingCount} written down</span>
      </div>
      <div id="review-list">${reviewsHTML(data.reviews)}</div>

      ${mode.display ? `<div class="review-form" id="review-closed">
        <h3>Leave a note</h3>
        <p class="hint">Not in the display copy. The working shop takes a rating and a note here and writes them
        to the database; this public copy takes nothing, so the notes above are the ones the shop was stocked with.</p>
      </div>` : `<form class="review-form" id="review-form">
        <h3>Leave a note</h3>
        <p class="hint">We print the good ones and quietly read the bad ones.</p>
        <div class="form">
          <div class="star-input" role="radiogroup" aria-label="Your rating">
            ${[5, 4, 3, 2, 1].map((n) => `
              <input type="radio" name="rating" id="star-${n}" value="${n}" ${n === 5 ? 'checked' : ''}>
              <label for="star-${n}" title="${n} star${n === 1 ? '' : 's'}">★</label>`).join('')}
          </div>
          <div class="row">
            <label>Your name<input name="author" required minlength="2" maxlength="60" placeholder="Who is writing?" autocomplete="name"></label>
            <label>Title (optional)<input name="title" maxlength="90" placeholder="Four words about it"></label>
          </div>
          <label>Your note<textarea name="body" required minlength="12" maxlength="900" placeholder="How has it behaved? What surprised you?"></textarea></label>
          <p class="form__err" id="review-err" role="alert"></p>
          <div><button class="btn btn--primary" type="submit">Post the note</button></div>
        </div>
      </form>`}
    </section>

    <section class="featured" style="padding-left:0;padding-right:0">
      <div class="section-head"><h2>Also in ${esc(p.categoryName)}</h2>
      <p>Filed together by a person who had reasons.</p></div>
      <div class="grid" id="related">${renderMiniCards(data.related)}</div>
    </section>
  </div>`;

  /* ---- quantity stepper ---- */
  const out = $('#qty-out');
  let qty = Math.max(1, inBasket || 1);
  const setQty = (n) => {
    qty = Math.min(Math.max(1, n), Math.max(1, p.stock));
    out.textContent = qty;
  };
  mount.querySelectorAll('[data-qty]').forEach((b) => b.addEventListener('click', () => setQty(qty + Number(b.dataset.qty))));

  $('#add-detail').addEventListener('click', () => {
    const res = cart.add(p, qty);
    if (!res.ok) {
      toast(res.reason === 'out' ? 'Nothing left on that shelf.' : 'That is all we have.', 'bad');
      return;
    }
    toast(`${p.name} is in your basket.`, 'good', `${qty} × ${money(p.priceCents)} · wrapped by hand`);
    $('#add-note').textContent = `${inBasket + qty} of these are now in your basket. The rest are still on the shelf.`;
    window.dispatchEvent(new CustomEvent('cart:changed'));
  });
  $('#basket-jump-2').addEventListener('click', () => window.dispatchEvent(new CustomEvent('cart:open')));

  /* ---- review form ---- */
  $('#review-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data2 = Object.fromEntries(new FormData(form));
    const errEl = $('#review-err');
    errEl.textContent = '';
    try {
      const res = await api.review(p.slug, {
        author: data2.author,
        title: data2.title,
        body: data2.body,
        rating: Number(data2.rating),
      });
      $('#review-list').innerHTML = reviewsHTML(res.reviews);
      form.reset();
      toast('Thank you — your note is on the wall.', 'good', 'It will be read by someone in the shop.');
      document.dispatchEvent(new CustomEvent('product:reviewed', { detail: { slug: p.slug, product: res.product } }));
    } catch (err) {
      errEl.textContent = err.message;
    }
  });
}

/* The workshop files: paragraphs, *italics*, and a closing file-note. */
function loreHTML(lore) {
  const paras = lore.split(/\n{2,}/).filter(Boolean);
  const last = paras.length - 1;
  const fmt = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return paras.map((para, i) => (i === last
    ? `<p class="lore__file">${fmt(para)}</p>`
    : `<p>${fmt(para)}</p>`)).join('');
}

export function reviewsHTML(reviews) {
  if (!reviews.length) {
    return '<p class="muted">Nobody has written one down yet. That is an opportunity.</p>';
  }
  return reviews.map((r) => `
    <article class="review">
      <div class="review__top">
        <span class="review__author">${esc(r.author)}</span>
        <span class="stars" aria-label="${r.rating} out of 5">${starRow(r.rating)}</span>
        <span class="review__date">${esc(ago(daysSince(r.at)))}</span>
      </div>
      ${r.title ? `<span class="review__title">${esc(r.title)}</span>` : ''}
      <p class="review__body">${esc(r.body)}</p>
    </article>`).join('');
}

function daysSince(dateStr) {
  const then = new Date(String(dateStr).slice(0, 10) + 'T00:00:00');
  return Math.max(0, Math.round((Date.now() - then.getTime()) / 86400000));
}
