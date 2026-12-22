// Every number that decides how it feels. Metres and seconds. Found with scripts/fair-weather-cat-sim.ts and by playing.
export const HORSE = {
  jump: 10.4, gravity: 30,
  back: 1.75, // height of the saddle
  front: 1.1, hind: 1.1, // hooves, either side of the saddle
  slow: 9, fast: 13.2, // cruising speed with no stride and with all of it
  eating: 0.74, waiting: 0.6,
  sees: 7.5, unsure: 0.68, // riderless and coming up to a fence
  look: 1.3, // how hard he tries to get under her
}
export const CAT = {
  leap: 9.6, carry: 0.65, push: 1.6, gravity: 26,
  open: 3.5, float: 0.32, sink: 2.7, drag: 0.8, dragRate: 1.7,
  tuck: 1.14, tuckRate: 2.6,
  reach: 1.15, // how near a bird has to be
  seat: 1.45, // lands properly
  grab: 2.35, // hangs on by whatever is there
  neat: 0.5,
  run: 5.5,
}
export const BOUNCE = { swallow: 9.4, goose: 12.4 }
export const WORTH = { swallow: 1, goose: 3 }
export const STORM = { start: 30, most: 42, speeds: [9.3, 10.4, 11.1, 11.45, 11.7], soak: 0.42, dry: 0.022, puddle: 0.2 }
