/* Thin wrapper around the shop's JSON API. */

const JSONish = (r) => r.headers.get('content-type')?.includes('application/json');

/* The API lives beside this file's folder, wherever the shop is mounted. */
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

/* Set once at boot from /api/health. In the public display copy nothing is sold and nothing is asked for. */
export const mode = { display: false };

async function request(url, opts = {}) {
  let res;
  try {
    res = await fetch(ROOT + url, {
      headers: opts.body ? { 'content-type': 'application/json' } : undefined,
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new Error('The shop phone is dead — is the server still running?');
  }
  const payload = JSONish(res) ? await res.json() : await res.text();
  if (!res.ok) throw new Error((payload && payload.error) || `Something went wrong (${res.status}).`);
  return payload;
}

export const api = {
  health: () => request('/api/health'),
  categories: () => request('/api/categories'),
  products: (params = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '' && v !== false) q.set(k, v);
    }
    return request(`/api/products?${q}`);
  },
  product: (slug) => request(`/api/products/${encodeURIComponent(slug)}`),
  review: (slug, body) => request(`/api/products/${encodeURIComponent(slug)}/reviews`, { method: 'POST', body }),
  promo: (code, subtotal) => request(`/api/promo?code=${encodeURIComponent(code)}&subtotal=${subtotal}`),
  order: (number) => request(`/api/orders/${encodeURIComponent(number)}`),
  place: (body) => request('/api/orders', { method: 'POST', body }),
  stats: () => request('/api/stats'),
};
