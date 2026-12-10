import React from 'react';
import { EnemyArchetype, FactionPalette } from '../types/game';

export const BolnisiEmblem: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="6" y="1" width="12" height="22" fill="#f0be52" />
    <rect x="1" y="6" width="22" height="12" fill="#f0be52" />
    <rect x="3" y="3" width="18" height="18" fill="#f0be52" />
    <rect x="4" y="4" width="16" height="16" fill="#17112b" />
    <rect x="6" y="2" width="12" height="20" fill="#17112b" />
    <rect x="2" y="6" width="20" height="12" fill="#17112b" />

    <rect x="9" y="4" width="6" height="3" fill="#c42b48" />
    <rect x="10" y="7" width="4" height="3" fill="#8c1d32" />
    <rect x="9" y="17" width="6" height="3" fill="#c42b48" />
    <rect x="10" y="14" width="4" height="3" fill="#8c1d32" />

    <rect x="4" y="9" width="3" height="6" fill="#c42b48" />
    <rect x="7" y="10" width="3" height="4" fill="#8c1d32" />
    <rect x="17" y="9" width="3" height="6" fill="#c42b48" />
    <rect x="14" y="10" width="3" height="4" fill="#8c1d32" />

    <rect x="10" y="10" width="4" height="4" fill="#f8f1e2" />
    <rect x="11" y="11" width="2" height="2" fill="#d4922a" />
  </svg>
);

export const TravelerMiniIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="3" y="1" width="6" height="2" fill="#f0be52" />
    <rect x="4" y="3" width="4" height="3" fill="#efe3c8" />
    <rect x="3" y="6" width="6" height="4" fill="#8c1d32" />
    <rect x="4" y="10" width="2" height="2" fill="#231814" />
    <rect x="6" y="10" width="2" height="2" fill="#231814" />
  </svg>
);

/**
 * Pixel-art Georgian Chronicler/Traveler on foot.
 * Supports 4-frame walk cycle (`walkFrame 0..3`), 3-frame mount pose (`mountFrame 0..2`),
 * and single-frame white hit flash (`flashWhite`).
 */
export const TravelerPixels: React.FC<{
  walkFrame?: number;
  mountFrame?: number | null;
  flashWhite?: boolean;
}> = ({ walkFrame = 0, mountFrame = null, flashWhite = false }) => {
  const wf = ((walkFrame % 4) + 4) % 4;
  const bob = mountFrame !== null ? -mountFrame * 2 : wf === 1 || wf === 3 ? -1 : 0;
  const leftLegX = mountFrame !== null ? 8 : wf === 1 ? 6 : wf === 3 ? 10 : 8;
  const rightLegX = mountFrame !== null ? 13 : wf === 1 ? 14 : wf === 3 ? 10 : 12;
  const rightLegY = mountFrame === 1 ? 15 : mountFrame === 2 ? 13 : 17;
  const staffShift = wf === 1 ? 1 : wf === 3 ? -1 : 0;

  const coat = flashWhite ? '#f8f1e2' : '#8c1d32';
  const cloak = flashWhite ? '#f8f1e2' : '#6e1628';
  const hat = flashWhite ? '#f8f1e2' : '#231814';
  const band = flashWhite ? '#f8f1e2' : '#f0be52';
  const skin = flashWhite ? '#f8f1e2' : '#efc3a4';
  const boot = flashWhite ? '#f8f1e2' : '#231814';
  const wood = flashWhite ? '#f8f1e2' : '#a87646';

  return (
    <g>
      {/* Grounded contact shadow */}
      <rect x="6" y="22" width="12" height="2" fill="#0c0916" opacity="0.55" />
      <g transform={`translate(0, ${bob})`}>
        {/* Cloak & satchel */}
        <rect x="5" y="10" width="3" height="8" fill={cloak} />
        <rect x="4" y="13" width="3" height="4" fill={wood} />
        {/* Wide-brim hat */}
        <rect x="7" y="2" width="10" height="2" fill={hat} />
        <rect x="6" y="4" width="12" height="1" fill={band} />
        {/* Face */}
        <rect x="8" y="5" width="7" height="4" fill={skin} />
        {!flashWhite && <rect x="13" y="6" width="1" height="1" fill="#0c0916" />}
        <rect x="9" y="8" width="5" height="1" fill={hat} />
        {/* Chokha tunic & brass cartridge rows */}
        <rect x="7" y="9" width="9" height="8" fill={coat} />
        <rect x="8" y="10" width="2" height="3" fill={band} />
        <rect x="13" y="10" width="2" height="3" fill={band} />
        <rect x="7" y="14" width="9" height="1" fill={band} />
        {/* Boots */}
        <rect x={leftLegX} y="17" width="3" height="5" fill={boot} />
        <rect x={rightLegX} y={rightLegY} width="3" height={22 - rightLegY} fill={boot} />
        {/* Staff */}
        <rect x={17 + staffShift} y="4" width="1" height="18" fill={wood} />
        <rect x={16 + staffShift} y="4" width="3" height="2" fill={band} />
      </g>
    </g>
  );
};

export const TravelerSprite: React.FC<{
  className?: string;
  walkFrame?: number;
  flashWhite?: boolean;
}> = ({ className = 'w-20 h-20', walkFrame = 0, flashWhite = false }) => (
  <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <TravelerPixels walkFrame={walkFrame} flashWhite={flashWhite} />
  </svg>
);

/**
 * Waiting bay horse standing patiently on the road beside the traveler.
 */
export const WaitingHorsePixels: React.FC<{ headNod?: number }> = ({ headNod = 0 }) => (
  <g>
    <rect x="5" y="25" width="22" height="2" fill="#0c0916" opacity="0.55" />
    {/* Tail */}
    <rect x="6" y="15" width="2" height="6" fill="#231814" />
    {/* Torso */}
    <rect x="8" y="14" width="15" height="6" fill="#7a4228" />
    <rect x="9" y="15" width="13" height="2" fill="#945335" />
    {/* Crimson saddle */}
    <rect x="12" y="13" width="6" height="3" fill="#8c1d32" />
    <rect x="13" y="15" width="4" height="1" fill="#f0be52" />
    {/* Standing legs */}
    <rect x="9" y="20" width="2" height="5" fill="#5c301c" />
    <rect x="12" y="20" width="2" height="5" fill="#7a4228" />
    <rect x="19" y="20" width="2" height="5" fill="#5c301c" />
    <rect x="21" y="20" width="2" height="5" fill="#7a4228" />
    {/* Neck & head */}
    <g transform={`translate(0, ${headNod})`}>
      <rect x="21" y="9" width="4" height="7" fill="#7a4228" />
      <rect x="20" y="9" width="2" height="5" fill="#231814" />
      <rect x="23" y="8" width="6" height="4" fill="#945335" />
      <rect x="25" y="7" width="2" height="2" fill="#7a4228" />
      <rect x="27" y="9" width="1" height="1" fill="#0c0916" />
      <rect x="24" y="10" width="4" height="1" fill="#f0be52" />
    </g>
  </g>
);

/**
 * 8-Frame Pixel Gallop Cycle for Mounted Traveler + Horse.
 * Frame coordinates keep legs, mane, tail, body bob, rider bounce,
 * and rider cloak strictly synced to stride distance traveled.
 */
interface GaitFrameSpec {
  bobY: number;
  riderY: number;
  cloakDx: number;
  tailDy: number;
  maneDx: number;
  rearLeg1: [number, number, number, number];
  rearLeg2: [number, number, number, number];
  frontLeg1: [number, number, number, number];
  frontLeg2: [number, number, number, number];
}

const GALLOP_FRAMES: GaitFrameSpec[] = [
  // 0: Gather
  { bobY: 0, riderY: 0, cloakDx: 0, tailDy: 0, maneDx: 0, rearLeg1: [11, 20, 2, 4], rearLeg2: [14, 19, 2, 4], frontLeg1: [20, 19, 2, 5], frontLeg2: [22, 20, 2, 4] },
  // 1: Reach forward
  { bobY: -1, riderY: 0, cloakDx: -1, tailDy: -1, maneDx: -1, rearLeg1: [10, 20, 2, 4], rearLeg2: [12, 20, 2, 5], frontLeg1: [22, 19, 3, 2], frontLeg2: [25, 19, 2, 3] },
  // 2: Fore-hoof strike (dust!)
  { bobY: -1, riderY: -1, cloakDx: -2, tailDy: -1, maneDx: -1, rearLeg1: [8, 21, 3, 2], rearLeg2: [11, 20, 2, 4], frontLeg1: [23, 20, 2, 5], frontLeg2: [26, 20, 2, 3] },
  // 3: Mid-stride stretch
  { bobY: 0, riderY: -1, cloakDx: -2, tailDy: 0, maneDx: -2, rearLeg1: [7, 20, 3, 2], rearLeg2: [9, 21, 3, 3], frontLeg1: [22, 20, 2, 5], frontLeg2: [24, 21, 2, 3] },
  // 4: Suspension (all hooves light)
  { bobY: -1, riderY: 0, cloakDx: -2, tailDy: -1, maneDx: -2, rearLeg1: [8, 19, 3, 2], rearLeg2: [12, 20, 2, 3], frontLeg1: [20, 20, 2, 3], frontLeg2: [23, 19, 3, 2] },
  // 5: Hind reach
  { bobY: 0, riderY: 1, cloakDx: -1, tailDy: 0, maneDx: -1, rearLeg1: [11, 20, 2, 4], rearLeg2: [14, 20, 2, 4], frontLeg1: [19, 20, 2, 4], frontLeg2: [21, 21, 2, 2] },
  // 6: Hind-hoof strike (dust!)
  { bobY: 1, riderY: 1, cloakDx: -1, tailDy: 1, maneDx: -1, rearLeg1: [10, 20, 2, 5], rearLeg2: [13, 20, 2, 4], frontLeg1: [20, 20, 2, 3], frontLeg2: [23, 19, 2, 3] },
  // 7: Push-off transition
  { bobY: 0, riderY: 0, cloakDx: 0, tailDy: 0, maneDx: 0, rearLeg1: [9, 20, 2, 4], rearLeg2: [12, 20, 2, 5], frontLeg1: [21, 19, 2, 4], frontLeg2: [24, 19, 2, 4] },
];

export const MountedTravelerPixels: React.FC<{ gaitFrame: number }> = ({ gaitFrame }) => {
  const f = GALLOP_FRAMES[((gaitFrame % 8) + 8) % 8];

  return (
    <g>
      {/* Grounded contact shadow */}
      <rect x="8" y="25" width="20" height="2" fill="#0c0916" opacity="0.55" />

      <g transform={`translate(0, ${f.bobY})`}>
        {/* Flowing tail */}
        <rect x="6" y={14 + f.tailDy} width="3" height="4" fill="#231814" />
        <rect x="4" y={16 + f.tailDy} width="3" height="3" fill="#3d251b" />

        {/* Bay chestnut horse body */}
        <rect x="10" y="14" width="14" height="6" fill="#7a4228" />
        <rect x="11" y="15" width="12" height="2" fill="#945335" />

        {/* Saddle & golden royal saddlecloth */}
        <rect x="13" y="13" width="7" height="3" fill="#8c1d32" />
        <rect x="14" y="15" width="5" height="1" fill="#f0be52" />

        {/* Horse neck, flowing mane, head & bridle */}
        <rect x="22" y="9" width="4" height="7" fill="#7a4228" />
        <rect x={21 + f.maneDx} y="9" width="2" height="5" fill="#231814" />
        <rect x="24" y="8" width="6" height="4" fill="#945335" />
        <rect x="26" y="7" width="2" height="2" fill="#7a4228" />
        <rect x="28" y="9" width="1" height="1" fill="#0c0916" />
        <rect x="25" y="10" width="4" height="1" fill="#f0be52" />

        {/* 8-frame articulated galloping legs */}
        <rect x={f.rearLeg1[0]} y={f.rearLeg1[1]} width={f.rearLeg1[2]} height={f.rearLeg1[3]} fill="#5c301c" />
        <rect x={f.rearLeg2[0]} y={f.rearLeg2[1]} width={f.rearLeg2[2]} height={f.rearLeg2[3]} fill="#7a4228" />
        <rect x={f.frontLeg1[0]} y={f.frontLeg1[1]} width={f.frontLeg1[2]} height={f.frontLeg1[3]} fill="#5c301c" />
        <rect x={f.frontLeg2[0]} y={f.frontLeg2[1]} width={f.frontLeg2[2]} height={f.frontLeg2[3]} fill="#7a4228" />

        {/* Rider + fluttering cloak synced with slight vertical bounce */}
        <g transform={`translate(0, ${f.riderY})`}>
          <rect x={11 + f.cloakDx} y="8" width="3" height="5" fill="#6e1628" />
          <rect x={9 + f.cloakDx} y="10" width="2" height="3" fill="#8c1d32" />
          <rect x="14" y="2" width="6" height="2" fill="#231814" />
          <rect x="13" y="4" width="8" height="1" fill="#f0be52" />
          <rect x="14" y="5" width="5" height="3" fill="#efc3a4" />
          <rect x="18" y="6" width="1" height="1" fill="#0c0916" />
          <rect x="14" y="8" width="6" height="6" fill="#8c1d32" />
          <rect x="15" y="11" width="5" height="1" fill="#f0be52" />
          <rect x="16" y="13" width="2" height="4" fill="#231814" />
        </g>
      </g>
    </g>
  );
};

export const MountedTravelerSprite: React.FC<{ className?: string; gaitFrame?: number }> = ({
  className = 'w-28 h-28',
  gaitFrame = 2,
}) => (
  <svg viewBox="0 0 36 28" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <MountedTravelerPixels gaitFrame={gaitFrame} />
  </svg>
);

// Deterministic pixel shards for enemy fall + dissolve KO transition
const DISSOLVE_SHARDS = [
  { x: 9, y: 4, dx: -4, dy: -6, w: 3, h: 3 },
  { x: 13, y: 6, dx: 5, dy: -8, w: 3, h: 3 },
  { x: 7, y: 9, dx: -6, dy: -3, w: 4, h: 3 },
  { x: 12, y: 11, dx: 7, dy: -4, w: 4, h: 3 },
  { x: 9, y: 14, dx: -3, dy: 2, w: 3, h: 3 },
  { x: 14, y: 15, dx: 6, dy: 3, w: 3, h: 3 },
  { x: 5, y: 12, dx: -8, dy: 1, w: 3, h: 3 },
  { x: 11, y: 18, dx: 2, dy: 4, w: 4, h: 2 },
];

/**
 * 4 enemy archetypes with faction palette, optional idle bob, attack lunge,
 * and fall + pixel dissolve KO animation (`dissolveProgress 0..1`).
 */
export const EnemyPixels: React.FC<{
  archetype: EnemyArchetype;
  palette: FactionPalette;
  dissolveProgress?: number;
}> = ({ archetype, palette, dissolveProgress = 0 }) => {
  const { primary, secondary, accent, metal, mount = '#5c3c28' } = palette;

  if (dissolveProgress > 0.35) {
    const t = Math.min(1, (dissolveProgress - 0.35) / 0.65);
    const opacity = Math.max(0, 1 - t);
    return (
      <g opacity={opacity}>
        {DISSOLVE_SHARDS.map((s, idx) => {
          const sx = Math.round(s.x + s.dx * t * 2.2);
          const sy = Math.round(s.y + 8 + s.dy * t * 1.4);
          const col = idx % 3 === 0 ? accent : idx % 2 === 0 ? primary : secondary;
          return <rect key={idx} x={sx} y={sy} width={s.w} height={s.h} fill={col} />;
        })}
      </g>
    );
  }

  const fallT = dissolveProgress > 0 ? Math.min(1, dissolveProgress / 0.35) : 0;
  const fallTransform =
    fallT > 0
      ? `translate(${Math.round(fallT * 6)}, ${Math.round(fallT * 8)}) rotate(${Math.round(fallT * 52)} 12 20)`
      : undefined;

  return (
    <g transform={fallTransform}>
      {fallT === 0 && <rect x="5" y="22" width="14" height="2" fill="#0c0916" opacity="0.55" />}

      {archetype === 'infantry' && (
        <g>
          <rect x="10" y="1" width="4" height="2" fill={secondary} />
          <rect x="8" y="3" width="8" height="2" fill={metal} />
          <rect x="9" y="5" width="6" height="4" fill="#e6b99a" />
          <rect x="10" y="6" width="1" height="1" fill="#0c0916" />
          <rect x="8" y="9" width="8" height="8" fill={primary} />
          <rect x="9" y="10" width="6" height="3" fill={metal} opacity="0.65" />
          <rect x="8" y="14" width="8" height="1" fill={accent} />
          <rect x="15" y="9" width="3" height="9" fill={secondary} />
          <rect x="9" y="17" width="2" height="5" fill="#231814" />
          <rect x="13" y="17" width="2" height="5" fill="#231814" />
          <rect x="2" y="1" width="1" height="21" fill="#7a5636" />
          <rect x="2" y="0" width="1" height="2" fill={metal} />
          <rect x="4" y="10" width="5" height="6" fill={secondary} />
          <rect x="5" y="11" width="3" height="4" fill={accent} />
        </g>
      )}

      {archetype === 'cavalry' && (
        <g>
          <rect x="5" y="13" width="13" height="5" fill={mount} />
          <rect x="4" y="10" width="4" height="5" fill={mount} />
          <rect x="2" y="10" width="4" height="3" fill={mount} />
          <rect x="3" y="11" width="1" height="1" fill="#0c0916" />
          <rect x="8" y="13" width="7" height="4" fill={secondary} />
          <rect x="9" y="16" width="5" height="1" fill={accent} />
          <rect x="5" y="18" width="2" height="4" fill="#231814" />
          <rect x="9" y="18" width="2" height="4" fill={mount} />
          <rect x="14" y="18" width="2" height="4" fill={mount} />
          <rect x="17" y="18" width="2" height="4" fill="#231814" />
          <rect x="10" y="2" width="5" height="2" fill={metal} />
          <rect x="12" y="1" width="2" height="1" fill={accent} />
          <rect x="10" y="4" width="5" height="3" fill="#e2b491" />
          <rect x="11" y="5" width="1" height="1" fill="#0c0916" />
          <rect x="9" y="7" width="6" height="6" fill={primary} />
          <rect x="10" y="9" width="4" height="1" fill={accent} />
          <rect x="2" y="1" width="1" height="20" fill="#8b6943" />
          <rect x="2" y="0" width="1" height="2" fill={metal} />
          <rect x="3" y="2" width="4" height="2" fill={secondary} />
        </g>
      )}

      {archetype === 'archer' && (
        <g>
          <rect x="11" y="0" width="2" height="2" fill={metal} />
          <rect x="8" y="2" width="8" height="3" fill={secondary} />
          <rect x="9" y="5" width="6" height="4" fill="#e2b491" />
          <rect x="10" y="6" width="1" height="1" fill="#0c0916" />
          <rect x="8" y="9" width="8" height="8" fill={primary} />
          <rect x="9" y="12" width="6" height="1" fill={accent} />
          <rect x="16" y="9" width="2" height="6" fill="#6b442a" />
          <rect x="9" y="17" width="2" height="5" fill="#231814" />
          <rect x="13" y="17" width="2" height="5" fill="#231814" />
          <rect x="3" y="6" width="2" height="10" fill={accent} />
          <rect x="5" y="5" width="2" height="1" fill={accent} />
          <rect x="5" y="16" width="2" height="1" fill={accent} />
          <rect x="6" y="6" width="1" height="10" fill="#efe3c8" opacity="0.7" />
        </g>
      )}

      {archetype === 'raider' && (
        <g>
          <rect x="11" y="0" width="2" height="2" fill={secondary} />
          <rect x="8" y="2" width="8" height="2" fill={metal} />
          <rect x="7" y="4" width="10" height="1" fill="#5c402c" />
          <rect x="9" y="5" width="6" height="4" fill="#e2b491" />
          <rect x="10" y="6" width="1" height="1" fill="#0c0916" />
          <rect x="7" y="9" width="10" height="8" fill={primary} />
          <rect x="9" y="10" width="6" height="4" fill={metal} opacity="0.55" />
          <rect x="8" y="14" width="8" height="1" fill={accent} />
          <rect x="9" y="17" width="2" height="5" fill="#231814" />
          <rect x="13" y="17" width="2" height="5" fill="#231814" />
          <rect x="3" y="6" width="2" height="6" fill={metal} />
          <rect x="2" y="5" width="2" height="2" fill={metal} />
          <rect x="5" y="11" width="3" height="5" fill={secondary} />
          <rect x="6" y="12" width="1" height="3" fill={accent} />
        </g>
      )}
    </g>
  );
};

export const EnemySprite: React.FC<{
  archetype: EnemyArchetype;
  palette: FactionPalette;
  className?: string;
  dissolveProgress?: number;
}> = ({ archetype, palette, className = 'w-20 h-20', dissolveProgress = 0 }) => (
  <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <EnemyPixels archetype={archetype} palette={palette} dissolveProgress={dissolveProgress} />
  </svg>
);
