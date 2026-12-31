import type { Displacement } from './map-viewport.ts';

export type AxisGlide = { start: number; velocity: number; min: number; max: number };

const DECELERATION_PER_MS = 0.995;
const GLIDE_TIME_CONSTANT = -1 / (1000 * Math.log(DECELERATION_PER_MS));
const GENTLE_FLICK_SPEED = 1000;
const HARD_FLICK_SHARE = 0.5;
const SETTLE_RATE = 12.5;
const SETTLE_DURATION = 1000;
const IMPERCEPTIBLE_DISTANCE = 0.25;
const VISIBLE_DISTANCE = 4;

type GlidePlan = { edge: number; hitsEdge: boolean; secondsToEdge: number };

export function softenFlick(velocity: Displacement): Displacement {
  'worklet';

  const speed = Math.hypot(velocity.x, velocity.y);

  if (speed <= GENTLE_FLICK_SPEED) {
    return velocity;
  }

  const softenedSpeed = GENTLE_FLICK_SPEED + (speed - GENTLE_FLICK_SPEED) * HARD_FLICK_SHARE;

  return {
    x: (velocity.x * softenedSpeed) / speed,
    y: (velocity.y * softenedSpeed) / speed,
  };
}

function planGlide({ start, velocity, min, max }: AxisGlide): GlidePlan {
  'worklet';

  const travel = velocity * GLIDE_TIME_CONSTANT;
  const landing = start + travel;
  const edge = Math.min(Math.max(landing, min), max);

  if (landing === edge) {
    return { edge, hitsEdge: false, secondsToEdge: 0 };
  }

  const startsPastEdge = landing > edge ? start >= edge : start <= edge;

  return {
    edge,
    hitsEdge: true,
    secondsToEdge: startsPastEdge
      ? 0
      : -GLIDE_TIME_CONSTANT * Math.log(1 - (edge - start) / travel),
  };
}

export function glidePosition(axis: AxisGlide, elapsedMs: number): number {
  'worklet';

  const { start, velocity } = axis;
  const { edge, hitsEdge, secondsToEdge } = planGlide(axis);
  const seconds = elapsedMs / 1000;

  if (!hitsEdge || seconds < secondsToEdge) {
    return start + velocity * GLIDE_TIME_CONSTANT * (1 - Math.exp(-seconds / GLIDE_TIME_CONSTANT));
  }

  const settlingSeconds = seconds - secondsToEdge;
  const distancePastEdge = secondsToEdge > 0 ? 0 : start - edge;
  const speedAtEdge = velocity * Math.exp(-secondsToEdge / GLIDE_TIME_CONSTANT);

  return (
    edge +
    (distancePastEdge + (speedAtEdge + SETTLE_RATE * distancePastEdge) * settlingSeconds) *
      Math.exp(-SETTLE_RATE * settlingSeconds)
  );
}

export function glideVelocity(axis: AxisGlide, elapsedMs: number): number {
  'worklet';

  return (glidePosition(axis, elapsedMs + 1) - glidePosition(axis, elapsedMs)) * 1000;
}

export function glideDuration(axis: AxisGlide): number {
  'worklet';

  const { hitsEdge, secondsToEdge } = planGlide(axis);

  if (hitsEdge) {
    return secondsToEdge * 1000 + SETTLE_DURATION;
  }

  const travel = Math.abs(axis.velocity * GLIDE_TIME_CONSTANT);

  return travel <= IMPERCEPTIBLE_DISTANCE
    ? 0
    : GLIDE_TIME_CONSTANT * Math.log(travel / IMPERCEPTIBLE_DISTANCE) * 1000;
}

export function isVisiblyGliding(axis: AxisGlide, elapsedMs: number): boolean {
  'worklet';

  const restingPosition = glidePosition(axis, glideDuration(axis));

  return Math.abs(restingPosition - glidePosition(axis, elapsedMs)) > VISIBLE_DISTANCE;
}
