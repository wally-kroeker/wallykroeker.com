import {
  listProducts, listCategories, getProduct, getProductsBySlugs, listReviews, addReview,
  checkPromo, createOrder, getOrder, stats, httpError,
  SHIPPING_FLAT_CENTS, FREE_SHIPPING_OVER_CENTS, TAX_RATE,
} from './db.js';

// PUBLIC DEMO MODE: when MENAGERIE_PUBLIC=1 the public copy stores no strangers' data.
// Checkout and reviews are refused before anything is read or written, orders can't be looked up,
// and the ledger shows no customer names.
export const PUBLIC_DEMO = process.env.MENAGERIE_PUBLIC === '1';
const DEMO_REFUSAL = 'This is the public display copy of the Menagerie. Nothing is sold, and no details are kept. Browse freely.';

const json = (obj, status = 200) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(obj) });
const fail = (status, message) => json({ error: message }, status);

export const API = {
  'GET /api/health': () => json({ ok: true, shop: 'The Brass Menagerie', display: PUBLIC_DEMO, time: new Date().toISOString() }),

  'GET /api/categories': () => json({ categories: listCategories() }),

  'GET /api/products': (req, url) => {
    const p = url.searchParams;
    const res = listProducts({
      category: p.get('category') || undefined,
      q: p.get('q') || undefined,
      sort: p.get('sort') || 'featured',
      min: p.get('min') || undefined,
      max: p.get('max') || undefined,
      limit: Math.min(100, Math.max(1, Number(p.get('limit')) || 60)),
      offset: Math.max(0, Number(p.get('offset')) || 0),
    });
    return json({ ...res, facets: { categories: listCategories(), shipping: { flat: SHIPPING_FLAT_CENTS, freeOver: FREE_SHIPPING_OVER_CENTS, taxRate: TAX_RATE } } });
  },

  'GET /api/products/:slug': (req, url, params) => {
    const product = getProduct(params.slug);
    if (!product) return fail(404, `No such specimen: ${params.slug}`);
    const reviews = listReviews(product.id, 30);
    const related = getProductsBySlugs(
      listProducts({ category: product.category, limit: 5 }).items.map((i) => i.slug).filter((s) => s !== product.slug),
    );
    return json({ product, reviews, related });
  },

  'POST /api/products/:slug/reviews': async (req, url, params) => {
    if (PUBLIC_DEMO) return fail(403, DEMO_REFUSAL);
    const body = await readBody(req);
    const product = getProduct(params.slug);
    if (!product) return fail(404, `No such specimen: ${params.slug}`);
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(400, 'Please give it between one and five stars.');
    const author = String(body.author || '').trim().slice(0, 60);
    if (author.length < 2) return fail(400, 'A name, however invented, please.');
    const bodyText = String(body.body || '').trim().slice(0, 900);
    if (bodyText.length < 12) return fail(400, 'A sentence or two about it, if you would.');
    addReview({ productId: product.id, author, rating, title: String(body.title || '').trim().slice(0, 90), body: bodyText });
    return json({ ok: true, product: getProduct(params.slug), reviews: listReviews(product.id, 30) });
  },

  'GET /api/promo': (req, url) => {
    const code = url.searchParams.get('code');
    if (!code) return fail(400, 'Which code?');
    const subtotal = Math.round(Number(url.searchParams.get('subtotal') || 0) * 100);
    const check = checkPromo(code, subtotal);
    return check.ok ? json(check) : fail(400, check.message);
  },

  'GET /api/orders/:number': (req, url, params) => {
    if (PUBLIC_DEMO) return fail(404, 'No order under that number in the ledger.');
    const order = getOrder(params.number);
    return order ? json(order) : fail(404, 'No order under that number in the ledger.');
  },

  'POST /api/orders': async (req) => {
    if (PUBLIC_DEMO) return fail(403, DEMO_REFUSAL);
    const body = await readBody(req);
    const order = createOrder({
      customer: body.customer, email: body.email, address: body.address,
      note: body.note, promo: body.promo, items: body.items,
    });
    return json({ ok: true, order }, 201);
  },

  'GET /api/stats': () => {
    const s = stats();
    if (PUBLIC_DEMO) s.recentOrders = [];
    return json(s);
  },
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) { reject(httpError(413, 'That is rather a lot to say at once.')); req.destroy(); }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(httpError(400, 'Malformed request body.')); }
    });
    req.on('error', reject);
  });
}

export function matchApi(method, pathname) {
  const exact = API[`${method} ${pathname}`];
  if (exact) return { handler: exact, params: {} };
  const segments = pathname.split('/').filter(Boolean);
  if (segments[0] !== 'api') return null;

  // /api/products/:slug and /api/products/:slug/reviews and /api/orders/:number
  if (method === 'GET' && segments.length === 3 && segments[1] === 'products') {
    return { handler: API['GET /api/products/:slug'], params: { slug: decodeURIComponent(segments[2]) } };
  }
  if (method === 'POST' && segments.length === 4 && segments[1] === 'products' && segments[3] === 'reviews') {
    return { handler: API['POST /api/products/:slug/reviews'], params: { slug: decodeURIComponent(segments[2]) } };
  }
  if (method === 'GET' && segments.length === 3 && segments[1] === 'orders') {
    return { handler: API['GET /api/orders/:number'], params: { number: decodeURIComponent(segments[2]) } };
  }
  if (segments[0] === 'api') return { handler: null, params: {} };
  return null;
}
