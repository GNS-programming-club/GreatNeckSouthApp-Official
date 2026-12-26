import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import React, { useEffect, useState } from 'react';
import { GestureResponderEvent, Pressable } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Colors } from '@/constants/theme';
import { mix } from '@/lib/color';
import {
  CABINET,
  doorPaths,
  doorTarget,
  Locker,
  LOCKERS,
  lockerAt,
  OPEN_ANGLE,
  PLINTH,
  REST_LOCKER,
  VIEW_FRAME,
} from '@/lib/locker-bank';

type LockerBankProps = {
  width: number;
  colors: (typeof Colors)['light'];
};

type Ink = {
  plate: string;
  highlight: string;
  edge: string;
  middle: string;
  faint: string;
  lineWidth: number;
};

type LockerDoorProps = {
  locker: Locker;
  openLocker: number;
  isLit: boolean;
  isReducedMotion: boolean;
  ink: Ink;
};

const HAIRLINE_WIDTH = 0.9;
const MIDDLE_INK_SHARE = 0.4;
const SWING_DURATION_MS = 700;
const SWING_EASING = Easing.bezier(0.32, 0.72, 0, 1);

function toSkiaPath(svgPath: string) {
  'worklet';

  return Skia.Path.MakeFromSVGString(svgPath) ?? Skia.Path.Make();
}

function LockerDoor({ locker, openLocker, isLit, isReducedMotion, ink }: LockerDoorProps) {
  const target = doorTarget(locker.number, openLocker, OPEN_ANGLE);
  const angle = useSharedValue(target);

  useEffect(() => {
    angle.set(
      isReducedMotion
        ? target
        : withTiming(target, { duration: SWING_DURATION_MS, easing: SWING_EASING })
    );
  }, [angle, target, isReducedMotion]);

  const door = useDerivedValue(() => doorPaths(locker, angle.get()));
  const slab = useDerivedValue(() => toSkiaPath(door.get().slab));
  const face = useDerivedValue(() => toSkiaPath(door.get().face));
  const marks = useDerivedValue(() => toSkiaPath(door.get().marks));
  const cup = useDerivedValue(() => toSkiaPath(door.get().cup));
  const stroke = {
    style: 'stroke',
    strokeWidth: ink.lineWidth,
    strokeJoin: 'round',
    strokeCap: 'round',
  } as const;

  return (
    <Group>
      <Path path={locker.opening} color={ink.plate} />
      <Path path={locker.opening} color={ink.middle} {...stroke} />
      <Path path={locker.inside} color={ink.faint} {...stroke} />
      <Path path={slab} color={ink.plate} />
      <Path path={slab} color={ink.faint} {...stroke} />
      <Path path={face} color={ink.plate} />
      <Path path={face} color={isLit ? ink.highlight : ink.edge} {...stroke} />
      <Path path={marks} color={ink.faint} {...stroke} />
      <Path path={cup} color={isLit ? ink.highlight : ink.middle} {...stroke} />
    </Group>
  );
}

export default function LockerBank({ width, colors }: LockerBankProps) {
  const isReducedMotion = useReducedMotion();
  const [openLocker, setOpenLocker] = useState(0);
  const scale = width / VIEW_FRAME.width;
  const litLocker = openLocker > 0 ? openLocker : REST_LOCKER;
  const ink: Ink = {
    plate: colors.background,
    highlight: colors.text,
    edge: colors.mutedText,
    middle: mix(colors.mutedText, colors.background, MIDDLE_INK_SHARE),
    faint: colors.border,
    lineWidth: HAIRLINE_WIDTH / scale,
  };
  const solidStroke = {
    style: 'stroke',
    strokeWidth: ink.lineWidth,
    strokeJoin: 'round',
    strokeCap: 'round',
  } as const;

  const chooseLocker = (event: GestureResponderEvent) => {
    const tapped = lockerAt(
      VIEW_FRAME.x + event.nativeEvent.locationX / scale,
      VIEW_FRAME.y + event.nativeEvent.locationY / scale
    );

    setOpenLocker(tapped === openLocker ? 0 : tapped);
  };

  return (
    <Pressable
      onPress={chooseLocker}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Canvas style={{ width, height: VIEW_FRAME.height * scale }}>
        <Group
          transform={[{ scale }, { translateX: -VIEW_FRAME.x }, { translateY: -VIEW_FRAME.y }]}
        >
          {[PLINTH, CABINET].map((solid) => (
            <React.Fragment key={solid.outline}>
              <Path path={solid.outline} color={ink.plate} />
              <Path path={solid.outline} color={ink.edge} {...solidStroke} />
              <Path path={solid.crease} color={ink.faint} {...solidStroke} />
            </React.Fragment>
          ))}
          {LOCKERS.map((locker) => (
            <LockerDoor
              key={locker.number}
              locker={locker}
              openLocker={openLocker}
              isLit={locker.number === litLocker}
              isReducedMotion={isReducedMotion}
              ink={ink}
            />
          ))}
        </Group>
      </Canvas>
    </Pressable>
  );
}
