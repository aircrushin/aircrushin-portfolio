import type { WorkItem } from '../data/works';

export type FormationMode = 'constellation' | 'grid' | 'orbit';

export interface PlateTarget {
  x: number;
  y: number;
  rot: number;
  width: number;
  height: number;
  stagger: number;
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getPlateDimensions(work: WorkItem, index: number, viewportW: number): { width: number; height: number } {
  const isCompact = viewportW < 768;
  if (isCompact) {
    const w = index === 0 ? 256 : 228;
    return { width: w, height: Math.round(w * 0.625 + 68) };
  }
  if (index === 0) {
    return { width: 348, height: 286 };
  }
  if (work.featured) {
    return { width: 304, height: 258 };
  }
  if (work.status === 'archive') {
    return { width: 256, height: 226 };
  }
  return { width: 274, height: 238 };
}

// Hand-curated opening gallery slots around (0, 0) for immediate first-frame wow factor
// Guaranteed non-overlapping on 1440x900 with 5 plates completely inside & 4 peeking at edges
const HERO_SLOTS: Array<{ x: number; y: number; rot: number }> = [
  { x: 0, y: -12, rot: -0.7 },       // 0: Centerpiece (Lucids)
  { x: -376, y: -158, rot: -2.2 },   // 1: Upper-Left
  { x: 382, y: -154, rot: 2.0 },     // 2: Upper-Right
  { x: -384, y: 152, rot: 1.7 },     // 3: Lower-Left
  { x: 388, y: 156, rot: -2.1 },     // 4: Lower-Right
  { x: -724, y: -6, rot: -1.5 },     // 5: Left Wing
  { x: 728, y: 8, rot: 2.2 },        // 6: Right Wing
  { x: -16, y: -328, rot: 1.3 },     // 7: North Crown
  { x: 18, y: 316, rot: -1.4 },      // 8: South Anchor
];

export function computeFormation(
  works: WorkItem[],
  mode: FormationMode,
  viewportW: number,
  viewportH: number
): Map<string, PlateTarget> {
  const targets = new Map<string, PlateTarget>();
  const n = works.length;
  if (n === 0) return targets;

  const isCompact = viewportW < 768;
  const scaleX = isCompact ? 0.62 : Math.min(1.06, Math.max(0.84, viewportW / 1440));
  const scaleY = isCompact ? 0.78 : Math.min(1.06, Math.max(0.84, viewportH / 900));

  if (mode === 'grid') {
    const cols = Math.max(1, isCompact ? Math.min(2, n) : n <= 2 ? n : n <= 6 ? 3 : n <= 12 ? 4 : 5);
    const cellW = isCompact ? 250 : 326;
    const cellH = isCompact ? 236 : 284;
    const rows = Math.ceil(n / cols);
    works.forEach((work, i) => {
      const dim = getPlateDimensions(work, i, viewportW);
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rowCount = row === rows - 1 ? n - row * cols : cols;
      const x = (col - (rowCount - 1) / 2) * cellW;
      const y = (row - (rows - 1) / 2) * cellH;
      targets.set(work.id, {
        x,
        y,
        rot: 0,
        width: dim.width,
        height: dim.height,
        stagger: i * 0.022,
      });
    });
    return targets;
  }

  if (mode === 'orbit') {
    works.forEach((work, i) => {
      const dim = getPlateDimensions(work, i, viewportW);
      if (i === 0) {
        targets.set(work.id, {
          x: 0,
          y: 0,
          rot: 0,
          width: dim.width,
          height: dim.height,
          stagger: 0,
        });
        return;
      }
      const ring1Count = Math.min(7, n - 1);
      if (i <= ring1Count) {
        const angle = ((i - 1) / ring1Count) * Math.PI * 2 - Math.PI / 2;
        const rx = (isCompact ? 280 : 475) * scaleX;
        const ry = (isCompact ? 260 : 320) * scaleY;
        const x = Math.cos(angle) * rx;
        const y = Math.sin(angle) * ry;
        const rot = Math.sin(angle) * 5.2;
        targets.set(work.id, {
          x,
          y,
          rot,
          width: dim.width,
          height: dim.height,
          stagger: i * 0.025,
        });
      } else {
        const idx2 = i - ring1Count - 1;
        const ring2Count = Math.max(1, n - 1 - ring1Count);
        const ring = idx2 < 12 ? 0 : 1;
        const ringTotal = ring === 0 ? Math.min(12, ring2Count) : Math.max(1, ring2Count - 12);
        const localIdx = ring === 0 ? idx2 : idx2 - 12;
        const angle = (localIdx / ringTotal) * Math.PI * 2 + (ring === 0 ? 0.25 : 0.62);
        const rx = (ring === 0 ? 865 : 1210) * (isCompact ? 0.68 : scaleX);
        const ry = (ring === 0 ? 595 : 835) * (isCompact ? 0.72 : scaleY);
        targets.set(work.id, {
          x: Math.cos(angle) * rx,
          y: Math.sin(angle) * ry,
          rot: Math.cos(angle) * 4.5,
          width: dim.width,
          height: dim.height,
          stagger: i * 0.02,
        });
      }
    });
    return targets;
  }

  // Default: Curated Spatial Constellation
  if (n <= 4) {
    const spread = isCompact ? 245 : 356;
    works.forEach((work, i) => {
      const dim = getPlateDimensions(work, i, viewportW);
      const seed = hashStr(work.slug);
      const x = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
      const y = n === 1 ? 0 : (i % 2 === 0 ? -36 : 36);
      const rot = ((seed % 7) - 3) * 0.75;
      targets.set(work.id, {
        x,
        y,
        rot,
        width: dim.width,
        height: dim.height,
        stagger: i * 0.03,
      });
    });
    return targets;
  }

  works.forEach((work, i) => {
    const dim = getPlateDimensions(work, i, viewportW);
    const seed = hashStr(work.slug);
    if (i < HERO_SLOTS.length) {
      const slot = HERO_SLOTS[i];
      targets.set(work.id, {
        x: slot.x * scaleX,
        y: slot.y * scaleY,
        rot: slot.rot,
        width: dim.width,
        height: dim.height,
        stagger: i * 0.025,
      });
    } else {
      // Outer elliptic gallery wings — evenly spaced on concentric rings so nothing ever dead-stacks
      const outerIdx = i - HERO_SLOTS.length;
      const outerTotal = n - HERO_SLOTS.length;
      const ring = outerIdx < 11 ? 0 : 1;
      const ringCount = ring === 0 ? Math.min(11, outerTotal) : Math.max(1, outerTotal - 11);
      const posInRing = ring === 0 ? outerIdx : outerIdx - 11;
      const angle = (posInRing / ringCount) * Math.PI * 2 + (ring === 0 ? 0.31 : 0.78);
      const rx = (ring === 0 ? 960 : 1290) * scaleX;
      const ry = (ring === 0 ? 580 : 790) * scaleY;
      const jitterX = ((seed % 37) - 18) * 1.4;
      const jitterY = (((seed >> 4) % 33) - 16) * 1.3;
      const rot = ((seed % 9) - 4) * 0.85;
      targets.set(work.id, {
        x: Math.cos(angle) * rx + jitterX,
        y: Math.sin(angle) * ry + jitterY,
        rot,
        width: dim.width,
        height: dim.height,
        stagger: i * 0.018,
      });
    }
  });

  return targets;
}
