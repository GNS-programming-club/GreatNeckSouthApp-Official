type ScreenPoint = { x: number; y: number };
type WorldPoint = { x: number; y: number; z: number };
type OutlineSample = { u: number; v: number; normalU: number; normalV: number };

export type Locker = {
  number: number;
  left: number;
  bottom: number;
  facingSign: number;
  opening: string;
  inside: string;
};

export type DoorPaths = { slab: string; face: string; marks: string; cup: string };

export const REST_LOCKER = 5;
export const OPEN_ANGLE = 90;

const COLUMN_COUNT = 6;
const ROW_COUNT = 2;
const CELL_WIDTH = 24;
const CELL_HEIGHT = 38;
const DOOR_GAP = 1.2;
const FRAME_MARGIN = 3;
const PLINTH_HEIGHT = 6;
const BANK_DEPTH = 26;
const DOOR_THICKNESS = 1.4;
const LOCKER_DEPTH = 23;
const BANK_WIDTH = COLUMN_COUNT * CELL_WIDTH + 2 * FRAME_MARGIN;
const BANK_HEIGHT = ROW_COUNT * CELL_HEIGHT + 2 * FRAME_MARGIN;
const DOOR_WIDTH = CELL_WIDTH - 2 * DOOR_GAP;
const DOOR_HEIGHT = CELL_HEIGHT - 2 * DOOR_GAP;
const REST_ANGLE = 22;
const WIDEST_ANGLE = 120;
const CAMERA_AZIMUTH = (45 * Math.PI) / 180;
const CAMERA_TILT = 0.5;
const CAMERA_SCALE = 1.6;
const FIT_CENTER = { x: 200, y: 166 };
const FRAME_PADDING = 4;

function roundedRectangle(
  startU: number,
  startV: number,
  endU: number,
  endV: number,
  radius: number,
  samplesPerCorner = 4
): OutlineSample[] {
  const cornerRadius = Math.max(0, Math.min(radius, (endU - startU) / 2, (endV - startV) / 2));
  const corners = [
    { u: endU - cornerRadius, v: endV - cornerRadius, startDegrees: 0 },
    { u: startU + cornerRadius, v: endV - cornerRadius, startDegrees: 90 },
    { u: startU + cornerRadius, v: startV + cornerRadius, startDegrees: 180 },
    { u: endU - cornerRadius, v: startV + cornerRadius, startDegrees: 270 },
  ];

  return corners.flatMap((corner) =>
    Array.from({ length: samplesPerCorner + 1 }, (_, step) => {
      const angle = ((corner.startDegrees + (90 * step) / samplesPerCorner) * Math.PI) / 180;

      return {
        u: corner.u + cornerRadius * Math.cos(angle),
        v: corner.v + cornerRadius * Math.sin(angle),
        normalU: Math.cos(angle),
        normalV: Math.sin(angle),
      };
    })
  );
}

const DOOR_OUTLINE = roundedRectangle(0, 0, DOOR_WIDTH, DOOR_HEIGHT, 1.8);
const DOOR_VENTS = [0, 1, 2].map((index) =>
  roundedRectangle(
    4,
    DOOR_HEIGHT - 6.6 - index * 3.2,
    DOOR_WIDTH - 4,
    DOOR_HEIGHT - 5.2 - index * 3.2,
    0.7,
    2
  )
);
const NUMBER_PLATE = roundedRectangle(
  DOOR_WIDTH / 2 - 4.5,
  DOOR_HEIGHT - 19,
  DOOR_WIDTH / 2 + 4.5,
  DOOR_HEIGHT - 15,
  1,
  3
);
const LATCH_CUP = roundedRectangle(
  DOOR_WIDTH - 5.6,
  DOOR_HEIGHT / 2 - 7,
  DOOR_WIDTH - 2.8,
  DOOR_HEIGHT / 2 + 2,
  1.2,
  3
);
const INNER_FRAME = roundedRectangle(2.6, 2.6, DOOR_WIDTH - 2.6, DOOR_HEIGHT - 2.6, 1.4, 3);

function fitCamera() {
  const widestSwing = {
    along: Math.cos((WIDEST_ANGLE * Math.PI) / 180) * DOOR_WIDTH,
    out: Math.sin((WIDEST_ANGLE * Math.PI) / 180) * DOOR_WIDTH,
  };
  const framePoints: WorldPoint[] = [
    { x: -4, y: -4, z: 0 },
    { x: BANK_WIDTH + 4, y: BANK_DEPTH + 4, z: 0 },
    { x: BANK_WIDTH + 4, y: -4, z: 0 },
    { x: -4, y: BANK_DEPTH + 4, z: 0 },
    { x: 0, y: 0, z: PLINTH_HEIGHT + BANK_HEIGHT },
    { x: BANK_WIDTH, y: 0, z: PLINTH_HEIGHT + BANK_HEIGHT },
    {
      x: FRAME_MARGIN + widestSwing.along,
      y: BANK_DEPTH + widestSwing.out,
      z: PLINTH_HEIGHT + FRAME_MARGIN,
    },
    {
      x: FRAME_MARGIN + widestSwing.along,
      y: BANK_DEPTH + widestSwing.out,
      z: PLINTH_HEIGHT + BANK_HEIGHT - FRAME_MARGIN,
    },
  ];
  const projected = framePoints.map((point) => projectWithOffset(point.x, point.y, point.z, 0, 0));
  const xs = projected.map((point) => point.x);
  const ys = projected.map((point) => point.y);

  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);

  return {
    offset: {
      x: FIT_CENTER.x - (Math.min(...xs) + Math.max(...xs)) / 2,
      y: FIT_CENTER.y - (Math.min(...ys) + Math.max(...ys)) / 2,
    },
    frame: {
      x: FIT_CENTER.x - width / 2 - FRAME_PADDING,
      y: FIT_CENTER.y - height / 2 - FRAME_PADDING,
      width: width + 2 * FRAME_PADDING,
      height: height + 2 * FRAME_PADDING,
    },
  };
}

function projectWithOffset(x: number, y: number, z: number, offsetX: number, offsetY: number) {
  'worklet';

  const cosine = Math.cos(CAMERA_AZIMUTH);
  const sine = Math.sin(CAMERA_AZIMUTH);
  const lift = Math.sqrt(1 - CAMERA_TILT * CAMERA_TILT);
  const across = x * cosine - y * sine;
  const toward = x * sine + y * cosine;

  return {
    x: offsetX + CAMERA_SCALE * across,
    y: offsetY + CAMERA_SCALE * (toward * CAMERA_TILT - z * lift),
  };
}

const FITTED_CAMERA = fitCamera();
const CAMERA_OFFSET = FITTED_CAMERA.offset;

export const VIEW_FRAME = FITTED_CAMERA.frame;

export function projectPoint(x: number, y: number, z: number): ScreenPoint {
  'worklet';

  return projectWithOffset(x, y, z, CAMERA_OFFSET.x, CAMERA_OFFSET.y);
}

function roundToHundredths(value: number) {
  'worklet';

  return Math.round(value * 100) / 100;
}

function polygonPath(points: ScreenPoint[]) {
  'worklet';

  return `M${points.map((point) => `${roundToHundredths(point.x)} ${roundToHundredths(point.y)}`).join('L')}Z`;
}

function openPath(points: ScreenPoint[]) {
  'worklet';

  if (points.length < 2) {
    return '';
  }

  return `M${points.map((point) => `${roundToHundredths(point.x)} ${roundToHundredths(point.y)}`).join('L')}`;
}

function segmentPath(start: ScreenPoint, end: ScreenPoint) {
  return `M${roundToHundredths(start.x)} ${roundToHundredths(start.y)}L${roundToHundredths(end.x)} ${roundToHundredths(end.y)}`;
}

function convexHull(input: ScreenPoint[]) {
  'worklet';

  const points = input.slice().sort((first, second) => first.x - second.x || first.y - second.y);
  const turn = (origin: ScreenPoint, first: ScreenPoint, second: ScreenPoint) =>
    (first.x - origin.x) * (second.y - origin.y) - (first.y - origin.y) * (second.x - origin.x);
  const lower: ScreenPoint[] = [];
  const upper: ScreenPoint[] = [];

  for (const point of points) {
    while (lower.length > 1 && turn(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) {
      lower.pop();
    }

    lower.push(point);
  }

  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];

    while (upper.length > 1 && turn(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) {
      upper.pop();
    }

    upper.push(point);
  }

  lower.pop();
  upper.pop();

  return lower.concat(upper);
}

function twiceSignedArea(points: ScreenPoint[]) {
  'worklet';

  return points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];

    return sum + point.x * next.y - next.x * point.y;
  }, 0);
}

function facesCamera(sample: OutlineSample) {
  return (
    sample.normalU * Math.sin(CAMERA_AZIMUTH) + sample.normalV * Math.cos(CAMERA_AZIMUTH) >= -1e-6
  );
}

function frontRun(ring: OutlineSample[]) {
  const count = ring.length;
  const start = ring.findIndex(
    (sample, index) => facesCamera(sample) && !facesCamera(ring[(index + count - 1) % count])
  );

  if (start < 0) {
    return facesCamera(ring[0]) ? ring.slice() : [];
  }

  const run: OutlineSample[] = [];

  for (let step = 0; step < count && facesCamera(ring[(start + step) % count]); step += 1) {
    run.push(ring[(start + step) % count]);
  }

  return run;
}

function standingSolid(
  cornerRadius: number,
  bevel: number,
  box: { left: number; near: number; right: number; far: number; base: number; top: number }
) {
  const outline = roundedRectangle(box.left, box.near, box.right, box.far, cornerRadius);
  const inset = roundedRectangle(
    box.left + bevel,
    box.near + bevel,
    box.right - bevel,
    box.far - bevel,
    Math.max(0.3, cornerRadius - bevel)
  );
  const ringAt = (ring: OutlineSample[], height: number) =>
    ring.map((sample) => projectPoint(sample.u, sample.v, height));

  return {
    outline: polygonPath(convexHull(ringAt(outline, box.top).concat(ringAt(outline, box.base)))),
    crease: openPath(ringAt(frontRun(inset), box.top)),
  };
}

function onDoorPlane(point: ScreenPoint, planeY: number) {
  const origin = projectPoint(0, planeY, 0);
  const alongX = projectPoint(1, planeY, 0);
  const alongZ = projectPoint(0, planeY, 1);
  const stepX = { x: alongX.x - origin.x, y: alongX.y - origin.y };
  const stepZ = { x: alongZ.x - origin.x, y: alongZ.y - origin.y };
  const determinant = stepX.x * stepZ.y - stepX.y * stepZ.x;
  const offsetX = point.x - origin.x;
  const offsetY = point.y - origin.y;

  return {
    x: (offsetX * stepZ.y - offsetY * stepZ.x) / determinant,
    z: (stepX.x * offsetY - stepX.y * offsetX) / determinant,
  };
}

function clippedToOpening(start: WorldPoint, end: WorldPoint, left: number, bottom: number) {
  const projectedStart = projectPoint(start.x, start.y, start.z);
  const projectedEnd = projectPoint(end.x, end.y, end.z);
  const planeStart = onDoorPlane(projectedStart, BANK_DEPTH);
  const planeEnd = onDoorPlane(projectedEnd, BANK_DEPTH);
  const margin = 0.9;
  const limits = [
    { direction: planeStart.x - planeEnd.x, room: planeStart.x - (left + margin) },
    { direction: planeEnd.x - planeStart.x, room: left + DOOR_WIDTH - margin - planeStart.x },
    { direction: planeStart.z - planeEnd.z, room: planeStart.z - (bottom + margin) },
    { direction: planeEnd.z - planeStart.z, room: bottom + DOOR_HEIGHT - margin - planeStart.z },
  ];
  let enter = 0;
  let leave = 1;

  for (const limit of limits) {
    if (limit.direction === 0) {
      if (limit.room < 0) {
        return '';
      }

      continue;
    }

    const ratio = limit.room / limit.direction;

    if (limit.direction < 0) {
      enter = Math.max(enter, ratio);
    } else {
      leave = Math.min(leave, ratio);
    }
  }

  if (leave - enter < 0.01) {
    return '';
  }

  const pointAt = (share: number) => ({
    x: projectedStart.x + (projectedEnd.x - projectedStart.x) * share,
    y: projectedStart.y + (projectedEnd.y - projectedStart.y) * share,
  });

  return segmentPath(pointAt(enter), pointAt(leave));
}

function buildLocker(column: number, row: number): Locker {
  const left = FRAME_MARGIN + column * CELL_WIDTH + DOOR_GAP;
  const bottom = PLINTH_HEIGHT + FRAME_MARGIN + row * CELL_HEIGHT + DOOR_GAP;
  const shelfHeight = bottom + DOOR_HEIGHT - 9.5;
  const right = left + DOOR_WIDTH;
  const closedFace = DOOR_OUTLINE.map((sample) =>
    projectPoint(left + sample.u, BANK_DEPTH + DOOR_THICKNESS, bottom + sample.v)
  );

  return {
    number: (ROW_COUNT - 1 - row) * COLUMN_COUNT + column + 1,
    left,
    bottom,
    facingSign: Math.sign(twiceSignedArea(closedFace)),
    opening: polygonPath(
      DOOR_OUTLINE.map((sample) => projectPoint(left + sample.u, BANK_DEPTH, bottom + sample.v))
    ),
    inside: [
      clippedToOpening(
        { x: left, y: BANK_DEPTH, z: bottom },
        { x: left, y: BANK_DEPTH - LOCKER_DEPTH, z: bottom },
        left,
        bottom
      ),
      clippedToOpening(
        { x: left, y: BANK_DEPTH - 1.6, z: shelfHeight },
        { x: right, y: BANK_DEPTH - 1.6, z: shelfHeight },
        left,
        bottom
      ),
      clippedToOpening(
        { x: left, y: BANK_DEPTH - 1.6, z: shelfHeight },
        { x: left, y: BANK_DEPTH - LOCKER_DEPTH, z: shelfHeight },
        left,
        bottom
      ),
    ].join(''),
  };
}

export const LOCKERS: Locker[] = Array.from({ length: COLUMN_COUNT }, (_, column) =>
  Array.from({ length: ROW_COUNT }, (__, row) => buildLocker(column, row))
).flat();

export const PLINTH = standingSolid(5, 1.6, {
  left: -4,
  near: -4,
  right: BANK_WIDTH + 4,
  far: BANK_DEPTH + 4,
  base: 0,
  top: PLINTH_HEIGHT,
});

export const CABINET = standingSolid(3, 1.4, {
  left: 0,
  near: 0,
  right: BANK_WIDTH,
  far: BANK_DEPTH,
  base: PLINTH_HEIGHT,
  top: PLINTH_HEIGHT + BANK_HEIGHT,
});

export function doorPaths(locker: Locker, angleDegrees: number): DoorPaths {
  'worklet';

  const cosine = Math.cos((angleDegrees * Math.PI) / 180);
  const sine = Math.sin((angleDegrees * Math.PI) / 180);
  const placeAt = (offset: number) => (sample: OutlineSample) =>
    projectPoint(
      locker.left + sample.u * cosine - offset * sine,
      BANK_DEPTH + DOOR_THICKNESS / 2 + sample.u * sine + offset * cosine,
      locker.bottom + sample.v
    );
  const front = DOOR_OUTLINE.map(placeAt(DOOR_THICKNESS / 2));
  const back = DOOR_OUTLINE.map(placeAt(-DOOR_THICKNESS / 2));
  const isOutsideShown = twiceSignedArea(front) * locker.facingSign > 0;
  const shownOffset = isOutsideShown ? DOOR_THICKNESS / 2 : -DOOR_THICKNESS / 2;
  const markRings = isOutsideShown ? [...DOOR_VENTS, NUMBER_PLATE] : [...DOOR_VENTS, INNER_FRAME];

  return {
    slab: polygonPath(convexHull(front.concat(back))),
    face: polygonPath(isOutsideShown ? front : back),
    marks: markRings.map((ring) => polygonPath(ring.map(placeAt(shownOffset)))).join(''),
    cup: isOutsideShown ? polygonPath(LATCH_CUP.map(placeAt(shownOffset))) : '',
  };
}

export function lockerAt(x: number, y: number) {
  const point = onDoorPlane({ x, y }, BANK_DEPTH + DOOR_THICKNESS);

  if (
    point.x < 0 ||
    point.x > BANK_WIDTH ||
    point.z < PLINTH_HEIGHT ||
    point.z > PLINTH_HEIGHT + BANK_HEIGHT
  ) {
    return 0;
  }

  const clamp = (value: number, highest: number) => Math.max(0, Math.min(highest, value));
  const column = clamp(Math.floor((point.x - FRAME_MARGIN) / CELL_WIDTH), COLUMN_COUNT - 1);
  const row = clamp(
    Math.floor((point.z - PLINTH_HEIGHT - FRAME_MARGIN) / CELL_HEIGHT),
    ROW_COUNT - 1
  );

  return (ROW_COUNT - 1 - row) * COLUMN_COUNT + column + 1;
}

export function doorTarget(lockerNumber: number, openLocker: number, openAngle: number) {
  if (lockerNumber === openLocker) {
    return openAngle;
  }

  return openLocker === 0 && lockerNumber === REST_LOCKER ? REST_ANGLE : 0;
}
