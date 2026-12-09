#!/usr/bin/env node
// Rebuild the catalogue from scratch:  node server/seed.js --force
import { rmSync } from 'node:fs';
import { open, DB_PATH, count } from './db.js';

const force = process.argv.includes('--force');
console.log(`Brass Menagerie — seeding ${DB_PATH}${force ? ' (force)' : ''}`);
if (force) { try { rmSync(DB_PATH, { force: true }); } catch {} }
open({ forceSeed: force });
const s = { products: count('products'), categories: count('categories'), reviews: count('reviews'), codes: count('promo_codes') };
console.log('  now holding:', JSON.stringify(s));
console.log('Done. Start the shop with: npm start');
