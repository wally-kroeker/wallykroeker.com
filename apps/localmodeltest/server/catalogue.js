// ---------------------------------------------------------------------------
// The Brass Menagerie - catalogue seed data
// Every product here is fictional, lovingly over-engineered, and lightly mad.
// ---------------------------------------------------------------------------

export const PALETTES = {
  brass:   { from: '#4a3418', to: '#8a6321', ink: '#f3d9a4' },
  teal:    { from: '#123c3f', to: '#2b6f6a', ink: '#d3f0e6' },
  plum:    { from: '#33163a', to: '#6a2f5c', ink: '#f2d6ee' },
  indigo:  { from: '#141a3d', to: '#33407e', ink: '#d8e0ff' },
  rust:    { from: '#4a1d14', to: '#94432a', ink: '#ffdcc6' },
  moss:    { from: '#1c3320', to: '#3f6b34', ink: '#dff3c9' },
  slate:   { from: '#232a33', to: '#4b5766', ink: '#e4ecf5' },
  ember:   { from: '#432410', to: '#8c4a1d', ink: '#ffe2b8' },
  midnight:{ from: '#0f1428', to: '#243066', ink: '#cfe0ff' },
  sage:    { from: '#2a3a30', to: '#5c7a63', ink: '#eaf5e6' },
};

export const CATEGORIES = [
  { slug: 'weatherworks',   name: 'Weatherworks',        glyph: 'cloud',
    blurb: 'Small meteorology for desks, windowsills and the deeply practical.' },
  { slug: 'clockwork',      name: 'Clockwork & Hours',   glyph: 'clock',
    blurb: 'Instruments that keep time, occasionally on purpose.' },
  { slug: 'botanicals',     name: 'Curious Botanicals',  glyph: 'leaf',
    blurb: 'Plants with opinions. Potted, packed and apologetic.' },
  { slug: 'domestic',       name: 'Domestic Sorcery',    glyph: 'kettle',
    blurb: 'Household objects that quietly do the thinking for you.' },
  { slug: 'ink',            name: 'Ink & Paper',         glyph: 'quill',
    blurb: 'Stationery for correspondents who mean it, or wish they did.' },
  { slug: 'celestial',      name: 'Celestial Wares',     glyph: 'star',
    blurb: 'For the study of very large things from very small rooms.' },
];

export const PRODUCTS = [];

const add = (p) => PRODUCTS.push({
  stock: 24, compareAt: null, featured: false, weightG: 900, ratingCount: 0,
  rating: 4.5, specs: [], ...p,
});

// --- Weatherworks ---------------------------------------------------------
add({
  sku: 'BRM-WW-001', slug: 'bottled-thunderhead', name: 'Bottled Thunderhead',
  tagline: 'A storm the size of a fist. Rumbles politely.', category: 'weatherworks',
  glyph: 'bolt', palette: 'midnight', price: 48, stock: 14, rating: 4.8, ratingCount: 213,
  madeIn: 'Reykjavík, IS', weightG: 1240, featured: true,
  tags: ['storm', 'desk', 'gift'],
  description: 'Caught above the North Atlantic on a Tuesday in October and settled into hand-blown borosilicate. Untwist the brass cap and a thunderhead the size of your fist unrolls across the desk, mutters once, and reassembles itself by morning. The rumble is deliberately tuned to the frequency of a distant train, so it never quite interrupts a conversation.',
  specs: [['Volume', '480 ml'], ['Light output', 'soft violet, flickering'], ['Rumble level', 'polite'], ['Batteries', 'none; it is weather']],
});
add({
  sku: 'BRM-WW-002', slug: 'folding-monsoon', name: 'The Folding Monsoon',
  tagline: 'Rain, on demand, one arm wide.', category: 'weatherworks',
  glyph: 'rain', palette: 'teal', price: 86, stock: 9, rating: 4.4, ratingCount: 96,
  madeIn: 'Kochi, IN', weightG: 2100, featured: true,
  tags: ['rain', 'portable', 'outdoors'],
  description: 'A palm-sized brass disc that unfolds into a private monsoon roughly one arm wide and two metres deep. Step beneath it and the noise of the street drops away entirely. Folds flat for the bus. Comes with a small canvas sleeve and one honest warning: it will not distinguish between a shower and a grudge.',
  specs: [['Rain footprint', '1.1 m diameter'], ['Drop rate', 'adjustable, 4 settings'], ['Folded size', '9 cm disc'], ['Drains into', 'nothing. Really.']],
});
add({
  sku: 'BRM-WW-003', slug: 'zephyr-bellows', name: 'Zephyr Bellows',
  tagline: 'One pump of a sea breeze.', category: 'weatherworks',
  glyph: 'wind', palette: 'sage', price: 32, stock: 41, rating: 4.2, ratingCount: 318,
  madeIn: 'Porto, PT', weightG: 540,
  tags: ['breeze', 'wooden', 'gift'],
  description: 'Carved from a single length of olive wood with a goatskin bladder. One firm pump releases a cool Atlantic gust across whatever you point it at: letters drying on a line, a sleeping cat, a first edition you were hoping would warp.',
  specs: [['Material', 'olive wood, goatskin'], ['Gust length', 'up to 3 m'], ['Sound', 'a distant, friendly sigh']],
});
add({
  sku: 'BRM-WW-004', slug: 'cumulus-table-lamp', name: 'Cumulus Table Lamp',
  tagline: 'A weather system, dimmable.', category: 'weatherworks',
  glyph: 'cloud', palette: 'indigo', price: 120, compareAt: 145, stock: 17, rating: 4.7, ratingCount: 154,
  madeIn: 'Copenhagen, DK', weightG: 3200, featured: true,
  tags: ['light', 'lamp', 'sleep'],
  description: 'Suspended in a walnut cradle, a small cumulus cloud glows from within and drifts a few centimetres east as you work. The dial at the base runs from storm-grey to noon-white, and the built-in drizzle setting produces about eleven minutes of rain per evening, which is exactly the amount people report sleeping better.',
  specs: [['Height', '24 cm'], ['Bulb', 'warm 2200K, dimmable'], ['Drizzle', '11 min/evening'], ['Power', 'USB-C']],
});
add({
  sku: 'BRM-WW-005', slug: 'barometer-of-moods', name: 'Barometer of Moods',
  tagline: 'Reads the room before you do.', category: 'weatherworks',
  glyph: 'gauge', palette: 'brass', price: 74, stock: 6, rating: 4.6, ratingCount: 207,
  madeIn: 'Glasgow, UK', weightG: 880,
  tags: ['brass', 'reading', 'analog'],
  description: 'Every barometer measures pressure. This one measures the particular heaviness that gathers over a dinner table. The needle rests at Fair, and drifts toward Squall on its own. Owners report it is uncannily accurate on the third day of a holiday.',
  specs: [['Dial', '80 mm, engraved brass'], ['Range', 'Fair to Squall'], ['Movement', 'patent, 1897 pattern'], ['Calibration', 'by feel']],
});
add({
  sku: 'BRM-WW-006', slug: 'jar-of-perpetual-december', name: 'Jar of Perpetual December',
  tagline: 'It snows inside. Only inside.', category: 'weatherworks',
  glyph: 'snow', palette: 'slate', price: 39, stock: 55, rating: 4.3, ratingCount: 442,
  madeIn: 'Tromsø, NO', weightG: 720,
  tags: ['winter', 'gift', 'glass'],
  description: 'A stoppered jar containing a permanent, waist-high blizzard. Hold it near a window and the room goes quiet in the specific way a December afternoon does. Do not open it indoors; we have seen what happens.',
  specs: [['Volume', '1.2 L'], ['Snow depth', 'waist-high, constant'], ['Temperature', 'a remembered -4°C'], ['Stopper', 'cork and pewter']],
});

// --- Clockwork & Hours ----------------------------------------------------
add({
  sku: 'BRM-CK-001', slug: 'apology-clock', name: 'The Apology Clock',
  tagline: 'Runs four minutes slow, on purpose.', category: 'clockwork',
  glyph: 'clock', palette: 'brass', price: 132, stock: 11, rating: 4.9, ratingCount: 188,
  madeIn: 'Geneva, CH', weightG: 1650, featured: true,
  tags: ['brass', 'time', 'kindness'],
  description: 'The most popular clock we have ever made, and the least efficient. It loses exactly four minutes an hour against nothing in particular, which buys the person winding it a small, unearned buffer before the day begins. Engraved on the back plate: "You have longer than you think."',
  specs: [['Movement', '8-day, hand-finished'], ['Drift', '-4 min / hour, deliberately'], ['Case', 'brushed brass, 140 mm'], ['Winding', 'weekly, clockwise']],
});
add({
  sku: 'BRM-CK-002', slug: 'hourglass-of-yesterdays-sand', name: 'Hourglass of Yesterday\'s Sand',
  tagline: 'Twenty minutes that belong to nobody.', category: 'clockwork',
  glyph: 'hourglass', palette: 'ember', price: 58, stock: 28, rating: 4.5, ratingCount: 131,
  madeIn: 'Marrakesh, MA', weightG: 610,
  tags: ['glass', 'gift', 'quiet'],
  description: 'The sand is amber, faintly warm, and never quite runs out of the top bulb no matter how many times you turn it. Clockmakers have stopped asking why. It marks twenty minutes, which is roughly how long an unattended thought lasts before it needs entertaining.',
  specs: [['Duration', '20 min, both ways'], ['Sand', 'amber, origin unknown'], ['Frame', 'walnut and brass'], ['Refill', 'not required, not possible']],
});
add({
  sku: 'BRM-CK-003', slug: 'metronome-for-long-letters', name: 'Metronome for Long Letters',
  tagline: 'Keeps the ink honest.', category: 'clockwork',
  glyph: 'metronome', palette: 'rust', price: 46, stock: 33, rating: 4.1, ratingCount: 88,
  madeIn: 'Vienna, AT', weightG: 780,
  tags: ['writing', 'wooden', 'rhythm'],
  description: 'Set the tempo and the metronome counts syllables rather than beats, giving your handwriting something to march to. Correspondents report fewer crossed-out words and considerably fewer second thoughts. Comes with a small felt hood so the neighbours can also cross things out.',
  specs: [['Tempo', '28-72 syllables/min'], ['Case', 'oiled beech'], ['Weight', 'sliding brass'], ['Hood', 'felt, removable']],
});
add({
  sku: 'BRM-CK-004', slug: 'wind-up-carousel', name: 'Wind-Up Carousel, Brass & Bone',
  tagline: 'Six horses. One of them is a whale.', category: 'clockwork',
  glyph: 'carousel', palette: 'plum', price: 95, stock: 4, rating: 4.8, ratingCount: 76,
  madeIn: 'Nuremberg, DE', weightG: 1420,
  tags: ['brass', 'mechanical', 'collector'],
  description: 'A fairground carousel the size of a dinner plate, cut and filed by hand over eleven weeks. Wind the key three turns and the whole thing turns for four minutes to a music-box waltz that we cannot identify and have stopped trying to. The whale is a family heirloom of the workshop.',
  specs: [['Diameter', '16 cm'], ['Run time', '4 min per wind'], ['Figures', '5 horses, 1 whale'], ['Tune', 'unidentified, in B-flat']],
});
add({
  sku: 'BRM-CK-005', slug: 'sundial-that-works-after-dark', name: 'Sundial That Works After Dark',
  tagline: 'Tells the time. Just not the useful kind.', category: 'clockwork',
  glyph: 'sun', palette: 'slate', price: 110, stock: 19, rating: 4.0, ratingCount: 63,
  madeIn: 'Ravello, IT', weightG: 2600,
  tags: ['stone', 'garden', 'irony'],
  description: 'A proper marble sundial with a proper gnomon, which by day reads the sun beautifully and by night reads the moon, the streetlamp, and — according to its documentation — "whatever you were thinking about instead." Cast in Ravello marble, heavy enough to stay put in a gale.',
  specs: [['Material', 'Ravello marble'], ['Diameter', '28 cm'], ['Reads', 'sun, moon, lamplight, moods'], ['Weight', '2.6 kg']],
});

// --- Curious Botanicals ---------------------------------------------------
add({
  sku: 'BRM-BT-001', slug: 'whispering-fern', name: 'Whispering Fern, Potted',
  tagline: 'Repeats what you said to the lamp.', category: 'botanicals',
  glyph: 'fern', palette: 'moss', price: 38, stock: 22, rating: 4.4, ratingCount: 174,
  madeIn: 'Cork, IE', weightG: 1500, featured: true,
  tags: ['plant', 'potted', 'secretive'],
  description: 'A fern with an excellent memory and a poor discretion policy. It whispers back, within an hour, anything said within two metres of it — usually at a more convenient moment, such as 3 a.m. Sold in a glazed pot with a felt liner. We strongly advise against telling it anything about the finances.',
  specs: [['Pot', '6" glazed stoneware'], ['Height', '40-55 cm'], ['Repetition delay', 'about 1 hour'], ['Volume', 'leaf rustle']],
});
add({
  sku: 'BRM-BT-002', slug: 'everbloom-moss-terrarium', name: 'Everbloom Moss Terrarium',
  tagline: 'Flowers four times a day. Never wilts.', category: 'botanicals',
  glyph: 'terrarium', palette: 'sage', price: 64, stock: 15, rating: 4.7, ratingCount: 205,
  madeIn: 'Portland, OR', weightG: 3400,
  tags: ['terrarium', 'low-maintenance', 'gift'],
  description: 'A sealed glass vessel holding one square metre of moss meadow that blooms at dawn, noon, dusk and — for reasons botanists decline to explain — 2 a.m. Water it once a decade. Genuinely the easiest living thing we stock, and the only plant we have ever sold that out-grows its own container.',
  specs: [['Vessel', 'hand-blown, 22 cm'], ['Bloom cycle', '4x daily'], ['Watering', 'once per decade'], ['Lifespan', 'indefinite, reportedly']],
});
add({
  sku: 'BRM-BT-003', slug: 'moonpetal-seeds', name: 'Moonpetal Seeds',
  tagline: 'Nine seeds. Bloom once, at midnight.', category: 'botanicals',
  glyph: 'flower', palette: 'plum', price: 22, stock: 62, rating: 4.2, ratingCount: 389,
  madeIn: 'Kyoto, JP', weightG: 40,
  tags: ['seeds', 'gift', 'night'],
  description: 'Packet of nine, tissue-lined, faintly luminous. Moonpetals take eleven months to arrive and then hold a single silver flower open for exactly one night before returning to seed. Gardeners who have managed to see one describe it as "the colour of a good idea."',
  specs: [['Seeds', '9 per packet'], ['First bloom', '11 months'], ['Bloom duration', 'one night'], ['Light', 'silver-white, self-generated']],
});
add({
  sku: 'BRM-BT-004', slug: 'grumbling-cactus', name: 'The Grumbling Cactus',
  tagline: 'Neglected by nobody. Commented on by everyone.', category: 'botanicals',
  glyph: 'cactus', palette: 'rust', price: 29, stock: 37, rating: 4.6, ratingCount: 511,
  madeIn: 'Oaxaca, MX', weightG: 1100,
  tags: ['plant', 'funny', 'low-light'],
  description: 'Grows slowly and complains constantly, in a low baritone that carries across a room. It objects to dust, to drafts, to your posture, and to the fact that you own a second cactus. Owners report it is the only houseplant that reliably asks how their day went.',
  specs: [['Pot', '5" terracotta'], ['Growth', '4 cm/year, reluctantly'], ['Complaints', 'daily, mostly unfounded'], ['Water', 'monthly']],
});
add({
  sku: 'BRM-BT-005', slug: 'lighthouse-fungus-kit', name: 'Lighthouse Fungus Kit',
  tagline: 'Grow your own light. Slowly.', category: 'botanicals',
  glyph: 'mushroom', palette: 'teal', price: 52, stock: 8, rating: 4.5, ratingCount: 142,
  madeIn: 'Bergen, NO', weightG: 1300,
  tags: ['kit', 'glow', 'science'],
  description: 'A grow-log of pale mycelium that emits a steady, readable green glow for nine weeks after inoculation — bright enough to read a chart by, dim enough to fall asleep beside. Includes the log, a spritz bottle, a laminated schedule and one page of warnings about the smell.',
  specs: [['Log', 'birch, inoculated'], ['Glow', '9 weeks, 12 lux'], ['Smell', 'honestly: like the sea'], ['Difficulty', 'gentle']],
});

// --- Domestic Sorcery -----------------------------------------------------
add({
  sku: 'BRM-DS-001', slug: 'cup-that-stirs-itself', name: 'Cup That Stirs Itself',
  tagline: 'Because you have other things to hold.', category: 'domestic',
  glyph: 'cup', palette: 'brass', price: 68, stock: 26, rating: 4.8, ratingCount: 267,
  madeIn: 'Stoke-on-Trent, UK', weightG: 980, featured: true,
  tags: ['tea', 'kitchen', 'gift'],
  description: 'A porcelain cup with a brass ring set into the base that sets any liquid turning at a lazy, perfect vortex — no clatter, no spoon, no reaching across the counter. Stops the moment you lift it. Holds 300 ml, which is enough tea and never too much tea.',
  specs: [['Capacity', '300 ml'], ['Vortex', 'self-setting, silent'], ['Dishwasher', 'no. Hand wash, hero.'], ['Base', 'brass ring, sealed']],
});
add({
  sku: 'BRM-DS-002', slug: 'candle-that-remembers', name: 'Candle That Remembers',
  tagline: 'Burns the scent of your best afternoon.', category: 'domestic',
  glyph: 'candle', palette: 'ember', price: 34, stock: 48, rating: 4.3, ratingCount: 356,
  madeIn: 'Grasse, FR', weightG: 420,
  tags: ['scent', 'gift', 'memory'],
  description: 'Light this once and the wax consults you. Within a minute it settles on the smell you were happiest in — woodsmoke, cut grass, somebody else\'s kitchen — and burns for sixty hours at that. Change your mind by relighting; it will argue, briefly, then comply.',
  specs: [['Burn time', '60 hours'], ['Wax', 'beeswax, unbleached'], ['Scent', 'recalled, not chosen'], ['Wick', 'cotton, self-trimming']],
});
add({
  sku: 'BRM-DS-003', slug: 'kettle-of-second-thoughts', name: 'Kettle of Second Thoughts',
  tagline: 'Boils exactly when you are sure.', category: 'domestic',
  glyph: 'kettle', palette: 'slate', price: 76, stock: 13, rating: 4.4, ratingCount: 119,
  madeIn: 'Sheffield, UK', weightG: 1900,
  tags: ['kitchen', 'copper', 'wise'],
  description: 'A copper kettle that waits. Fill it, set it down, and it will hold at 96°C until you have thought about it properly — sometimes eleven seconds, sometimes eleven minutes — then boil with perfect timing. Never again will you stand at the counter listening to a kettle you no longer need.',
  specs: [['Material', 'spun copper, lined'], ['Hold', '96°C, up to 40 min'], ['Capacity', '1.2 L'], ['Induction', 'no; gas or hob']],
});
add({
  sku: 'BRM-DS-004', slug: 'umbrella-for-one-and-a-dog', name: 'Umbrella for One Person and a Dog',
  tagline: 'Fifteen ribs. One wet nose.', category: 'domestic',
  glyph: 'umbrella', palette: 'teal', price: 88, stock: 7, rating: 4.9, ratingCount: 298,
  madeIn: 'Whitby, UK', weightG: 1250, featured: true,
  tags: ['rain', 'dogs', 'outdoors'],
  description: 'Properly large — 138 cm of waxed cotton pitched low enough to cover a human, a dog, and the polite distance between them. Fifteen fibreglass ribs, a handle shaped for a cold hand, and a small brass loop at the apex for the lead. Tested through three Whitby winters and one very determined storm.',
  specs: [['Canopy', '138 cm waxed cotton'], ['Ribs', '15 fibreglass'], ['Lead loop', 'cast brass'], ['Open time', 'one hand, ideally']],
});
add({
  sku: 'BRM-DS-005', slug: 'lantern-that-follows-you', name: 'The Lantern That Follows You',
  tagline: 'Lit ahead. By three steps. Politely.', category: 'domestic',
  glyph: 'lantern', palette: 'midnight', price: 105, stock: 10, rating: 4.6, ratingCount: 91,
  madeIn: 'Sado Island, JP', weightG: 2200,
  tags: ['light', 'walk', 'irony'],
  description: 'A paper-and-ash lantern that keeps a courteous three paces ahead of whoever carries it, illuminating the path on dark lanes and stairs. It will not go down a road you have already decided not to walk. Runs eleven hours on a fold of charged amber glass.',
  specs: [['Frame', 'ash and washi'], ['Lead distance', '3 paces, constant'], ['Runtime', '11 hours'], ['Charge', 'induction plate, 90 min']],
});

// --- Ink & Paper ----------------------------------------------------------
add({
  sku: 'BRM-IP-001', slug: 'invisible-ink-for-apologies', name: 'Invisible Ink for Apologies',
  tagline: 'Say it now. Read it in the morning.', category: 'ink',
  glyph: 'ink', palette: 'indigo', price: 18, stock: 88, rating: 4.1, ratingCount: 623,
  madeIn: 'Lisbon, PT', weightG: 90,
  tags: ['writing', 'gift', 'secret'],
  description: 'A glass dipper bottle of ink that appears only under warm lamplight or the flat of a thumb. Useful for notes left on kitchen counters that you would rather not have read by the post. One bottle writes roughly forty apologies; we have never had a customer need more.',
  specs: [['Volume', '25 ml'], ['Reveal', 'warmth or friction'], ['Bottle', 'glass with dipper'], ['Shelf life', 'nine years, oddly']],
});
add({
  sku: 'BRM-IP-002', slug: 'ledger-of-unsent-letters', name: 'Ledger of Unsent Letters',
  tagline: 'Two hundred pages for the ones you will not post.', category: 'ink',
  glyph: 'book', palette: 'rust', price: 42, stock: 31, rating: 4.7, ratingCount: 244,
  madeIn: 'Florence, IT', weightG: 760,
  tags: ['notebook', 'leather', 'writing'],
  description: 'Bound in oiled buckram with a linen thread stitch, filled with 120 gsm paper that takes fountain ink without a single ghost line. The first page is pre-printed with an address you will never use. Buyers report writing more truth in this book than in any other, including their diaries.',
  specs: [['Pages', '200, 120 gsm'], ['Paper', 'mould-made, cotton rag'], ['Binding', 'linen thread, lays flat'], ['Size', 'A5']],
});
add({
  sku: 'BRM-IP-003', slug: 'cartographers-blank-map', name: 'Cartographer\'s Blank Map',
  tagline: 'Unmapped on purpose. Yours to fill.', category: 'ink',
  glyph: 'map', palette: 'sage', price: 56, stock: 24, rating: 4.5, ratingCount: 137,
  madeIn: 'Bristol, UK', weightG: 340,
  tags: ['map', 'paper', 'travel'],
  description: 'A single sheet, 70 by 50 cm, printed with an empty graticule and a generous coastline of nothing. Deckle-edged, acid-free, sized for one long afternoon and one honest exaggeration. Roll it or frame it; either way, somewhere out there is a place that is not on any map yet.',
  specs: [['Sheet', '70 x 50 cm'], ['Paper', '300 gsm, deckled'], ['Grid', 'engraved, 5-degree'], ['Framing', 'suitable']],
});
add({
  sku: 'BRM-IP-004', slug: 'letterpress-stamps-set-of-twelve', name: 'Letterpress Postal Stamps, Set of 12',
  tagline: 'For mail that deserves an occasion.', category: 'ink',
  glyph: 'stamp', palette: 'plum', price: 27, stock: 44, rating: 4.4, ratingCount: 186,
  madeIn: 'Antwerp, BE', weightG: 260,
  tags: ['stationery', 'gift', 'letterpress'],
  description: 'Twelve polymer dies mounted in brass sorts, covering every ordinary piece of news worth exaggerating: Birthday, Welcome Back, Sorry About The Roof, I Have Arrived, Do Not Open Yet. Ink them with your own pad and press them into wax, or into the shoulder of an envelope.',
  specs: [['Dies', '12 polymer, brass-mounted'], ['Type height', 'standard letterpress'], ['Ink', 'your own'], ['Case', 'oiled beech, felt-lined']],
});

// --- Celestial Wares ------------------------------------------------------
add({
  sku: 'BRM-CW-001', slug: 'long-focus-pocket-telescope', name: 'Long-Focus Pocket Telescope',
  tagline: 'Eighty centimetres. One pocket. Saturn.', category: 'celestial',
  glyph: 'telescope', palette: 'midnight', price: 148, stock: 12, rating: 4.8, ratingCount: 173,
  madeIn: 'Jena, DE', weightG: 680, featured: true,
  tags: ['optics', 'travel', 'stars'],
  description: 'Draws out to 80 cm of focal length from a brass tube no longer than a fountain pen when collapsed. Enough reach for the rings of Saturn, the belts of Jupiter, and the surface detail of a lighthouse four kilometres down the coast. Includes a folding chin rest, which looks absurd and is essential.',
  specs: [['Focal length', '15-80 cm, extending'], ['Aperture', '42 mm'], ['Eyepieces', '25 mm and 10 mm'], ['Tripod', 'threaded, sold separately']],
});
add({
  sku: 'BRM-CW-002', slug: 'star-chart-of-places-you-have-been', name: 'Star Chart of Places You Have Been',
  tagline: 'The sky above every address. Framed.', category: 'celestial',
  glyph: 'chart', palette: 'indigo', price: 44, stock: 29, rating: 4.9, ratingCount: 208,
  madeIn: 'Edinburgh, UK', weightG: 520,
  tags: ['gift', 'custom', 'personalised'],
  description: 'Tell us a date and a town and we engrave the exact sky overhead at that moment — a first house, a hospital corridor, a night on a ferry. Printed in silver on midnight-blue cotton rag and finished with a hairline brass frame. Popular as a gift; dangerous as a surprise.',
  specs: [['Size', '30 x 30 cm'], ['Ink', 'silver on midnight rag'], ['Frame', 'brass hairline, 12 mm'], ['Personalisation', 'date + coordinates']],
});
add({
  sku: 'BRM-CW-003', slug: 'moon-jar-empty', name: 'Moon Jar, Empty',
  tagline: 'Holds nothing, handsomely.', category: 'celestial',
  glyph: 'moon', palette: 'slate', price: 26, stock: 71, rating: 4.3, ratingCount: 495,
  madeIn: 'Icheon, KR', weightG: 890,
  tags: ['ceramic', 'decor', 'gift'],
  description: 'The traditional moon jar: two half-thrown bowls joined at the waist, glazed in a white so uneven it looks decided by hand — because it was. Empty, as advertised, and better for it. Holds keys, paperclips, or absolutely nothing at all, which is the whole point of the thing.',
  specs: [['Height', '18 cm'], ['Glaze', 'rice-white, uneven'], ['Weight', '890 g'], ['Contents', 'none required']],
});
add({
  sku: 'BRM-CW-004', slug: 'desk-orrery-three-planets', name: 'Desk Orrery, Three Planets',
  tagline: 'A solar system with opinions about scale.', category: 'celestial',
  glyph: 'orrery', palette: 'brass', price: 210, compareAt: 245, stock: 3, rating: 5.0, ratingCount: 64,
  madeIn: 'Prague, CZ', weightG: 3800,
  tags: ['brass', 'collector', 'mechanical'],
  description: 'Three planets on brass arms, geared so that their ratios are correct and their sizes are not — the maker\'s note reads: "at true scale you would need a room and a very long patience." Hand-cut gears, felt-padded base, and a small key that turns the whole system for a year of model time.',
  specs: [['Base', 'ebonised beech, 22 cm'], ['Arms', 'cut brass, 3 planets'], ['Gearing', 'true orbital ratios'], ['Assembly', 'delivered built']],
});
add({
  sku: 'BRM-CW-005', slug: 'compass-that-points-to-home', name: 'Compass That Points to Home',
  tagline: 'Calibrated once, to one address.', category: 'celestial',
  glyph: 'compass', palette: 'moss', price: 98, stock: 16, rating: 4.7, ratingCount: 158,
  madeIn: 'Pembroke, UK', weightG: 340,
  tags: ['brass', 'gift', 'personalised'],
  description: 'A pocket compass whose needle refuses north and instead insists, gently and permanently, on one set of coordinates. Set at purchase to an address of your choosing. Engraved lid, weighted base, and a needle that will always, eventually, be right.',
  specs: [['Case', '80 mm brass, hinged'], ['Setting', 'one address, permanent'], ['Needle', 'jewelled, damped'], ['Lid', 'engraved, free text']],
});

export default { PALETTES, CATEGORIES, PRODUCTS };
