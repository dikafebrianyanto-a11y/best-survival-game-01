// A small seeded random generator (xorshift32 with a Weyl-sequence stir): the
// same seed deals the same clearing, which is what makes the screenshot scenes
// repeatable and the graded runs byte-identical.

export function createRandom(seed) {
  let s = (seed | 0) || 0x9e3779b9;
  let w = 0;
  return function random() {
    w = (w + 0x9e3779b9) | 0;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    const mixed = (s + w) | 0;
    return ((mixed >>> 0) / 4294967296);
  };
}

/** An integer in [min, max] from the same stream. */
export function pickInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
