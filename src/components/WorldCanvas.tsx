import React, { useEffect, useRef, useState } from 'react';
import {
  computeWorldLayout,
  interpolateSkyPalette,
  RoadMilestone,
  WORLD_GROUND_Y,
  WORLD_LOGICAL_HEIGHT,
  WORLD_SCREEN_WIDTH,
  WorldStop,
} from '../game/world';
import { prefersReducedMotion, VelocitySpring } from '../game/springs';
import { GeneratedQuestion, LandmarkPalette, LandmarkType, Language } from '../types/game';
import {
  EnemyPixels,
  MountedTravelerPixels,
  TravelerPixels,
  WaitingHorsePixels,
} from './PixelArt';
import { soundFx } from '../utils/sound';

export interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // 0..1
  size: number;
}

export type JourneyPhase =
  | 'idle'
  | 'walking_to_horse'
  | 'mounting'
  | 'riding'
  | 'dismounting'
  | 'walking_wrong'
  | 'enemy_walk_in';

interface WorldCanvasProps {
  items: readonly GeneratedQuestion[];
  currentIndex: number;
  language: Language;
  combatAnim: 'idle' | 'hero_win' | 'enemy_hit';
  hideEnemyBanner: boolean;
  /** Incrementing token triggers transition to targetStopIndex */
  transitionRequest: {
    id: number;
    toIndex: number;
    mode: 'horse' | 'walk';
  } | null;
  skipSignal: number;
  onTransitionArrived: (arrivedIndex: number) => void;
  parallaxMouseX?: number;
}

function renderLandmarkGrounded(type: LandmarkType, p: LandmarkPalette): React.ReactNode {
  // Ground line is strictly at y = 196. Every building has foundation plinth, steps, and ground shadow.
  switch (type) {
    case 'cruciform_cathedral':
      return (
        <g>
          {/* Ground shadow + stone foundation plinth + steps */}
          <rect x="0" y="196" width="164" height="3" fill="#0c0916" opacity="0.35" />
          <rect x="4" y="191" width="156" height="5" fill={p.stoneShadow} />
          <rect x="74" y="193" width="16" height="3" fill={p.stoneHighlight} />
          {/* Monastic enclosure walls */}
          <rect x="6" y="174" width="152" height="19" fill={p.stoneShadow} />
          <rect x="2" y="164" width="14" height="29" fill={p.stone} />
          <rect x="148" y="164" width="14" height="29" fill={p.stone} />
          <rect x="2" y="160" width="14" height="4" fill={p.roof} />
          <rect x="148" y="160" width="14" height="4" fill={p.roof} />
          {/* Main basilica wings */}
          <rect x="30" y="144" width="104" height="49" fill={p.stone} />
          <rect x="30" y="144" width="104" height="4" fill={p.stoneHighlight} />
          <polygon points="30,144 48,132 64,144" fill={p.roof} />
          <polygon points="100,144 116,132 134,144" fill={p.roof} />
          {/* Tall central nave */}
          <rect x="52" y="126" width="60" height="67" fill={p.stoneHighlight} />
          <rect x="56" y="130" width="52" height="63" fill={p.stone} />
          {/* Drum + conical umbrella dome */}
          <rect x="68" y="100" width="28" height="28" fill={p.stoneHighlight} />
          <rect x="78" y="100" width="18" height="28" fill={p.stone} />
          <polygon points="82,74 62,100 102,100" fill={p.roof} />
          <rect x="81" y="62" width="2" height="12" fill={p.accent} />
          <rect x="78" y="66" width="8" height="2" fill={p.accent} />
          <rect x="79" y="108" width="6" height="12" fill={p.accent} opacity="0.9" />
          <rect x="62" y="144" width="5" height="14" fill={p.stoneShadow} />
          <rect x="97" y="144" width="5" height="14" fill={p.stoneShadow} />
          <rect x="77" y="166" width="10" height="27" fill="#231814" />
        </g>
      );

    case 'domed_church':
      return (
        <g>
          <rect x="14" y="196" width="116" height="3" fill="#0c0916" opacity="0.35" />
          <rect x="16" y="191" width="112" height="5" fill={p.stoneShadow} />
          <rect x="64" y="193" width="16" height="3" fill={p.stoneHighlight} />
          <rect x="18" y="180" width="108" height="13" fill={p.stoneShadow} />
          <rect x="18" y="178" width="108" height="3" fill={p.stoneHighlight} />
          <rect x="34" y="140" width="76" height="42" fill={p.stone} />
          <rect x="34" y="140" width="76" height="4" fill={p.stoneHighlight} />
          <polygon points="34,140 72,122 110,140" fill={p.roof} />
          <rect x="58" y="100" width="28" height="24" fill={p.stoneHighlight} />
          <rect x="72" y="100" width="14" height="24" fill={p.stone} />
          <polygon points="72,76 53,100 91,100" fill={p.roof} />
          <rect x="71" y="66" width="2" height="10" fill={p.accent} />
          <rect x="68" y="69" width="8" height="2" fill={p.accent} />
          <rect x="70" y="107" width="4" height="11" fill={p.accent} opacity="0.85" />
          <rect x="46" y="150" width="5" height="12" fill={p.accent} opacity="0.55" />
          <rect x="93" y="150" width="5" height="12" fill={p.accent} opacity="0.55" />
          <rect x="66" y="156" width="12" height="35" fill="#231814" />
        </g>
      );

    case 'hilltop_fortress':
      return (
        <g>
          <rect x="0" y="196" width="172" height="3" fill="#0c0916" opacity="0.35" />
          <polygon points="0,196 22,160 146,156 172,196" fill={p.stoneShadow} />
          <rect x="26" y="142" width="118" height="42" fill={p.stone} />
          <rect x="44" y="122" width="82" height="26" fill={p.stoneHighlight} />
          <rect x="56" y="112" width="58" height="14" fill={p.stone} />
          <rect x="20" y="120" width="22" height="66" fill={p.stoneHighlight} />
          <rect x="128" y="120" width="22" height="66" fill={p.stone} />
          {[20, 28, 36, 128, 136, 144].map((cx) => (
            <rect key={cx} x={cx} y="115" width="5" height="5" fill={p.stoneHighlight} />
          ))}
          {[56, 68, 80, 92, 104].map((cx) => (
            <rect key={cx} x={cx} y="107" width="6" height="5" fill={p.roof} />
          ))}
          <rect x="29" y="130" width="4" height="7" fill={p.accent} />
          <rect x="137" y="130" width="4" height="7" fill={p.accent} />
          <rect x="74" y="126" width="4" height="7" fill={p.accent} />
          <rect x="92" y="126" width="4" height="7" fill={p.accent} />
          <rect x="76" y="158" width="18" height="34" fill="#231814" />
          <rect x="72" y="191" width="26" height="5" fill={p.stoneHighlight} />
        </g>
      );

    case 'mountain_tower':
      return (
        <g>
          <rect x="0" y="196" width="148" height="3" fill="#0c0916" opacity="0.35" />
          <polygon points="0,196 34,156 94,152 148,196" fill={p.stoneShadow} />
          <polygon points="36,174 42,90 64,90 70,174" fill={p.stoneHighlight} />
          <polygon points="53,90 64,90 70,174 53,174" fill={p.stone} />
          <rect x="38" y="82" width="30" height="8" fill={p.stoneShadow} />
          {[40, 50, 60].map((cx) => (
            <rect key={cx} x={cx} y="78" width="5" height="4" fill={p.stoneHighlight} />
          ))}
          <polygon points="53,68 40,82 66,82" fill={p.roof} />
          <rect x="78" y="132" width="46" height="36" fill={p.stone} />
          <rect x="92" y="112" width="18" height="20" fill={p.stoneHighlight} />
          <polygon points="101,96 89,112 113,112" fill={p.roof} />
          <rect x="100" y="88" width="2" height="8" fill={p.accent} />
          <rect x="98" y="90" width="6" height="2" fill={p.accent} />
          <rect x="50" y="104" width="5" height="8" fill={p.accent} />
          <rect x="50" y="126" width="5" height="8" fill={p.accent} opacity="0.7" />
          <rect x="99" y="118" width="4" height="7" fill={p.accent} />
          <rect x="96" y="146" width="9" height="22" fill="#231814" />
        </g>
      );

    case 'cave_monastery':
      return (
        <g>
          <rect x="8" y="196" width="188" height="3" fill="#0c0916" opacity="0.35" />
          <polygon points="8,196 18,116 76,102 148,108 184,126 196,196" fill={p.stone} />
          <polygon points="18,116 76,102 148,108 148,126 18,130" fill={p.stoneHighlight} />
          <polygon points="122,124 184,126 196,196 112,196" fill={p.stoneShadow} />
          {[32, 52, 72, 92, 112, 132].map((cx, i) => (
            <g key={cx}>
              <rect x={cx} y="128" width="12" height="14" fill="#231814" />
              <rect x={cx + 3} y="133" width="6" height="5" fill={p.accent} opacity={i % 2 === 0 ? 0.8 : 0.35} />
            </g>
          ))}
          {[26, 48, 70, 120, 144].map((cx) => (
            <rect key={cx} x={cx} y="156" width="14" height="18" fill="#231814" />
          ))}
          <rect x="90" y="144" width="22" height="52" fill={p.stoneHighlight} />
          <rect x="94" y="150" width="14" height="14" fill="#231814" />
          <rect x="99" y="152" width="4" height="6" fill={p.accent} />
          <polygon points="101,132 89,144 113,144" fill={p.roof} />
          <rect x="100" y="124" width="2" height="8" fill={p.accent} />
        </g>
      );

    case 'royal_palace':
      return (
        <g>
          <rect x="8" y="196" width="158" height="3" fill="#0c0916" opacity="0.35" />
          <rect x="12" y="160" width="150" height="36" fill={p.stoneShadow} />
          <rect x="8" y="138" width="18" height="58" fill={p.stone} />
          <rect x="148" y="138" width="18" height="58" fill={p.stone} />
          <polygon points="17,126 6,138 28,138" fill={p.roof} />
          <polygon points="157,126 146,138 168,138" fill={p.roof} />
          <rect x="34" y="124" width="106" height="72" fill={p.stoneHighlight} />
          <rect x="34" y="124" width="106" height="5" fill={p.roof} />
          <polygon points="30,124 87,102 144,124" fill={p.roof} />
          <rect x="42" y="144" width="90" height="8" fill="#593524" />
          <rect x="42" y="143" width="90" height="2" fill={p.accent} opacity="0.7" />
          {[48, 68, 88, 108].map((ax) => (
            <g key={ax}>
              <rect x={ax} y="130" width="12" height="12" fill={p.accent} opacity="0.8" />
              <rect x={ax} y="158" width="12" height="18" fill="#231814" />
            </g>
          ))}
          <rect x="78" y="166" width="18" height="28" fill="#231814" />
          <rect x="74" y="191" width="26" height="5" fill={p.stoneHighlight} />
          <rect x="84" y="110" width="6" height="8" fill={p.accent} />
        </g>
      );
  }
}

export const WorldCanvas: React.FC<WorldCanvasProps> = ({
  items,
  currentIndex,
  language,
  combatAnim,
  hideEnemyBanner,
  transitionRequest,
  skipSignal,
  onTransitionArrived,
  parallaxMouseX = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 1440, height: 900 });

  // World stops + road milestone posts along ONE continuous road
  const layout = React.useMemo(() => computeWorldLayout(items), [items]);
  const stops: WorldStop[] = layout.stops;
  const milestones: RoadMilestone[] = layout.milestones;

  // Animation & physics state kept in refs for a crisp single rAF loop
  const cameraSpringRef = useRef<VelocitySpring>(new VelocitySpring(0));
  const carrotPosRef = useRef<number>(0);
  const activeTransitionRef = useRef<{
    id: number;
    fromX: number;
    toX: number;
    fromIndex: number;
    toIndex: number;
    mode: 'horse' | 'walk';
    durationMs: number;
    startTimeMs: number;
    skipped: boolean;
  } | null>(null);

  const strideAccumRef = useRef<number>(0);
  const lastCamPosRef = useRef<number>(0);
  const lastHoofFrameRef = useRef<number>(-1);
  const dustRef = useRef<DustPuff[]>([]);

  // Visual render state throttled cleanly per rAF frame
  const [renderFrame, setRenderFrame] = useState({
    camX: 0,
    phase: 'enemy_walk_in' as JourneyPhase,
    mountFrame: 0,
    gaitFrame: 0,
    walkFrame: 0,
    heroOffsetX: 0,
    heroFlashWhite: false,
    heroKnockbackX: 0,
    enemyDissolve: 0,
    enemyWalkInProgress: 1,
    enemyLungeX: 0,
    skyProgress: 0,
    skyFromIdx: 0,
    skyToIdx: 0,
    dust: [] as DustPuff[],
  });

  // Measure live viewport via ResizeObserver so desktop & portrait mobile always frame hero + landmark + enemy cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track combat knockback / flash / enemy dissolve timers
  const combatStartRef = useRef<number>(0);
  const lastCombatAnimRef = useRef(combatAnim);
  useEffect(() => {
    if (combatAnim !== lastCombatAnimRef.current) {
      lastCombatAnimRef.current = combatAnim;
      combatStartRef.current = performance.now();
    }
  }, [combatAnim]);

  // Track enemy walk-in whenever currentIndex advances
  const enemyEnterStartRef = useRef<number>(performance.now());
  const lastStopIdxRef = useRef<number>(currentIndex);
  useEffect(() => {
    if (currentIndex !== lastStopIdxRef.current) {
      lastStopIdxRef.current = currentIndex;
      enemyEnterStartRef.current = performance.now();
      const targetX = stops[currentIndex]?.anchorX ?? 0;
      if (!activeTransitionRef.current) {
        cameraSpringRef.current.snap(targetX);
        carrotPosRef.current = targetX;
        lastCamPosRef.current = targetX;
      }
    }
  }, [currentIndex, stops]);

  // Trigger continuous ride / walk transition when requested
  useEffect(() => {
    if (!transitionRequest) return;
    const fromStop = stops[currentIndex];
    const toStop = stops[transitionRequest.toIndex];
    if (!fromStop || !toStop) return;

    const reduced = prefersReducedMotion();
    if (reduced) {
      cameraSpringRef.current.snap(toStop.anchorX);
      carrotPosRef.current = toStop.anchorX;
      lastCamPosRef.current = toStop.anchorX;
      onTransitionArrived(transitionRequest.toIndex);
      return;
    }

    const durationMs =
      transitionRequest.mode === 'horse'
        ? toStop.travelDurationMs
        : Math.max(2500, Math.min(3000, toStop.travelDurationMs));

    activeTransitionRef.current = {
      id: transitionRequest.id,
      fromX: cameraSpringRef.current.position,
      toX: toStop.anchorX,
      fromIndex: currentIndex,
      toIndex: transitionRequest.toIndex,
      mode: transitionRequest.mode,
      durationMs,
      startTimeMs: performance.now(),
      skipped: false,
    };
    lastHoofFrameRef.current = -1;
  }, [transitionRequest]);

  // Tap-to-skip: fast-forwards the SAME camera spring while keeping current position & velocity!
  useEffect(() => {
    if (skipSignal === 0) return;
    const tr = activeTransitionRef.current;
    if (!tr || tr.skipped) return;
    tr.skipped = true;
    // Set carrot directly to destination; VelocitySpring preserves pos + velocity with zero jump cut!
    carrotPosRef.current = tr.toX;
    cameraSpringRef.current.setTarget(tr.toX);
  }, [skipSignal]);

  // Single unified 60fps requestAnimationFrame simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const spring = cameraSpringRef.current;
      const tr = activeTransitionRef.current;

      let phase: JourneyPhase = 'idle';
      let mountFrame = 0;
      let heroOffsetX = 0;
      let skyFromIdx = currentIndex;
      let skyToIdx = currentIndex;
      let skyProgress = 0;

      if (tr) {
        const elapsedMs = now - tr.startTimeMs;
        const mountLeadMs = tr.mode === 'horse' ? 380 : 0;
        const dismountTailMs = tr.mode === 'horse' ? 280 : 0;

        if (!tr.skipped && tr.mode === 'horse' && elapsedMs < mountLeadMs) {
          // Stage A: walk to waiting horse & 3-frame mount
          const p = elapsedMs / mountLeadMs;
          if (p < 0.45) {
            phase = 'walking_to_horse';
            heroOffsetX = Math.round((p / 0.45) * 14);
          } else {
            phase = 'mounting';
            heroOffsetX = 14;
            mountFrame = Math.min(2, Math.floor(((p - 0.45) / 0.55) * 3));
          }
          carrotPosRef.current = tr.fromX;
        } else {
          // Stage B: continuous camera cruise driven by VelocitySpring
          const moveBudgetMs = Math.max(1200, tr.durationMs - mountLeadMs - dismountTailMs);
          if (!tr.skipped) {
            const rawT = Math.max(0, Math.min(1, (elapsedMs - mountLeadMs) / moveBudgetMs));
            // Smooth S-curve acceleration -> cruise -> deceleration
            const eased = rawT * rawT * (3 - 2 * rawT);
            carrotPosRef.current = tr.fromX + (tr.toX - tr.fromX) * eased;
          } else {
            carrotPosRef.current = tr.toX;
          }

          spring.setTarget(carrotPosRef.current);
          spring.step(dt);

          const distTotal = Math.max(1, tr.toX - tr.fromX);
          skyFromIdx = tr.fromIndex;
          skyToIdx = tr.toIndex;
          skyProgress = Math.max(0, Math.min(1, (spring.position - tr.fromX) / distTotal));

          if (tr.mode === 'horse') {
            if (!tr.skipped && elapsedMs >= mountLeadMs + moveBudgetMs && spring.isAtRest()) {
              phase = 'dismounting';
              mountFrame = Math.max(0, 2 - Math.floor(((elapsedMs - mountLeadMs - moveBudgetMs) / dismountTailMs) * 3));
            } else {
              phase = 'riding';
            }
          } else {
            phase = 'walking_wrong';
          }

          // Check arrival completion
          const closeToEnd = Math.abs(tr.toX - spring.position) < 0.6 && Math.abs(spring.velocity) < 3;
          const timeDone = tr.skipped ? closeToEnd : elapsedMs >= tr.durationMs && closeToEnd;

          if (timeDone) {
            spring.snap(tr.toX);
            carrotPosRef.current = tr.toX;
            const arrivedIdx = tr.toIndex;
            activeTransitionRef.current = null;
            dustRef.current = [];
            onTransitionArrived(arrivedIdx);
          }
        }
      } else {
        const targetX = stops[currentIndex]?.anchorX ?? 0;
        if (Math.abs(spring.position - targetX) > 0.1) {
          spring.setTarget(targetX);
          spring.step(dt);
        }
      }

      // Advance gait & walk cycles strictly by camera distance traveled (never slides over road!)
      const deltaCam = Math.abs(spring.position - lastCamPosRef.current);
      lastCamPosRef.current = spring.position;
      strideAccumRef.current += deltaCam;

      const stridePx = tr?.mode === 'horse' ? 11 : 8;
      const gaitFrame = Math.floor(strideAccumRef.current / stridePx) % 8;
      const walkFrame =
        phase === 'walking_to_horse'
          ? Math.floor(((now - (tr?.startTimeMs ?? now)) / 90) % 4)
          : Math.floor((strideAccumRef.current / 7) % 4);

      // Spawn small pixel dust puffs on horse hoof-strike frames (2 and 6)
      if (phase === 'riding' && gaitFrame !== lastHoofFrameRef.current) {
        lastHoofFrameRef.current = gaitFrame;
        if ((gaitFrame === 2 || gaitFrame === 6) && Math.abs(spring.velocity) > 35) {
          soundFx.playHoofstep();
          dustRef.current.push({
            x: gaitFrame === 2 ? 18 : 6,
            y: 194,
            vx: -28 - Math.random() * 16,
            vy: -10 - Math.random() * 6,
            life: 1,
            size: 2 + Math.floor(Math.random() * 2),
          });
        }
      }

      // Update pooled dust puffs
      if (dustRef.current.length > 0) {
        const nextDust: DustPuff[] = [];
        for (const p of dustRef.current) {
          const nextLife = p.life - dt * 1.9;
          if (nextLife > 0) {
            nextDust.push({
              ...p,
              x: p.x + p.vx * dt,
              y: p.y + p.vy * dt,
              life: nextLife,
            });
          }
        }
        dustRef.current = nextDust;
      }

      // Compute combat feedback animations (hero flash/knockback, enemy dissolve/lunge)
      const combatElapsed = now - combatStartRef.current;
      let heroFlashWhite = false;
      let heroKnockbackX = 0;
      let enemyDissolve = 0;
      let enemyLungeX = 0;

      if (combatAnim === 'hero_win') {
        enemyDissolve = Math.min(1, combatElapsed / 560);
      } else if (combatAnim === 'enemy_hit') {
        const reduced = prefersReducedMotion();
        if (!reduced) {
          heroFlashWhite = combatElapsed >= 110 && combatElapsed <= 190;
          if (combatElapsed < 480) {
            const p = combatElapsed / 480;
            enemyLungeX = p < 0.35 ? -Math.round((p / 0.35) * 34) : -Math.round(((1 - p) / 0.65) * 34);
          }
          if (combatElapsed >= 110 && combatElapsed < 460) {
            const kp = (combatElapsed - 110) / 350;
            heroKnockbackX = -Math.round(Math.sin(kp * Math.PI) * 10);
          }
        }
      }

      const enemyEnterElapsed = now - enemyEnterStartRef.current;
      const enemyWalkInProgress = tr
        ? 0
        : prefersReducedMotion()
          ? 1
          : Math.min(1, enemyEnterElapsed / 520);

      setRenderFrame({
        camX: spring.position,
        phase,
        mountFrame,
        gaitFrame,
        walkFrame,
        heroOffsetX,
        heroFlashWhite,
        heroKnockbackX,
        enemyDissolve,
        enemyWalkInProgress,
        enemyLungeX,
        skyProgress,
        skyFromIdx,
        skyToIdx,
        dust: dustRef.current,
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentIndex, combatAnim, stops, onTransitionArrived]);

  // Camera coordinates rounded strictly to whole art pixels for shimmer-free edges
  const baseCamX = renderFrame.camX;
  const mousePan = Math.round(parallaxMouseX * 8);
  const shiftSky = -Math.round(baseCamX * 0.1 + mousePan * 0.15);
  const shiftMtn = -Math.round(baseCamX * 0.25 + mousePan * 0.35);
  const shiftHill = -Math.round(baseCamX * 0.5 + mousePan * 0.55);
  const shiftWorld = -Math.round(baseCamX * 1.0); // Landmarks AND road locked identically at 1.0x!
  const shiftFg = -Math.round(baseCamX * 1.2);

  // Continuous sky & palette color interpolation across stops
  const fromLighting = stops[renderFrame.skyFromIdx]?.monarch.lighting ?? 'golden';
  const toLighting = stops[renderFrame.skyToIdx]?.monarch.lighting ?? fromLighting;
  const palette = interpolateSkyPalette(fromLighting, toLighting, renderFrame.skyProgress);

  // Adaptive SVG viewBox preserving ground at y=196 on both wide desktop and portrait mobile
  const aspect = viewportSize.width / Math.max(1, viewportSize.height);
  const isPortrait = aspect < 1.1;
  const viewW = isPortrait ? 310 : Math.max(420, Math.round(WORLD_LOGICAL_HEIGHT * aspect));
  const viewH = isPortrait ? Math.round(viewW / aspect) : WORLD_LOGICAL_HEIGHT;
  const viewMinY = isPortrait ? Math.round(196 - viewH * 0.62) : 0;
  // Center active camera around X=240 inside SVG
  const centerXOffset = Math.round(viewW / 2 - WORLD_SCREEN_WIDTH / 2);

  // Hero stays anchored at ~27-30% from left on screen; enemy stays inside frame on mobile too
  const heroWorldScreenX = Math.round(viewW * 0.27) - centerXOffset;
  const enemyScreenX = Math.round(viewW * (isPortrait ? 0.63 : 0.70)) - centerXOffset;
  const activeStop = stops[currentIndex];
  const isTraveling =
    renderFrame.phase === 'riding' ||
    renderFrame.phase === 'walking_wrong' ||
    renderFrame.phase === 'walking_to_horse' ||
    renderFrame.phase === 'mounting' ||
    renderFrame.phase === 'dismounting';

  const enemyStartWalkOffset = Math.round((1 - renderFrame.enemyWalkInProgress) * 95);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden select-none pointer-events-none">
      <svg
        viewBox={`0 ${viewMinY} ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {/* Extended top sky & bottom earth so tall portrait phones never expose gaps */}
        <rect x="0" y={viewMinY - 40} width={viewW} height={Math.abs(viewMinY) + 60} fill={palette.bands[0]} />
        <rect x="0" y={WORLD_LOGICAL_HEIGHT - 10} width={viewW} height={viewH + 120} fill={palette.groundFill} />

        {/* 11-Band Continuously Blended Stepped Sky */}
        {palette.bands.map((fill, idx) => (
          <rect
            key={idx}
            x="0"
            y={idx * 18}
            width={viewW}
            height={idx === 10 ? 22 : 18}
            fill={fill}
          />
        ))}

        {/* Layer 1: Sky Stars & Clouds (parallax 0.10x) */}
        <g style={{ transform: `translate3d(${shiftSky}px, 0, 0)` }} opacity={palette.starOpacity}>
          {Array.from({ length: 18 }).map((_, i) => (
            <React.Fragment key={i}>
              <rect x={28 + i * 190} y={18 + (i % 3) * 10} width="2" height="2" fill="#f8f1e2" />
              <rect x={84 + i * 190} y={32 - (i % 2) * 12} width="2" height="2" fill="#f0be52" />
              <rect x={144 + i * 190} y={24 + (i % 4) * 5} width="2" height="2" fill="#efe3c8" />
            </React.Fragment>
          ))}
        </g>

        <g style={{ transform: `translate3d(${Math.round(shiftSky * 1.1)}px, 0, 0)` }} opacity="0.22">
          {Array.from({ length: 14 }).map((_, i) => (
            <g key={i} transform={`translate(${i * 250}, 0)`}>
              <rect x="44" y="26" width="28" height="4" fill={palette.cloudFill} />
              <rect x="50" y="23" width="16" height="3" fill={palette.cloudFill} />
              <rect x="158" y="48" width="36" height="5" fill={palette.cloudFill} />
              <rect x="166" y="44" width="20" height="4" fill={palette.cloudFill} />
            </g>
          ))}
        </g>

        {/* Layer 2: Far Greater Caucasus Mountains (parallax 0.25x) */}
        <g style={{ transform: `translate3d(${shiftMtn}px, 0, 0)` }}>
          {Array.from({ length: 10 }).map((_, i) => (
            <g key={i} transform={`translate(${i * 380 - 40}, 0)`}>
              <polygon
                points="0,196 36,158 70,172 112,124 152,162 196,136 238,168 282,120 326,162 380,142 380,198 0,198"
                fill={palette.mountainMain}
              />
              <polygon points="112,124 112,164 84,164" fill={palette.mountainLit} />
              <polygon points="282,120 282,164 252,164" fill={palette.mountainLit} />
              <polygon points="112,124 101,137 109,135 114,139 122,134" fill={palette.snowCap} />
              <polygon points="282,120 271,134 280,132 285,136 293,131" fill={palette.snowCap} />
            </g>
          ))}
        </g>

        {/* Layer 3: Mid Rolling Kartli Hills (parallax 0.50x) */}
        <g style={{ transform: `translate3d(${shiftHill}px, 0, 0)` }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <polygon
              key={i}
              transform={`translate(${i * 420 - 40}, 0)`}
              points="0,198 48,174 108,183 172,168 236,184 302,171 366,184 420,174 420,198 0,198"
              fill={palette.hillFill}
            />
          ))}
        </g>

        {/* Layer 4 + 5: CONTINUOUS WORLD ROAD & ALL 7 GROUNDED LANDMARKS (locked strictly 1.0x) */}
        <g style={{ transform: `translate3d(${shiftWorld + centerXOffset}px, 0, 0)` }}>
          {/* Continuous full-length road & textured foreground */}
          <rect x="-200" y={WORLD_GROUND_Y} width={layout.totalWidth + 600} height="2" fill={palette.roadCurb} />
          <rect x="-200" y={WORLD_GROUND_Y + 2} width={layout.totalWidth + 600} height="20" fill={palette.roadFill} />
          <rect x="-200" y={WORLD_GROUND_Y + 22} width={layout.totalWidth + 600} height="2" fill={palette.roadShadow} />
          <rect x="-200" y={WORLD_GROUND_Y + 24} width={layout.totalWidth + 600} height="80" fill={palette.groundFill} />

          {/* Road stones & paving texture locked to road */}
          {Array.from({ length: Math.ceil((layout.totalWidth + 600) / 24) }).map((_, i) => (
            <React.Fragment key={i}>
              <rect x={i * 24 - 180} y={WORLD_GROUND_Y + 7} width="7" height="1" fill={palette.roadShadow} />
              <rect x={i * 24 - 170} y={WORLD_GROUND_Y + 14} width="9" height="2" fill={palette.roadCurb} opacity="0.65" />
            </React.Fragment>
          ))}

          {/* Milestone Year Posts planted along the road between monarchs */}
          {milestones.map((ms) => (
            <g key={`${ms.x}-${ms.year}`} transform={`translate(${ms.x}, 0)`}>
              <rect x="18" y="182" width="2" height="15" fill="#593524" />
              <rect x="0" y="172" width="38" height="12" fill="#0c0916" />
              <rect x="1" y="173" width="36" height="10" fill="#efe3c8" />
              <text
                x="19"
                y="181"
                textAnchor="middle"
                fill="#231814"
                fontSize="6"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {ms.label}
              </text>
            </g>
          ))}

          {/* All 7 Grounded Historical Landmarks spaced along the SAME road */}
          {stops.map((stop) => (
            <g key={stop.monarch.id} transform={`translate(${stop.anchorX + 162}, 0)`}>
              {renderLandmarkGrounded(stop.monarch.landmark.type, stop.monarch.landmark.palette)}
            </g>
          ))}

          {/* Left-behind horse anchored in world space when walking away after wrong answer */}
          {renderFrame.phase === 'walking_wrong' && activeTransitionRef.current && (
            <g
              transform={`translate(${
                activeTransitionRef.current.fromX + heroWorldScreenX + 18
              }, 178) scale(1.05)`}
            >
              <WaitingHorsePixels />
            </g>
          )}
        </g>

        {/* Screen-locked Characters standing squarely on ground line y=196 (road surface) */}
        <g transform={`translate(${centerXOffset}, 0)`}>
          {/* Dust puffs behind hooves */}
          {renderFrame.dust.map((d, idx) => (
            <rect
              key={idx}
              x={heroWorldScreenX + Math.round(d.x)}
              y={Math.round(d.y)}
              width={d.size}
              height={d.size}
              fill="#dfd3b8"
              opacity={Math.max(0, Math.min(0.85, d.life))}
            />
          ))}

          {/* Waiting Horse beside hero when idle at stop, walking to horse, mounting, or dismounting */}
          {(renderFrame.phase === 'idle' ||
            renderFrame.phase === 'walking_to_horse' ||
            renderFrame.phase === 'mounting' ||
            renderFrame.phase === 'dismounting' ||
            renderFrame.phase === 'enemy_walk_in') && (
            <g transform={`translate(${heroWorldScreenX + 18}, 178) scale(1.05)`}>
              <WaitingHorsePixels />
            </g>
          )}

          {/* Hero: Mounted Horseman during ride, OR Traveler on foot */}
          {renderFrame.phase === 'riding' ? (
            <g transform={`translate(${heroWorldScreenX - 4}, 175) scale(1.12)`}>
              <MountedTravelerPixels gaitFrame={renderFrame.gaitFrame} />
            </g>
          ) : (
            <g
              transform={`translate(${heroWorldScreenX + renderFrame.heroOffsetX + renderFrame.heroKnockbackX}, 177) scale(1.15)`}
            >
              <TravelerPixels
                walkFrame={renderFrame.walkFrame}
                mountFrame={renderFrame.phase === 'mounting' || renderFrame.phase === 'dismounting' ? renderFrame.mountFrame : null}
                flashWhite={renderFrame.heroFlashWhite}
              />
            </g>
          )}

          {/* Active Monarch's Enemy + Grounded Stake Banner (hidden during travel) */}
          {activeStop && !isTraveling && renderFrame.enemyDissolve < 0.99 && (
            <g
              transform={`translate(${enemyScreenX + enemyStartWalkOffset + renderFrame.enemyLungeX}, 0)`}
            >
              {/* Enemy on the road line */}
              <g transform="translate(0, 177) scale(1.15)">
                <EnemyPixels
                  archetype={activeStop.monarch.enemy.archetype}
                  palette={activeStop.monarch.enemy.palette}
                  dissolveProgress={renderFrame.enemyDissolve}
                />
              </g>

              {/* Small Pixel Banner planted in the ground next to enemy (NOT a floating box!) */}
              {renderFrame.enemyDissolve === 0 && (() => {
                const rawName = hideEnemyBanner
                  ? language === 'ka'
                    ? 'დამალული'
                    : 'Hidden'
                  : activeStop.monarch.enemy.factionName[language];
                const maxLen = isPortrait ? 15 : 22;
                const displayName = rawName.length > maxLen ? `${rawName.slice(0, maxLen - 1)}…` : rawName;
                const bannerW = isPortrait ? 64 : 84;
                return (
                  <g transform={`translate(${isPortrait ? 18 : 22}, 0)`}>
                    {/* Wooden pole planted directly into road ground y=200 */}
                    <rect x="2" y="159" width="2" height="41" fill="#231814" />
                    <rect x="2" y="158" width="2" height="1" fill="#f0be52" />
                    {/* Swallowtail wine-red cloth pennant */}
                    <rect x="4" y="160" width={bannerW} height="15" fill="#0c0916" />
                    <rect x="5" y="161" width={bannerW - 2} height="13" fill="#8c1d32" />
                    <rect x="5" y="161" width={bannerW - 2} height="1" fill="#f0be52" />
                    <text
                      x={4 + bannerW / 2}
                      y="170"
                      textAnchor="middle"
                      fill="#f8f1e2"
                      fontSize="5"
                      fontWeight="700"
                      fontFamily="Noto Sans Georgian, sans-serif"
                    >
                      {displayName}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}
        </g>

        {/* Layer 6: Foreground Roadside Tufted Grass & Pebbles (parallax 1.20x) */}
        <g style={{ transform: `translate3d(${shiftFg}px, 0, 0)` }}>
          {Array.from({ length: Math.ceil((layout.totalWidth + 900) / 48) }).map((_, i) => (
            <React.Fragment key={i}>
              <rect x={i * 48 - 120} y="226" width="4" height="2" fill="#231814" opacity="0.65" />
              <rect x={i * 48 - 118} y="224" width="2" height="2" fill="#3b8558" opacity="0.45" />
              <rect x={i * 48 - 96} y="242" width="3" height="2" fill="#231814" opacity="0.55" />
            </React.Fragment>
          ))}
        </g>
      </svg>
    </div>
  );
};
