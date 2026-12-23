// The decisions behind a row-group capture, kept free of CDP so they can be tested.
// Boxes are { x, y, width, height } in CSS pixels, as getBoundingClientRect gives them.

import { Script } from 'node:vm';

// Rows sit on fractional pixels, so neighbours can "overlap" by less than one.
const TOLERANCE = 1;

const right = b => b.x + b.width;
const bottom = b => b.y + b.height;

export const overlaps = (a, b) =>
  Math.min(right(a), right(b)) - Math.max(a.x, b.x) > TOLERANCE
  && Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y) > TOLERANCE;

const inside = (inner, outer) =>
  inner.x >= outer.x - TOLERANCE && inner.y >= outer.y - TOLERANCE
  && right(inner) <= right(outer) + TOLERANCE && bottom(inner) <= bottom(outer) + TOLERANCE;

export function clipAround(rows, pad = 0) {
  const x = Math.min(...rows.map(r => r.x)) - pad;
  const y = Math.min(...rows.map(r => r.y)) - pad;
  return {
    x, y,
    width: Math.max(...rows.map(right)) + pad - x,
    height: Math.max(...rows.map(bottom)) + pad - y,
  };
}

// Computed colours are rgb() when opaque, so only a fourth, zero component means
// see-through: rgb(0, 0, 0) is solid black.
const isTransparent = colour => /^transparent$|^rgba\([^)]*, 0\)$|\/ 0\)$/.test(colour);

// Why this clip must not be captured, or null when it is safe. A clip is a
// rectangle over the composited page, so anything on top of the rows, or beside
// them, ends up in the image. When in doubt, refuse.
//   strays:   names of whatever hit-testing found over the group that is neither
//             a row nor a background the rows sit on. Gaps between rows are fine.
//   overlays: visible fixed or sticky elements in front of the rows or beside them,
//             which plain hit-testing misses when they set pointer-events: none. Empty transparent ones are common in themes
//             and harmless.
export function clipProblem({ count, rows, pad = 0, container, strays, overlays }) {
  if (rows.length < count) return `only ${rows.length} of ${count} rows found`;
  const clip = clipAround(rows, pad);
  if (!inside(clip, container)) return 'the rows do not fit in the visible part of their scroll container';
  if (strays.length) return `covered by ${[...new Set(strays)].join(', ')}`;
  const over = overlays.filter(o => (o.hasContent || !isTransparent(o.background)) && overlaps(o, clip));
  if (over.length) return `overlapped by ${over.map(o => o.name).join(', ')}`;
  return null;
}

// Polling treats a throwing predicate as "not ready yet", so one that cannot even
// parse would only show up as a timeout. Parsed the way pollUntil evaluates it.
export const wrapPredicate = predicate => `(() => (${predicate}))()`;

export function predicateError(predicate) {
  try { new Script(wrapPredicate(predicate)); return null; } catch (e) { return e.message; }
}
