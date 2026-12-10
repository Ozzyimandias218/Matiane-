import { EraLighting, GeneratedQuestion, Monarch } from '../types/game';

export type QuestionArtifactKind = 'stone' | 'manuscript' | 'banner';

/**
 * Maps each monarch's chronological era to its physical question artifact:
 * - Antiquity (< 500 AD): carved stone tablet
 * - Medieval / Early Modern (500 - 1699): illuminated manuscript page with decorative initial
 * - Late Modern (>= 1700): painted royal banner
 */
export function getQuestionArtifactKind(startYear: number): QuestionArtifactKind {
  if (startYear < 500) return 'stone';
  if (startYear < 1700) return 'manuscript';
  return 'banner';
}

export interface SkyPalette {
  bands: string[];
  starOpacity: number;
  cloudFill: string;
  mountainMain: string;
  mountainLit: string;
  snowCap: string;
  hillFill: string;
  roadCurb: string;
  roadFill: string;
  roadShadow: string;
  groundFill: string;
}

export const SKY_PALETTES: Record<EraLighting, SkyPalette> = {
  dawn: {
    bands: [
      '#15132e',
      '#1d1a3d',
      '#28234c',
      '#392d59',
      '#513863',
      '#6d4468',
      '#8c5368',
      '#ab6563',
      '#c77b5e',
      '#de945c',
      '#ebb065',
    ],
    starOpacity: 0.72,
    cloudFill: '#e6cfe0',
    mountainMain: '#705269',
    mountainLit: '#946c78',
    snowCap: '#f5eae6',
    hillFill: '#543c4a',
    roadCurb: '#c4a688',
    roadFill: '#6b5546',
    roadShadow: '#8c725e',
    groundFill: '#4d3b32',
  },
  golden: {
    bands: [
      '#181230',
      '#231838',
      '#321e3f',
      '#462642',
      '#5c2e43',
      '#753944',
      '#904744',
      '#aa5847',
      '#bf6c4b',
      '#d08153',
      '#dc945d',
    ],
    starOpacity: 0.82,
    cloudFill: '#d7c9df',
    mountainMain: '#8b5542',
    mountainLit: '#a66a4c',
    snowCap: '#f2e6d8',
    hillFill: '#6b3e36',
    roadCurb: '#bfa180',
    roadFill: '#685240',
    roadShadow: '#8b6f56',
    groundFill: '#523f31',
  },
  dusk: {
    bands: [
      '#110d24',
      '#191230',
      '#241638',
      '#341b3d',
      '#472140',
      '#5c2941',
      '#733341',
      '#8a3f42',
      '#9f4d44',
      '#b35f48',
      '#c2734d',
    ],
    starOpacity: 0.92,
    cloudFill: '#c7b5d4',
    mountainMain: '#633c44',
    mountainLit: '#824e50',
    snowCap: '#e4d5cf',
    hillFill: '#492b33',
    roadCurb: '#ab8f76',
    roadFill: '#57443a',
    roadShadow: '#785e4d',
    groundFill: '#42322b',
  },
};

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    ((1 << 24) | (clamp(r) << 16) | (clamp(g) << 8) | clamp(b))
      .toString(16)
      .slice(1)
  );
}

export function lerpHexColor(hexA: string, hexB: string, t: number): string {
  if (t <= 0) return hexA;
  if (t >= 1) return hexB;
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/**
 * Continuously blends between two era sky & landscape palettes as camera moves.
 */
export function interpolateSkyPalette(
  lightingA: EraLighting,
  lightingB: EraLighting,
  t: number
): SkyPalette {
  const clamped = Math.max(0, Math.min(1, t));
  if (lightingA === lightingB || clamped <= 0) return SKY_PALETTES[lightingA];
  if (clamped >= 1) return SKY_PALETTES[lightingB];

  const a = SKY_PALETTES[lightingA];
  const b = SKY_PALETTES[lightingB];
  return {
    bands: a.bands.map((col, idx) => lerpHexColor(col, b.bands[idx], clamped)),
    starOpacity: a.starOpacity + (b.starOpacity - a.starOpacity) * clamped,
    cloudFill: lerpHexColor(a.cloudFill, b.cloudFill, clamped),
    mountainMain: lerpHexColor(a.mountainMain, b.mountainMain, clamped),
    mountainLit: lerpHexColor(a.mountainLit, b.mountainLit, clamped),
    snowCap: lerpHexColor(a.snowCap, b.snowCap, clamped),
    hillFill: lerpHexColor(a.hillFill, b.hillFill, clamped),
    roadCurb: lerpHexColor(a.roadCurb, b.roadCurb, clamped),
    roadFill: lerpHexColor(a.roadFill, b.roadFill, clamped),
    roadShadow: lerpHexColor(a.roadShadow, b.roadShadow, clamped),
    groundFill: lerpHexColor(a.groundFill, b.groundFill, clamped),
  };
}

export interface WorldStop {
  index: number;
  monarch: Monarch;
  anchorX: number; // Camera X (art pixels) when centered on this monarch's landmark
  travelDurationMs: number; // Travel time from previous stop (2500..3500 ms)
}

export interface RoadMilestone {
  x: number; // Art-pixel X position along the continuous world road
  year: number;
  label: string;
}

export const WORLD_LOGICAL_HEIGHT = 270;
export const WORLD_GROUND_Y = 196;
export const WORLD_SCREEN_WIDTH = 480;
export const MIN_STOP_GAP_PX = 460;
export const MAX_STOP_GAP_PX = 660;
export const MIN_RIDE_MS = 2500;
export const MAX_RIDE_MS = 3500;

export function formatYearShort(year: number): string {
  if (year < 0) return `${Math.abs(year)} BC`;
  return `${year} AD`;
}

/**
 * Places all 7 landmarks along ONE continuous horizontal road.
 * Spacing between adjacent monarchs is proportional to the years separating
 * their reigns, clamped so every ride/walk takes between 2.5s and 3.5s.
 */
export function computeWorldLayout(items: readonly GeneratedQuestion[]): {
  stops: WorldStop[];
  milestones: RoadMilestone[];
  totalWidth: number;
} {
  if (items.length === 0) {
    return { stops: [], milestones: [], totalWidth: WORLD_SCREEN_WIDTH };
  }

  const stops: WorldStop[] = [];
  const milestones: RoadMilestone[] = [];
  let currentX = 0;

  for (let i = 0; i < items.length; i++) {
    const monarch = items[i].monarch;
    let travelDurationMs = 2800;

    if (i > 0) {
      const prev = items[i - 1].monarch;
      const yearGap = Math.max(15, monarch.startYear - prev.startYear);
      // 15 years -> ~0.0, 500+ years -> 1.0
      const ratio = Math.max(0, Math.min(1, (yearGap - 15) / 485));
      const gapPx = Math.round(MIN_STOP_GAP_PX + ratio * (MAX_STOP_GAP_PX - MIN_STOP_GAP_PX));
      travelDurationMs = Math.round(MIN_RIDE_MS + ratio * (MAX_RIDE_MS - MIN_RIDE_MS));

      // Place a milestone post along the road between stops
      const midYear = Math.round((prev.startYear + monarch.startYear) / 2);
      milestones.push({
        x: currentX + Math.round(gapPx * 0.5) + Math.round(WORLD_SCREEN_WIDTH * 0.5),
        year: midYear,
        label: formatYearShort(midYear),
      });

      currentX += gapPx;
    }

    stops.push({
      index: i,
      monarch,
      anchorX: currentX,
      travelDurationMs,
    });
  }

  return {
    stops,
    milestones,
    totalWidth: currentX + WORLD_SCREEN_WIDTH * 2,
  };
}
