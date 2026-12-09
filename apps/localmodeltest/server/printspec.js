// ---------------------------------------------------------------------------
// The Brass Menagerie - print specifications (the maker's layer)
// Products rated "printable now" in docs/PRINTING.md. Attached to every API
// product response as `print` (or null). Fiction stays honest: these are the
// parts we can actually make on the U1; the impossible stays impossible.
// ---------------------------------------------------------------------------

export const PRINTSPEC = {
  'apology-clock': {
    material: 'Brass-filled PLA', finish: 'sanded + brass-brushed to a hand finish',
    printTimeHrs: 4, model: 'models/gen_apology_clock.py',
    note: 'Three parts: case, bezel, dial ring. Movement is off-the-shelf; the drift is ours.',
  },
  'umbrella-for-one-and-a-dog': {
    material: 'TPU canopy over printed ribs', finish: 'cast-brass apex loop, polished',
    printTimeHrs: 14,
    note: 'Fifteen ribs. Tested through three Whitby winters (in the fiction; we test in the slicer).',
  },
  'cup-that-stirs-itself': {
    material: 'PLA Basic cup, brass-filled ring', finish: 'food-safe coating on the cup interior',
    printTimeHrs: 6,
    note: 'Hand wash. The ring has opinions about a dishwasher.',
  },
  'moon-jar-empty': {
    material: 'Marble-look PLA', finish: 'spiralised, left deliberately uneven',
    printTimeHrs: 9,
    note: 'Empty, as advertised, and better for it.',
  },
  'letterpress-stamps-set-of-twelve': {
    material: 'PLA dies on brass-filled sorts', finish: 'four toolheads, one plate',
    printTimeHrs: 7,
    note: 'The U1 showpiece: every die in its own colour, no purge tower.',
  },
  'wind-up-carousel': {
    material: 'Brass-filled PLA + one silk-gold horse', finish: 'four-colour plate',
    printTimeHrs: 16,
    note: 'Six horses. One of them is a whale. Wind: three turns, no more.',
  },
  'metronome-for-long-letters': {
    material: 'Brass-filled PLA', finish: 'pendulum weight in second colour',
    printTimeHrs: 5,
    note: 'Tempo 40–80 syllables per minute. The felt hood stays felt.',
  },
  'sundial-that-works-after-dark': {
    material: 'Marble-look PLA', finish: 'gnomon angle calibrated to your latitude',
    printTimeHrs: 8,
    note: 'Heavy enough to stay put in a gale. Night readings are not the workshop’s responsibility.',
  },
  'lantern-that-follows-you': {
    material: 'White translucent panels, wood-look frame', finish: 'ash-look grain, matte',
    printTimeHrs: 6,
    note: 'It keeps a courteous three paces. Eleven hours on a charge of amber glass (in the fiction).',
  },
};