import test from 'node:test';
import assert from 'node:assert/strict';
import { getDailyQuestions } from './daily';
import { dampedShakeOffset, VelocitySpring } from './springs';
import {
  computeWorldLayout,
  getQuestionArtifactKind,
  interpolateSkyPalette,
  MAX_RIDE_MS,
  MAX_STOP_GAP_PX,
  MIN_RIDE_MS,
  MIN_STOP_GAP_PX,
} from './world';

test('VelocitySpring steps toward target and preserves position & velocity on mid-flight retarget', () => {
  const spring = new VelocitySpring(0);
  assert.equal(spring.config.stiffness, 300);
  assert.equal(spring.config.damping, 26);
  assert.equal(spring.config.mass, 1);

  spring.setTarget(500);
  for (let i = 0; i < 6; i++) {
    spring.step(1 / 60);
  }

  const posBeforeRetarget = spring.position;
  const velBeforeRetarget = spring.velocity;
  assert.ok(posBeforeRetarget > 0 && posBeforeRetarget < 500);
  assert.ok(velBeforeRetarget > 0);

  // Mid-flight retarget must keep exact current position and velocity
  spring.setTarget(900);
  assert.equal(spring.position, posBeforeRetarget);
  assert.equal(spring.velocity, velBeforeRetarget);

  // Run until rest
  for (let i = 0; i < 240; i++) {
    spring.step(1 / 60);
  }
  assert.equal(spring.isAtRest(), true);
  assert.equal(spring.position, 900);
  assert.equal(spring.velocity, 0);
});

test('dampedShakeOffset produces ~6 decaying oscillations inside 350ms and 0 outside', () => {
  assert.equal(dampedShakeOffset(0), 0);
  assert.equal(dampedShakeOffset(350), 0);

  const sample1 = dampedShakeOffset(15);
  const sampleLate = dampedShakeOffset(295);
  assert.ok(Math.abs(sample1) > 5 && Math.abs(sample1) <= 9, `sample1=${sample1}`);
  assert.ok(Math.abs(sampleLate) < Math.abs(sample1), `late=${sampleLate}, early=${sample1}`);

  // Count sign changes across 350ms to confirm multi-oscillation shake
  let prev = 0;
  let flips = 0;
  for (let t = 5; t < 345; t += 5) {
    const val = dampedShakeOffset(t);
    if (prev !== 0 && val !== 0 && Math.sign(prev) !== Math.sign(val)) {
      flips += 1;
    }
    if (val !== 0) prev = val;
  }
  assert.ok(flips >= 9, `Expected ~5-6 oscillations (>=9 sign flips), got ${flips}`);
});

test('continuous world layout spaces stops proportionally by years with 2.5s-3.5s rides and milestones', () => {
  const qs = getDailyQuestions('2026-05-01');
  const { stops, milestones } = computeWorldLayout(qs);

  assert.equal(stops.length, 7);
  assert.equal(stops[0].anchorX, 0);
  assert.equal(milestones.length, 6);

  for (let i = 1; i < stops.length; i++) {
    const gap = stops[i].anchorX - stops[i - 1].anchorX;
    assert.ok(gap >= MIN_STOP_GAP_PX && gap <= MAX_STOP_GAP_PX, `gap ${gap} out of bounds`);
    assert.ok(
      stops[i].travelDurationMs >= MIN_RIDE_MS && stops[i].travelDurationMs <= MAX_RIDE_MS,
      `travelDurationMs ${stops[i].travelDurationMs} out of 2500..3500ms`
    );
  }
});

test('era artifact classification and continuous sky blending', () => {
  assert.equal(getQuestionArtifactKind(-299), 'stone');
  assert.equal(getQuestionArtifactKind(447), 'stone');
  assert.equal(getQuestionArtifactKind(1089), 'manuscript');
  assert.equal(getQuestionArtifactKind(1699), 'manuscript');
  assert.equal(getQuestionArtifactKind(1744), 'banner');

  const mid = interpolateSkyPalette('dawn', 'dusk', 0.5);
  assert.equal(mid.bands.length, 11);
  assert.notEqual(mid.bands[0], interpolateSkyPalette('dawn', 'dusk', 0).bands[0]);
  assert.notEqual(mid.bands[0], interpolateSkyPalette('dawn', 'dusk', 1).bands[0]);
});
