// Deterministic, seeded review generation so the shop looks lived-in
// without shipping 1,200 rows of lorem ipsum.

const AUTHORS = [
  'M. Okonkwo', 'Priya R.', 'Tobias Lund', 'Halima S.', 'Gus Fenwick',
  'Nora Beckett', 'R. Alvarez', 'Jun-ho P.', 'Edda M.', 'Cormac Dwyer',
  'Sylvie Marchand', 'Wren Halloway', 'D. Petrossian', 'Anselm Rook',
  'Beatriz Cardoso', 'T. Whitlock', 'Mirembe K.', 'Otto Sander',
  'Lucia Ferrari', 'Bram de Vries', 'Ines Boulangier', 'Kwame A.',
  'Signe Holm', 'Elias Vance',
];

const TITLES = [
  'Better in the room', 'Worth every krone', 'Odd, and I mean that warmly',
  'Three weeks in', 'The gift that landed', 'Replaced a broken thing',
  'Arrived early, wrapped like a secret', 'It works. It really works.',
  'Second one bought', 'Not what I expected', 'The workshop notes are lovely',
  'A present that got a reaction',
];

const BODIES = [
  'Ordered on a whim on the Thursday and it turned up Tuesday, packed in wood wool and a hand-written card. It has been on the desk ever since and I keep forgetting to tell people about it.',
  'I was sceptical about the price and then it arrived and I understood the price. Small details everywhere, including one that no customer asked for and everybody wants.',
  'It does exactly one thing and does not try to be an app. That is the entire appeal. My partner has taken an interest and we are no longer speaking about it.',
  'Packaging alone deserved five stars. There is a little diagram inside showing how to use it properly, drawn by someone who clearly enjoys their work.',
  'Slightly absurd. Genuinely useful. My inbox is now full of photographs of it, which is the only review metric I still trust.',
  'Three weeks of use, no faults. One of the parts runs warm, which the enclosed note warns you about, so that is on me for not reading.',
  'Bought as a birthday present for someone who has everything and who normally hates presents. It went down very well indeed.',
  'It arrived with a crack in the outer box and a spare component in a separate little bag, with an apology slipped underneath. Faultless, in the end.',
  'I have owned it long enough now that I have stopped noticing it, which I think is the highest praise an object like this can get.',
  'Honestly? Not sure I need it. But I want it, and I have decided those are the same feeling.',
  'The instruction card says "if in doubt, turn it slowly". After a fortnight I can confirm this is sound advice about most things.',
  'Second purchase from this workshop. The consistency of the finish across both orders is what keeps me coming back.',
];

const HANDWRITTEN = {
  'bottled-thunderhead': [
    [5, 'Loud, then polite', 'It rumbled at 4am and I lay there grinning like an idiot. The reassembly in the morning is the best part — the cloud folds itself back into the glass without being asked.'],
    [5, 'Finally, a storm with manners', 'Bought it for a friend who moved to a flat with no windows. She writes every Christmas. The thunder is about the volume of a book being dropped two rooms away, which is perfect.'],
    [4, 'Heavy for its size', 'No complaints about the storm, only that the jar weighs more than you expect. My wrist noticed before I did.'],
  ],
  'apology-clock': [
    [5, 'It gave me four minutes', 'That is the review. Four minutes, every hour, of unearned time. I did not know how much I needed the permission until I had it on the wall.'],
    [5, 'Engraving is perfect', 'The message on the back plate is struck, not printed, so it catches the light. My father has one in his workshop and will not discuss it.'],
  ],
  'cup-that-stirs-itself': [
    [5, 'The vortex is hypnotic', 'I have watched it stir for a while instead of working. That may be a flaw. I am keeping it either way.'],
    [5, 'Hand wash, no complaints', 'The care instructions are on the base and they are honest about it. It stirs silently, which I did not believe was possible in a kitchen.'],
  ],
  'umbrella-for-one-and-a-dog': [
    [5, 'Both of us stayed dry', 'Fifteen ribs is not a marketing number, it is a fact of the weather. The brass loop for the lead is a small piece of genius.'],
    [5, 'Survived Whitby', 'Took it through a proper gale on the cliff path. Ribs flexed, nothing snapped, and the dog looked delighted and dry, which is the ambition.'],
  ],
  'whispering-fern': [
    [4, 'It repeated my bank details', 'At 3am. In a whisper. Do not tell it anything at night, whatever you do. Otherwise a beautiful plant.'],
    [5, 'A houseplant with a personality', 'Mine favours the phrase "well, anyway". The pot is lovely and the drainage dish is a good, unfussy design.'],
  ],
  'long-focus-pocket-telescope': [
    [5, 'Saturn, from a balcony', 'Took four attempts to focus and then the rings were simply there. The chin rest looks ridiculous and I will not be travelling without it.'],
    [4, 'Learn patience first', 'Hand-held at 80cm is a challenge, and the notes say so. Get a thread and a tripod or you will be shaking at the good parts.'],
  ],
  'cumulus-table-lamp': [
    [5, 'The drizzle setting changed things', 'Eleven minutes of rain a night is a small, strange comfort. The cloud drifts east while I read and I have stopped checking whether it is real.'],
  ],
  'folding-monsoon': [
    [4, 'A private weather system', 'Noise drops away completely under it, which is the part nobody mentions. Folds flat for the bus, as promised.'],
  ],
  'desk-orrery-three-planets': [
    [5, 'The ratios are right', 'You can feel the gearing through the key. At true scale you would indeed need a room, so I am grateful for the maker\'s judgement.'],
  ],
  'lantern-that-follows-you': [
    [5, 'Three paces, every time', 'Walked the coast path at midnight in no wind and it held station like a patient dog. Never once led me down a road I had decided against.'],
  ],
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const pick = (arr, r) => arr[Math.floor(r() * arr.length)];

/** Build review rows for a product. Returns [{author, rating, title, body, daysAgo}]. */
export function reviewsFor(product) {
  const rows = [];
  const hand = HANDWRITTEN[product.slug] || [];
  hand.forEach(([rating, title, body], i) => {
    rows.push({ author: pick(AUTHORS, rng(hash(product.slug + i))), rating, title, body, daysAgo: 3 + i * 11 });
  });

  const count = Math.max(2, Math.min(6, Math.round(Math.log10(product.ratingCount + 10) * 3)));
  for (let i = 0; i < count; i++) {
    const r = rng(hash(`${product.sku}#${i}`));
    // Skew stars toward the product's own rating so the average roughly holds.
    const drift = product.rating >= 4.5 ? 0 : product.rating >= 4.2 ? -1 : 1;
    const rating = Math.max(3, Math.min(5, Math.round(product.rating) + (r() < 0.65 ? 0 : drift)));
    rows.push({
      author: pick(AUTHORS, r),
      rating,
      title: pick(TITLES, r),
      body: pick(BODIES, r),
      daysAgo: 6 + Math.floor(r() * 300),
    });
  }
  return rows;
}

export const PROMO_SEED = [
  { code: 'ODDHARBOR10', kind: 'percent', value: 10, minSubtotal: 0,
    description: 'Ten parts of the old harbour fund. 10% off.' },
  { code: 'WINTERWORKS', kind: 'fixed', value: 1500, minSubtotal: 9000,
    description: '15.00 off orders over 90.00.' },
  { code: 'HANDSFIRST', kind: 'percent', value: 15, minSubtotal: 15000,
    description: '15% off orders over 150.00, for the well-stocked desk.' },
];

export const ORDER_STATUSES = ['packed', 'at the workshop', 'on a lorry', 'out for delivery', 'delivered'];
