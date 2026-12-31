import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_SCALE,
  MIN_SCALE,
  clampViewport,
  dragViewport,
  fitAll,
  fitImage,
  focusOnBox,
  pinchViewport,
  parseBox,
  projectBox,
  uncoversMap,
  zoomAround,
  zoomStep,
  type MapFrame,
} from './map-viewport.ts';

const frame: MapFrame = {
  stage: { width: 400, height: 400 },
  fitted: { width: 400, height: 200 },
  image: { width: 2000, height: 1000 },
};

const unobscured = { top: 0, right: 0, bottom: 0, left: 0 };

test('fitting a wide image into a square stage keeps its aspect ratio', () => {
  assert.deepEqual(fitImage({ width: 400, height: 400 }, { width: 2000, height: 1000 }), {
    width: 400,
    height: 200,
  });
});

test('fitting before the stage has been measured yields no size', () => {
  assert.equal(fitImage({ width: 0, height: 0 }, { width: 2000, height: 1000 }), null);
});

test('fit-all shows the whole map at the minimum scale', () => {
  assert.equal(fitAll(frame, unobscured).scale, MIN_SCALE);
});

test('fit-all centers the map in the part of the stage not covered by overlays', () => {
  const viewport = fitAll(frame, { top: 100, right: 0, bottom: 0, left: 0 });

  assert.equal(viewport.translateY, 50);
});

test('focusing on a small box zooms in no further than the maximum scale', () => {
  const box = { x: 900, y: 450, width: 200, height: 100 };

  assert.equal(focusOnBox(box, frame, unobscured, 0).scale, MAX_SCALE);
});

test('focusing on a box larger than the stage never zooms out past the full map', () => {
  const box = { x: 0, y: 0, width: 2000, height: 1000 };

  assert.equal(focusOnBox(box, frame, unobscured, 0).scale, MIN_SCALE);
});

test('focusing leaves padding around the box', () => {
  const box = { x: 500, y: 250, width: 1000, height: 500 };

  assert.equal(focusOnBox(box, frame, unobscured, 50).scale, 1.5);
});

test('focusing on an off-center box moves it to the middle of the stage', () => {
  const box = { x: 1400, y: 450, width: 200, height: 100 };

  assert.equal(focusOnBox(box, frame, unobscured, 0).translateX, -600);
});

test('focusing centers the box in the part of the stage not covered by overlays', () => {
  const box = { x: 900, y: 450, width: 200, height: 100 };
  const overlays = { top: 100, right: 0, bottom: 0, left: 0 };

  assert.equal(focusOnBox(box, frame, overlays, 0).translateY, 50);
});

test('focusing on a box at the image edge stops before the stage shows past the map', () => {
  const box = { x: 1900, y: 450, width: 100, height: 100 };

  assert.equal(focusOnBox(box, frame, unobscured, 0).translateX, -1000);
});

const searchBarAndTabBar = { top: 120, right: 0, bottom: 100, left: 0 };

test('a zoomed-in map can be dragged down until its top edge clears the search bar', () => {
  const viewport = clampViewport(
    { scale: 4, translateX: 0, translateY: 900 },
    frame,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, 320);
});

test('a zoomed-in map can be dragged up until its bottom edge clears the tab bar', () => {
  const viewport = clampViewport(
    { scale: 4, translateX: 0, translateY: -900 },
    frame,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, -300);
});

test('a map smaller than the open area cannot slide under the search bar', () => {
  const smallMap = { ...frame, fitted: { width: 200, height: 100 } };
  const viewport = clampViewport(
    { scale: 1, translateX: 0, translateY: -300 },
    smallMap,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, -30);
});

test('focusing on a room at the top of the map keeps it below the search bar', () => {
  const box = { x: 900, y: 0, width: 200, height: 100 };
  const viewport = focusOnBox(box, frame, searchBarAndTabBar, 0);

  assert.equal(projectBox(box, viewport, frame).y, 120);
});

test('the zoom buttons keep the middle of the open area in place', () => {
  const overlays = { top: 100, right: 0, bottom: 0, left: 0 };
  const viewport = zoomStep({ scale: 2, translateX: 0, translateY: 0 }, 'in', frame, overlays);

  assert.equal(viewport.translateY, -50);
});

test('zooming in doubles the scale', () => {
  const viewport = zoomStep({ scale: 2, translateX: 100, translateY: 0 }, 'in', frame, unobscured);

  assert.equal(viewport.scale, 4);
});

test('zooming in keeps the point at the stage center in place', () => {
  const viewport = zoomStep({ scale: 2, translateX: 100, translateY: 0 }, 'in', frame, unobscured);

  assert.equal(viewport.translateX, 200);
});

test('zooming in stops at the maximum scale', () => {
  const viewport = zoomStep({ scale: 4, translateX: 0, translateY: 0 }, 'in', frame, unobscured);

  assert.equal(viewport.scale, MAX_SCALE);
});

test('zooming out stops at the minimum scale', () => {
  const viewport = zoomStep({ scale: 1.5, translateX: 0, translateY: 0 }, 'out', frame, unobscured);

  assert.equal(viewport.scale, MIN_SCALE);
});

test('zooming out to the full map pulls a sideways offset back inside the stage', () => {
  const viewport = zoomStep(
    { scale: 1.5, translateX: 50, translateY: 0 },
    'out',
    frame,
    unobscured
  );

  assert.equal(viewport.translateX, 0);
});

test('pinching around a finger keeps the map point under that finger still', () => {
  const viewport = zoomAround(
    { scale: 1, translateX: 0, translateY: 0 },
    2,
    { x: 300, y: 200 },
    frame,
    unobscured
  );

  assert.equal(viewport.translateX, -100);
});

test('a zoomed-in map cannot be dragged far enough to show the stage behind it', () => {
  const viewport = clampViewport({ scale: 2, translateX: 900, translateY: 0 }, frame, unobscured);

  assert.equal(viewport.translateX, 200);
});

test('a map smaller than the stage can slide but stays inside the stage', () => {
  const viewport = clampViewport({ scale: 1, translateX: 0, translateY: -300 }, frame, unobscured);

  assert.equal(viewport.translateY, -100);
});

test('dragging moves the map exactly as far as the finger while inside its edges', () => {
  const viewport = dragViewport(
    { scale: 4, translateX: 0, translateY: 0 },
    { x: 30, y: -45 },
    frame,
    searchBarAndTabBar
  );

  assert.deepEqual(viewport, { scale: 4, translateX: 30, translateY: -45 });
});

test('dragging past the edge stretches the map by less than the finger moves', () => {
  const atTopEdge = { scale: 4, translateX: 0, translateY: 320 };
  const viewport = dragViewport(atTopEdge, { x: 0, y: 40 }, frame, searchBarAndTabBar);

  assert.ok(viewport.translateY > 335);
  assert.ok(viewport.translateY < 345);
});

test('the further past the edge the map is, the less it stretches', () => {
  const nearEdge = { scale: 4, translateX: 0, translateY: 330 };
  const farPastEdge = { scale: 4, translateX: 0, translateY: 480 };
  const nearStretch =
    dragViewport(nearEdge, { x: 0, y: 10 }, frame, searchBarAndTabBar).translateY - 330;
  const farStretch =
    dragViewport(farPastEdge, { x: 0, y: 10 }, frame, searchBarAndTabBar).translateY - 480;

  assert.ok(farStretch < nearStretch);
});

test('dragging after the keyboard closes continues from where the map was', () => {
  const leftHighByKeyboard = { scale: 4, translateX: 0, translateY: -500 };
  const viewport = dragViewport(leftHighByKeyboard, { x: 0, y: 10 }, frame, searchBarAndTabBar);

  assert.equal(viewport.translateY, -490);
});

test('pinching after the keyboard closes does not make the map jump', () => {
  const leftHighByKeyboard = { scale: 4, translateX: 0, translateY: -500 };
  const viewport = pinchViewport(leftHighByKeyboard, leftHighByKeyboard, frame, searchBarAndTabBar);

  assert.equal(viewport.translateY, -500);
});

test('pinching cannot push the map further past the edge the keyboard left it at', () => {
  const leftHighByKeyboard = { scale: 4, translateX: 0, translateY: -500 };
  const viewport = pinchViewport(
    leftHighByKeyboard,
    { ...leftHighByKeyboard, translateY: -600 },
    frame,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, -500);
});

test('pinching cannot push the map further past its top edge than it already is', () => {
  const pastTopEdge = { scale: 4, translateX: 0, translateY: 500 };
  const viewport = pinchViewport(
    pastTopEdge,
    { ...pastTopEdge, translateY: 600 },
    frame,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, 500);
});

test('zooming out by pinch keeps the map no further past its edge than before', () => {
  const twoHundredPastEdge = { scale: 4, translateX: 0, translateY: -500 };
  const viewport = pinchViewport(
    twoHundredPastEdge,
    { scale: 2, translateX: 0, translateY: -600 },
    frame,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, -300);
});

test('double-tapping near the top lets the map edge come down to the search bar', () => {
  const viewport = zoomAround(
    { scale: 2, translateX: 0, translateY: 100 },
    2,
    { x: 200, y: 0 },
    frame,
    searchBarAndTabBar
  );

  assert.equal(viewport.translateY, 320);
});

test('closing the keyboard uncovers part of the map', () => {
  assert.equal(uncoversMap({ ...searchBarAndTabBar, bottom: 350 }, searchBarAndTabBar), true);
});

test('opening the keyboard uncovers nothing', () => {
  assert.equal(uncoversMap(searchBarAndTabBar, { ...searchBarAndTabBar, bottom: 350 }), false);
});

test('a box on the full map is projected into stage coordinates', () => {
  const box = { x: 900, y: 450, width: 200, height: 100 };

  assert.deepEqual(projectBox(box, { scale: 1, translateX: 0, translateY: 0 }, frame), {
    x: 180,
    y: 190,
    width: 40,
    height: 20,
  });
});

test('a box on a zoomed and moved map is projected into stage coordinates', () => {
  const box = { x: 900, y: 450, width: 200, height: 100 };

  assert.deepEqual(projectBox(box, { scale: 2, translateX: 30, translateY: -10 }, frame), {
    x: 190,
    y: 170,
    width: 80,
    height: 40,
  });
});

test('a well-formed box is read from the room data', () => {
  assert.deepEqual(parseBox({ x: 10, y: 20, width: 30, height: 40 }), {
    x: 10,
    y: 20,
    width: 30,
    height: 40,
  });
});

test('a room without a box reads as having none', () => {
  assert.equal(parseBox(undefined), null);
});

test('a box missing a dimension reads as having none', () => {
  assert.equal(parseBox({ x: 10, y: 20, width: 30 }), null);
});

test('a box with a zero width reads as having none', () => {
  assert.equal(parseBox({ x: 10, y: 20, width: 0, height: 40 }), null);
});
