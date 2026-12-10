import { useEffect, useRef, useState } from 'react';

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
  restPosThreshold: number;
  restVelThreshold: number;
}

export const DEFAULT_SPRING_CONFIG: SpringConfig = {
  stiffness: 300,
  damping: 26,
  mass: 1,
  restPosThreshold: 0.01,
  restVelThreshold: 0.05,
};

const FIXED_DT = 1 / 120;

/**
 * Velocity-preserving damped spring with fixed-timestep integration.
 * Supports mid-flight retargeting: changing `target` keeps both `position`
 * and `velocity` intact so animations never snap or restart.
 */
export class VelocitySpring {
  position: number;
  velocity: number;
  target: number;
  config: SpringConfig;
  private accumulator = 0;

  constructor(initialValue = 0, config: Partial<SpringConfig> = {}) {
    this.position = initialValue;
    this.velocity = 0;
    this.target = initialValue;
    this.config = { ...DEFAULT_SPRING_CONFIG, ...config };
  }

  setTarget(newTarget: number) {
    this.target = newTarget;
  }

  snap(value: number) {
    this.position = value;
    this.target = value;
    this.velocity = 0;
    this.accumulator = 0;
  }

  isAtRest(): boolean {
    return (
      Math.abs(this.target - this.position) <= this.config.restPosThreshold &&
      Math.abs(this.velocity) <= this.config.restVelThreshold
    );
  }

  step(rawDtSeconds: number): number {
    const dt = Math.min(Math.max(0, rawDtSeconds), 0.05);
    this.accumulator += dt;

    const { stiffness, damping, mass } = this.config;

    while (this.accumulator >= FIXED_DT) {
      const displacement = this.position - this.target;
      const springForce = -stiffness * displacement;
      const dampingForce = -damping * this.velocity;
      const acceleration = (springForce + dampingForce) / mass;

      this.velocity += acceleration * FIXED_DT;
      this.position += this.velocity * FIXED_DT;
      this.accumulator -= FIXED_DT;
    }

    if (this.isAtRest()) {
      this.position = this.target;
      this.velocity = 0;
    }

    return this.position;
  }
}

/**
 * Damped horizontal shake curve: ~6 oscillations over 350ms,
 * starting near 8px amplitude and decaying smoothly to 0.
 */
export function dampedShakeOffset(elapsedMs: number): number {
  const durationMs = 350;
  if (elapsedMs <= 0 || elapsedMs >= durationMs) return 0;
  const progress = elapsedMs / durationMs;
  const decay = Math.exp(-progress * 3.8) * (1 - progress);
  const oscillation = Math.sin(progress * Math.PI * 2 * 6);
  return Math.round(9.2 * decay * oscillation * 10) / 10;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * React hook driving a numeric value via VelocitySpring in rAF.
 */
export function useSpringValue(
  target: number,
  initial: number = target,
  config: Partial<SpringConfig> = {}
): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState<number>(initial);
  const springRef = useRef<VelocitySpring | null>(null);
  if (!springRef.current) {
    springRef.current = new VelocitySpring(initial, config);
  }

  useEffect(() => {
    const spring = springRef.current!;
    if (reduced) {
      spring.snap(target);
      setValue(target);
      return;
    }

    spring.setTarget(target);
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const pos = spring.step(dt);
      setValue(pos);
      if (!spring.isAtRest()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (!spring.isAtRest()) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, reduced]);

  return value;
}

/**
 * Rolling integer display value driven by VelocitySpring.
 */
export function useRollingScore(targetScore: number): number {
  const val = useSpringValue(targetScore, targetScore, {
    restPosThreshold: 0.4,
    restVelThreshold: 1.0,
  });
  return Math.round(val);
}
