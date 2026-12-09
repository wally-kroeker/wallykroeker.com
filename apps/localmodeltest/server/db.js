import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, PALETTES, PRODUCTS } from './catalogue.js';
import { LORE } from './lore.js';
import { PRINTSPEC } from './printspec.js';
import { PROMO_SEED, reviewsFor, ORDER_STATUSES } from './reviews.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DB_PATH = process.env.DB_PATH || join(ROOT, 'data', 'menagerie.db');

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  blurb       TEXT NOT NULL DEFAULT '',
  glyph       TEXT NOT NULL DEFAULT 'star',
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  sku          TEXT NOT NULL UNIQUE,
  slug         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  tagline      TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  lore         TEXT NOT NULL DEFAULT '',
  price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
  compare_cents INTEGER,
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  stock        INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  rating       REAL NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  weight_g     INTEGER NOT NULL DEFAULT 0,
  made_in      TEXT NOT NULL DEFAULT '',
  featured     INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1,
  art          TEXT NOT NULL DEFAULT '{}',
  tags         TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active   ON products(active, featured);

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  author      TEXT NOT NULL,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title       TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id, id DESC);

CREATE TABLE IF NOT EXISTS promo_codes (
  code          TEXT PRIMARY KEY,
  kind          TEXT NOT NULL CHECK (kind IN ('percent','fixed')),
  value         INTEGER NOT NULL,
  min_subtotal  INTEGER NOT NULL DEFAULT 0,
  description   TEXT NOT NULL DEFAULT '',
  active        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  number       TEXT NOT NULL UNIQUE,
  customer     TEXT NOT NULL,
  email        TEXT NOT NULL,
  address      TEXT NOT NULL DEFAULT '',
  note         TEXT NOT NULL DEFAULT '',
  subtotal     INTEGER NOT NULL,
  discount     INTEGER NOT NULL DEFAULT 0,
  shipping     INTEGER NOT NULL DEFAULT 0,
  tax          INTEGER NOT NULL DEFAULT 0,
  total        INTEGER NOT NULL,
  promo_code   TEXT,
  status       TEXT NOT NULL DEFAULT 'packed',
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    INTEGER REFERENCES products(id),
  name          TEXT NOT NULL,
  sku           TEXT NOT NULL DEFAULT '',
  unit_cents    INTEGER NOT NULL,
  qty           INTEGER NOT NULL CHECK (qty > 0)
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
`;

let db = null;

export function open({ seedIfEmpty = true, forceSeed = false } = {}) {
  mkdirSync(dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec(SCHEMA);
  if (forceSeed || count('products') === 0) {
    if (forceSeed) {
      db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM reviews; DELETE FROM products; DELETE FROM categories; DELETE FROM promo_codes;');
    }
    seed();
  }
  return db;
}

export function get() {
  if (!db) throw new Error('database not open — call open() first');
  return db;
}

export function count(table) {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get();
  return Number(row.n);
}

function seed() {
  const insCat = db.prepare('INSERT INTO categories (slug, name, blurb, glyph, position) VALUES (?,?,?,?,?)');
  CATEGORIES.forEach((c, i) => insCat.run(c.slug, c.name, c.blurb, c.glyph, i));
  const catBySlug = new Map(db.prepare('SELECT id, slug FROM categories').all().map((r) => [r.slug, r.id]));

  const insProduct = db.prepare(`
    INSERT INTO products
      (sku, slug, name, tagline, description, lore, price_cents, compare_cents, category_id,
       stock, rating, rating_count, weight_g, made_in, featured, art, tags, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

  PRODUCTS.forEach((p, i) => {
    // Stagger creation dates so "newest first" sorting is meaningful.
    const created = new Date(Date.now() - (PRODUCTS.length - i) * 86400000 * 4).toISOString().replace('T', ' ').slice(0, 19);
    insProduct.run(
      p.sku, p.slug, p.name, p.tagline, p.description, LORE[p.slug] || '',
      Math.round(p.price * 100), p.compareAt ? Math.round(p.compareAt * 100) : null,
      catBySlug.get(p.category), p.stock, p.rating, p.ratingCount,
      p.weightG, p.madeIn, p.featured ? 1 : 0,
      JSON.stringify({ palette: p.palette, glyph: p.glyph, ...(PALETTES[p.palette] || {}) }),
      (p.tags || []).join(','), created,
    );
  });

  const insReview = db.prepare('INSERT INTO reviews (product_id, author, rating, title, body, created_at) VALUES (?,?,?,?,?,?)');
  const rows = db.prepare('SELECT id, slug, rating_count FROM products').all();
  const bySlug = new Map(PRODUCTS.map((p) => [p.slug, p]));
  let reviewRows = 0;
  for (const row of rows) {
    for (const r of reviewsFor(bySlug.get(row.slug))) {
      const when = new Date(Date.now() - r.daysAgo * 86400000).toISOString().replace('T', ' ').slice(0, 19);
      insReview.run(row.id, r.author, r.rating, r.title, r.body, when);
      reviewRows++;
    }
  }

  const insPromo = db.prepare('INSERT INTO promo_codes (code, kind, value, min_subtotal, description) VALUES (?,?,?,?,?)');
  PROMO_SEED.forEach((p) => insPromo.run(p.code, p.kind, p.value, p.minSubtotal, p.description));

  console.log(`  seeded ${PRODUCTS.length} products, ${CATEGORIES.length} categories, ${reviewRows} reviews, ${PROMO_SEED.length} codes`);
}

// --------------------------------------------------------------------------
// Queries
// --------------------------------------------------------------------------

const money = (n) => (n / 100).toFixed(2);

function shapeProduct(row, extra = {}) {
  return {
    id: row.id, sku: row.sku, slug: row.slug, name: row.name, tagline: row.tagline,
    description: row.description, lore: row.lore || '', price: money(row.price_cents), priceCents: row.price_cents,
    price_cents: row.price_cents, compare_cents: row.compare_cents,
    compareAt: row.compare_cents ? money(row.compare_cents) : null,
    category: row.category_slug, categoryName: row.category_name,
    stock: row.stock, rating: row.rating, ratingCount: row.rating_count,
    weightG: row.weight_g, madeIn: row.made_in, featured: !!row.featured,
    art: JSON.parse(row.art || '{}'), tags: (row.tags || '').split(',').filter(Boolean),
    print: PRINTSPEC[row.slug] || null,
    createdAt: row.created_at, ...extra,
  };
}

const PRODUCT_SELECT = `
  SELECT p.*, c.slug AS category_slug, c.name AS category_name
  FROM products p JOIN categories c ON c.id = p.category_id`;

export function listProducts({ category, q, sort = 'featured', limit = 60, offset = 0, max, min } = {}) {
  const where = ['p.active = 1'];
  const params = [];
  if (category) { where.push('c.slug = ?'); params.push(category); }
  if (q) {
    where.push('(p.name LIKE ? OR p.tagline LIKE ? OR p.description LIKE ? OR p.tags LIKE ? OR p.sku LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  if (min != null && min !== '') { where.push('p.price_cents >= ?'); params.push(Math.round(Number(min) * 100)); }
  if (max != null && max !== '') { where.push('p.price_cents <= ?'); params.push(Math.round(Number(max) * 100)); }
  const clause = `WHERE ${where.join(' AND ')}`;

  const orders = {
    featured: 'p.featured DESC, p.rating DESC, p.rating_count DESC',
    newest: 'p.created_at DESC, p.id DESC',
    priceAsc: 'p.price_cents ASC, p.id ASC',
    priceDesc: 'p.price_cents DESC, p.id DESC',
    rating: 'p.rating DESC, p.rating_count DESC',
    name: 'p.name COLLATE NOCASE ASC',
  };
  const order = orders[sort] || orders.featured;

  const total = Number(get().prepare(`SELECT COUNT(*) AS n FROM products p JOIN categories c ON c.id=p.category_id ${clause}`).get(...params).n);
  const rows = get().prepare(`${PRODUCT_SELECT} ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...params, Number(limit), Number(offset));
  return { total, limit: Number(limit), offset: Number(offset), items: rows.map((r) => shapeProduct(r)) };
}

export function getProduct(slug) {
  const row = get().prepare(`${PRODUCT_SELECT} WHERE p.active = 1 AND p.slug = ?`).get(slug);
  return row ? shapeProduct(row) : null;
}

export function getProductsBySlugs(slugs) {
  if (!slugs.length) return [];
  const marks = slugs.map(() => '?').join(',');
  const rows = get().prepare(`${PRODUCT_SELECT} WHERE p.active = 1 AND p.slug IN (${marks})`).all(...slugs);
  const map = new Map(rows.map((r) => [r.slug, shapeProduct(r)]));
  return slugs.map((s) => map.get(s)).filter(Boolean);
}

export function listCategories() {
  return get().prepare(`
    SELECT c.id, c.slug, c.name, c.blurb, c.glyph,
           COUNT(p.id) AS products,
           MIN(p.price_cents) AS from_cents,
           SUM(CASE WHEN p.stock > 0 THEN 1 ELSE 0 END) AS in_stock
    FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.active = 1
    GROUP BY c.id ORDER BY c.position`).all()
    .map((r) => ({ id: r.id, slug: r.slug, name: r.name, blurb: r.blurb, glyph: r.glyph,
                   products: r.products, inStock: r.in_stock, from: money(r.from_cents ?? 0) }));
}

export function listReviews(productId, limit = 20) {
  return get().prepare('SELECT author, rating, title, body, created_at FROM reviews WHERE product_id = ? ORDER BY id DESC LIMIT ?')
    .all(productId, limit).map((r) => ({ author: r.author, rating: r.rating, title: r.title, body: r.body, at: r.created_at.slice(0, 10) }));
}

export function addReview({ productId, author, rating, title, body }) {
  const db = get();
  db.prepare('INSERT INTO reviews (product_id, author, rating, title, body) VALUES (?,?,?,?,?)')
    .run(productId, author, rating, title, body);
  const agg = db.prepare('SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE product_id = ?').get(productId);
  db.prepare('UPDATE products SET rating = ?, rating_count = rating_count + 1 WHERE id = ?')
    .run(Number(agg.avg.toFixed(2)), productId);
  return getProduct(db.prepare('SELECT slug FROM products WHERE id = ?').get(productId).slug);
}

export function checkPromo(code, subtotalCents) {
  const row = get().prepare('SELECT * FROM promo_codes WHERE code = ? AND active = 1').get(String(code).trim().toUpperCase());
  if (!row) return { ok: false, message: 'That code is not in the ledger.' };
  if (subtotalCents < row.min_subtotal) {
    return { ok: false, message: `${row.code} needs a subtotal of ${money(row.min_subtotal)} or more.` };
  }
  const discount = row.kind === 'percent'
    ? Math.round((subtotalCents * row.value) / 100)
    : Math.min(row.value, subtotalCents);
  return { ok: true, code: row.code, discount, description: row.description };
}

export const SHIPPING_FLAT_CENTS = 900;
export const FREE_SHIPPING_OVER_CENTS = 12000;
export const TAX_RATE = 0.08;

function orderNumber() {
  const n = Math.floor(Math.random() * 90000) + 10000;
  return `BM-${new Date().getFullYear().toString().slice(2)}${String(new Date().getMonth() + 1).padStart(2, '0')}-${n}`;
}

/**
 * Place an order. Validates stock for every line inside one transaction and
 * decrements it, so two browsers cannot buy the last four orreries.
 */
export function createOrder({ customer, email, address, note = '', promo, items }) {
  const db = get();
  if (!Array.isArray(items) || items.length === 0) throw httpError(400, 'Your cart is empty.');
  for (const [field, label] of [['customer', 'a name'], ['email', 'an email address'], ['address', 'an address']]) {
    if (!String(customer && field === 'customer' ? customer : field === 'email' ? email : address || '').trim()) {
      throw httpError(400, `We need ${label} to send something.`);
    }
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email).trim())) throw httpError(400, 'That email address does not look deliverable.');

  db.exec('BEGIN IMMEDIATE');
  try {
    let subtotal = 0;
    const lines = [];
    for (const item of items) {
      const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
      const row = db.prepare('SELECT p.*, c.slug AS category_slug, c.name AS category_name FROM products p JOIN categories c ON c.id=p.category_id WHERE p.slug = ? AND p.active = 1').get(item.slug);
      if (!row) throw httpError(404, `We cannot find "${item.slug}" in the catalogue.`);
      if (row.stock < qty) {
        throw httpError(409, row.stock === 0
          ? `${row.name} has just been sold out. Something else from the shelf?`
          : `Only ${row.stock} × ${row.name} left on the shelf.`);
      }
      subtotal += row.price_cents * qty;
      lines.push({ row, qty });
    }

    let discount = 0;
    let promoCode = null;
    if (promo) {
      const check = checkPromo(promo, subtotal);
      if (!check.ok) throw httpError(400, check.message);
      discount = check.discount;
      promoCode = check.code;
    }

    const net = subtotal - discount;
    const shipping = net >= FREE_SHIPPING_OVER_CENTS ? 0 : SHIPPING_FLAT_CENTS;
    const tax = Math.round(net * TAX_RATE);
    const total = net + shipping + tax;
    const number = orderNumber();
    const status = ORDER_STATUSES[Math.floor(Math.random() * 2)];

    const insOrder = db.prepare(`INSERT INTO orders (number, customer, email, address, note, subtotal, discount, shipping, tax, total, promo_code, status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    const orderId = Number(insOrder.run(number, String(customer).trim(), String(email).trim(),
      String(address).trim(), String(note).trim(), subtotal, discount, shipping, tax, total, promoCode, status).lastInsertRowid);

    const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, sku, unit_cents, qty) VALUES (?,?,?,?,?,?)');
    const decStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    for (const { row, qty } of lines) {
      insItem.run(orderId, row.id, row.name, row.sku, row.price_cents, qty);
      decStock.run(qty, row.id);
    }
    db.exec('COMMIT');

    return getOrder(number);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getOrder(number) {
  const db = get();
  const order = db.prepare('SELECT * FROM orders WHERE number = ?').get(String(number).trim().toUpperCase());
  if (!order) return null;
  const items = db.prepare(`SELECT i.name, i.sku, i.unit_cents, i.qty, p.slug
    FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ? ORDER BY i.id`).all(order.id);
  return {
    number: order.number, customer: order.customer, email: order.email, address: order.address,
    note: order.note, status: order.status, placedAt: order.created_at,
    totals: {
      subtotal: money(order.subtotal), discount: money(order.discount),
      shipping: order.shipping === 0 ? '0.00' : money(order.shipping),
      shippingCents: order.shipping, tax: money(order.tax), total: money(order.total),
    },
    promo: order.promo_code,
    items: items.map((i) => ({ name: i.name, sku: i.sku, slug: i.slug, qty: i.qty, unit: money(i.unit_cents), line: money(i.unit_cents * i.qty) })),
  };
}

export function stats() {
  const db = get();
  const inventory = db.prepare(`SELECT COUNT(*) AS products, COALESCE(SUM(stock),0) AS units,
      COALESCE(SUM(CASE WHEN stock <= 8 THEN 1 ELSE 0 END),0) AS low,
      COALESCE(SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END),0) AS out
    FROM products WHERE active = 1`).get();
  const sales = db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS cents,
      COALESCE(SUM(discount),0) AS discounts, COALESCE(AVG(total),0) AS average
    FROM orders`).get();
  const lowStock = db.prepare(`SELECT p.sku, p.name, p.slug, p.stock, c.name AS category
    FROM products p JOIN categories c ON c.id=p.category_id
    WHERE p.active=1 AND p.stock <= 8 ORDER BY p.stock ASC, p.name LIMIT 12`).all()
    .map((r) => ({ sku: r.sku, name: r.name, slug: r.slug, stock: r.stock, category: r.category }));
  const recent = db.prepare(`SELECT number, customer, total, status, created_at, subtotal, discount FROM orders ORDER BY id DESC LIMIT 10`).all()
    .map((o) => ({ number: o.number, customer: o.customer, total: money(o.total), subtotal: money(o.subtotal),
                   discount: money(o.discount), status: o.status, at: o.created_at }));
  const byCategory = db.prepare(`SELECT c.name, COUNT(p.id) AS products, COALESCE(SUM(p.stock),0) AS units
    FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.active = 1
    GROUP BY c.id ORDER BY c.position`).all()
    .map((r) => ({ name: r.name, products: r.products, units: r.units }));
  return {
    inventory: { products: inventory.products, units: inventory.units, low: inventory.low, outOfStock: inventory.out },
    sales: { orders: Number(sales.orders), revenue: money(sales.cents), discounts: money(sales.discounts), average: money(Number(sales.average || 0)) },
    reviews: Number(db.prepare('SELECT COUNT(*) AS n FROM reviews').get().n),
    lowStock, recentOrders: recent, byCategory,
    shipping: { flat: money(SHIPPING_FLAT_CENTS), freeOver: money(FREE_SHIPPING_OVER_CENTS), taxRate: TAX_RATE },
  };
}

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
