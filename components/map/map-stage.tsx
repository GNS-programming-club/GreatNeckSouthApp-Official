import { Image } from 'expo-image';
import React, {
  forwardRef,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Image as RNImage,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import MapSpotlight from '@/components/map/map-spotlight';
import type { MapSpotlightTarget, MapViewportValues, ScaleBound } from '@/components/map/map-types';
import { Colors, Motion, Radii, type RadiusScale } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';
import {
  glideDuration,
  glidePosition,
  glideVelocity,
  isVisiblyGliding,
  softenFlick,
  type AxisGlide,
} from '@/lib/map-glide';
import {
  MAX_SCALE,
  MIN_SCALE,
  clampViewport,
  dragViewport,
  fitAll,
  fitImage,
  focusOnBox,
  pinchViewport,
  scaleAround,
  translateRanges,
  uncoversMap,
  zoomAround,
  zoomStep,
  type Box,
  type Displacement,
  type Insets,
  type MapFrame,
  type Viewport,
  type ZoomDirection,
} from '@/lib/map-viewport';

const MAP_IMAGE = require('../../assets/images/school-map.png');

const resolvedMapImage = RNImage.resolveAssetSource(MAP_IMAGE);

if (!resolvedMapImage?.width || !resolvedMapImage.height) {
  throw new Error('School map image asset could not be resolved to a known size');
}

const MAP_IMAGE_SIZE = { width: resolvedMapImage.width, height: resolvedMapImage.height };

const DOUBLE_TAP_ZOOM_FACTOR = 2.5;
const SCALE_BOUND_TOLERANCE = 0.001;
const MAP_TAP_MAX_DURATION_MS = 250;
const MAP_TAP_MAX_TRAVEL = 10;

type TouchStart = { x: number; y: number; timestamp: number };

type Glide = { x: AxisGlide; y: AxisGlide };

type SettledView = { viewport: Viewport; focusedBox: Box | null };

type Surroundings = { frame: MapFrame | null; obscured: Insets };

export type MapStageHandle = {
  zoom: (direction: ZoomDirection) => void;
  fit: () => void;
  focus: (box: Box) => void;
};

type MapStageProps = {
  obscured: Insets;
  spotlight: MapSpotlightTarget | null;
  onScaleBoundChange: (bound: ScaleBound) => void;
  onGestureStart: () => void;
  onMapTap: () => void;
};

const MapStage = forwardRef<MapStageHandle, MapStageProps>(
  ({ obscured, spotlight, onScaleBoundChange, onGestureStart, onMapTap }, ref) => {
    const { actualTheme } = useTheme();
    const colors = Colors[actualTheme];
    const radius = Radii[actualTheme];
    const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);
    const reduceMotion = useReducedMotion();

    const [frame, setFrame] = useState<MapFrame | null>(null);
    const tapStart = useRef<TouchStart | null>(null);

    const scale = useSharedValue(MIN_SCALE);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const glide = useSharedValue<Glide | null>(null);
    const glideElapsed = useSharedValue(0);
    const needsRelease = useSharedValue(false);
    const settledView = useSharedValue<SettledView | null>(null);
    const lastSurroundings = useRef<Surroundings | null>(null);
    const didCatchGlide = useRef(false);
    const viewport: MapViewportValues = { scale, translateX, translateY };

    const readViewport = (): Viewport => {
      'worklet';

      return { scale: scale.get(), translateX: translateX.get(), translateY: translateY.get() };
    };

    const applyViewport = (target: Viewport) => {
      'worklet';

      scale.set(target.scale);
      translateX.set(target.translateX);
      translateY.set(target.translateY);
    };

    const stopGlide = () => {
      'worklet';

      glide.set(null);
      cancelAnimation(glideElapsed);
    };

    const animateViewport = (target: Viewport, focusedBox: Box | null = null) => {
      'worklet';

      stopGlide();
      needsRelease.set(false);
      settledView.set({ viewport: target, focusedBox });

      if (reduceMotion) {
        applyViewport(target);

        return;
      }

      scale.set(withSpring(target.scale, Motion.settleSpring));
      translateX.set(withSpring(target.translateX, Motion.settleSpring));
      translateY.set(withSpring(target.translateY, Motion.settleSpring));
    };

    const stopViewportAnimation = () => {
      'worklet';

      cancelAnimation(scale);
      cancelAnimation(translateX);
      cancelAnimation(translateY);
      stopGlide();
    };

    const followFingers = () => {
      'worklet';

      needsRelease.set(true);
      settledView.set(null);
    };

    const releaseViewport = (velocity: Displacement) => {
      'worklet';

      needsRelease.set(false);

      if (!frame) return;

      const current = readViewport();

      if (reduceMotion) {
        applyViewport(clampViewport(current, frame, obscured));

        return;
      }

      const range = translateRanges(current.scale, frame, obscured);
      const nextGlide = {
        x: { start: current.translateX, velocity: velocity.x, ...range.x },
        y: { start: current.translateY, velocity: velocity.y, ...range.y },
      };
      const duration = Math.max(glideDuration(nextGlide.x), glideDuration(nextGlide.y));

      if (duration === 0) return;

      glide.set(nextGlide);
      glideElapsed.set(0);
      glideElapsed.set(
        withTiming(duration, { duration, easing: Easing.linear }, (finished) => {
          if (!finished) return;

          translateX.set(glidePosition(nextGlide.x, duration));
          translateY.set(glidePosition(nextGlide.y, duration));
          glide.set(null);
        })
      );
    };

    const resettleViewport = (isMapUncovered: boolean) => {
      'worklet';

      if (!frame || needsRelease.get()) return;

      const settled = settledView.get();

      if (settled?.focusedBox && spotlight) {
        animateViewport(focusOnBox(settled.focusedBox, frame, obscured), settled.focusedBox);

        return;
      }

      if (!isMapUncovered) return;

      if (settled) {
        animateViewport(clampViewport(settled.viewport, frame, obscured));

        return;
      }

      const currentGlide = glide.get();
      const elapsed = glideElapsed.get();
      const velocity = currentGlide
        ? { x: glideVelocity(currentGlide.x, elapsed), y: glideVelocity(currentGlide.y, elapsed) }
        : { x: 0, y: 0 };

      stopGlide();
      releaseViewport(velocity);
    };

    const handleSurroundingsChange = useEffectEvent((next: Surroundings) => {
      const previous = lastSurroundings.current;

      lastSurroundings.current = next;

      if (!previous?.frame) return;

      const isMapUncovered =
        previous.frame !== next.frame || uncoversMap(previous.obscured, next.obscured);

      scheduleOnUI(resettleViewport, isMapUncovered);
    });

    useEffect(() => {
      handleSurroundingsChange({ frame, obscured });
    }, [frame, obscured]);

    const markGlideCaught = () => {
      didCatchGlide.current = true;
    };

    useImperativeHandle(ref, () => ({
      zoom: (direction) => {
        if (frame) animateViewport(zoomStep(readViewport(), direction, frame, obscured));
      },
      fit: () => {
        if (frame) animateViewport(fitAll(frame, obscured));
      },
      focus: (box) => {
        if (frame) animateViewport(focusOnBox(box, frame, obscured), box);
      },
    }));

    useAnimatedReaction(
      () => {
        const current = scale.get();

        if (current <= MIN_SCALE + SCALE_BOUND_TOLERANCE) return 'min';

        if (current >= MAX_SCALE - SCALE_BOUND_TOLERANCE) return 'max';

        return 'mid';
      },
      (bound, previousBound) => {
        if (bound !== previousBound) {
          scheduleOnRN(onScaleBoundChange, bound);
        }
      }
    );

    useAnimatedReaction(
      () => glideElapsed.get(),
      (elapsed) => {
        const currentGlide = glide.get();

        if (!currentGlide) return;

        translateX.set(glidePosition(currentGlide.x, elapsed));
        translateY.set(glidePosition(currentGlide.y, elapsed));
      }
    );

    const handleLayout = (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      const stage = { width, height };
      const fitted = fitImage(stage, MAP_IMAGE_SIZE);

      if (!fitted) return;

      const nextFrame = { stage, fitted, image: MAP_IMAGE_SIZE };

      if (!frame) {
        applyViewport(fitAll(nextFrame, obscured));
      }

      setFrame(nextFrame);
    };

    const panGesture = Gesture.Pan()
      .onBegin(() => {
        const currentGlide = glide.get();

        if (!currentGlide) return;

        const elapsed = glideElapsed.get();

        stopGlide();
        needsRelease.set(true);

        if (
          isVisiblyGliding(currentGlide.x, elapsed) ||
          isVisiblyGliding(currentGlide.y, elapsed)
        ) {
          scheduleOnRN(markGlideCaught);
        }
      })
      .onStart(() => {
        stopViewportAnimation();
        followFingers();
        scheduleOnRN(onGestureStart);
      })
      .onChange((event) => {
        if (!frame) return;

        followFingers();
        applyViewport(
          dragViewport(readViewport(), { x: event.changeX, y: event.changeY }, frame, obscured)
        );
      })
      .onFinalize((event, didSucceed) => {
        if (!needsRelease.get()) return;

        releaseViewport(
          didSucceed ? softenFlick({ x: event.velocityX, y: event.velocityY }) : { x: 0, y: 0 }
        );
      });

    const pinchGesture = Gesture.Pinch()
      .onStart(() => {
        stopViewportAnimation();
        followFingers();
        scheduleOnRN(onGestureStart);
      })
      .onChange((event) => {
        if (!frame) return;

        const current = readViewport();
        const focalPoint = { x: event.focalX, y: event.focalY };

        followFingers();
        applyViewport(
          pinchViewport(
            current,
            scaleAround(current, event.scaleChange, focalPoint, frame),
            frame,
            obscured
          )
        );
      });

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .maxDuration(250)
      .onEnd((event) => {
        if (!frame) return;

        const current = readViewport();

        if (current.scale > MIN_SCALE + SCALE_BOUND_TOLERANCE) {
          animateViewport(fitAll(frame, obscured));

          return;
        }

        animateViewport(
          zoomAround(current, DOUBLE_TAP_ZOOM_FACTOR, { x: event.x, y: event.y }, frame, obscured)
        );
      });

    const composedGesture = Gesture.Race(
      doubleTapGesture,
      Gesture.Simultaneous(panGesture, pinchGesture)
    );

    const handleTouchStart = (event: GestureResponderEvent) => {
      const { touches, pageX, pageY, timestamp } = event.nativeEvent;

      tapStart.current = touches.length > 1 ? null : { x: pageX, y: pageY, timestamp };
    };

    const handleTouchEnd = (event: GestureResponderEvent) => {
      const start = tapStart.current;
      const wasCatchingGlide = didCatchGlide.current;

      tapStart.current = null;
      didCatchGlide.current = false;

      if (!start || wasCatchingGlide) return;

      const { pageX, pageY, timestamp } = event.nativeEvent;
      const travel = Math.hypot(pageX - start.x, pageY - start.y);

      if (timestamp - start.timestamp <= MAP_TAP_MAX_DURATION_MS && travel <= MAP_TAP_MAX_TRAVEL) {
        onMapTap();
      }
    };

    const contentStyle = useAnimatedStyle(() => ({
      transform: [
        { translateX: translateX.get() },
        { translateY: translateY.get() },
        { scale: scale.get() },
      ],
    }));

    return (
      <View
        style={styles.root}
        onLayout={handleLayout}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          tapStart.current = null;
          didCatchGlide.current = false;
        }}
      >
        <GestureDetector gesture={composedGesture}>
          <Animated.View style={styles.stage}>
            {frame ? (
              <Animated.View
                style={[
                  styles.mapContent,
                  { width: frame.fitted.width, height: frame.fitted.height },
                  contentStyle,
                ]}
              >
                <Image
                  source={MAP_IMAGE}
                  contentFit="fill"
                  style={styles.mapImage}
                  accessibilityLabel="School floor map"
                />
              </Animated.View>
            ) : null}
          </Animated.View>
        </GestureDetector>

        {frame && spotlight ? (
          <MapSpotlight target={spotlight} frame={frame} obscured={obscured} viewport={viewport} />
        ) : null}
      </View>
    );
  }
);

MapStage.displayName = 'MapStage';

export default MapStage;

const createStyles = (colors: (typeof Colors)['light'], radius: RadiusScale) =>
  StyleSheet.create({
    root: {
      ...StyleSheet.absoluteFill,
      overflow: 'hidden',
      backgroundColor: colors.background,
    },
    stage: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    mapContent: {
      borderRadius: radius.sm,
      borderCurve: 'continuous',
      overflow: 'hidden',
    },
    mapImage: {
      width: '100%',
      height: '100%',
    },
  });
