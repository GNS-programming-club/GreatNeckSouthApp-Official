import {
  BottomSheetBackdrop,
  BottomSheetHandle,
  type BottomSheetHandleProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  type Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Icon from '@/components/ui/icon';
import { easeOut } from '@/constants/motion';
import { Colors, Motion, Radii, Radius, type RadiusScale, Spacing } from '@/constants/theme';
import { useTheme } from '@/contexts/theme-context';
import { useScreenReaderEnabled } from '@/hooks/use-screen-reader-enabled';

export type DetailSheetHandle = {
  present: () => void;
  dismiss: () => void;
};

type DetailSheetProps = {
  children: React.ReactNode;
};

type FocusTarget = React.ComponentRef<typeof Text> | React.ComponentRef<typeof View>;

const MAX_SHEET_HEIGHT_RATIO = 0.85;
const MINIMUM_TAP_SIZE = 44;
const SHEET_CORNER_INSET = Spacing.xs;
const CLOSE_CIRCLE_SIZE = 2 * (Radius.xl - SHEET_CORNER_INSET);
const CLOSE_HIT_SLOP = (MINIMUM_TAP_SIZE - CLOSE_CIRCLE_SIZE) / 2;

const SheetTitleContext = createContext<React.RefObject<FocusTarget | null> | undefined>(undefined);

export function useDetailSheetTitleRef() {
  return useContext(SheetTitleContext);
}

const DetailSheet = forwardRef<DetailSheetHandle, DetailSheetProps>(({ children }, ref) => {
  const { actualTheme } = useTheme();
  const colors = Colors[actualTheme];
  const radius = Radii[actualTheme];
  const styles = useMemo(() => createStyles(colors, radius), [colors, radius]);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const modalRef = useRef<BottomSheetModal>(null);
  const titleRef = useRef<FocusTarget>(null);
  const closeButtonRef = useRef<FocusTarget>(null);

  const dismiss = useCallback(() => modalRef.current?.dismiss(), []);

  useImperativeHandle(ref, () => ({
    present: () => modalRef.current?.present(),
    dismiss,
  }));

  const moveFocusIntoSheet = useCallback((index: number) => {
    const focusTarget = titleRef.current ?? closeButtonRef.current;

    if (index < 0 || !focusTarget) {
      return;
    }

    AccessibilityInfo.sendAccessibilityEvent(focusTarget, 'focus');
  }, []);

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      <BottomSheetBackdrop
        {...props}
        accessible={false}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.5}
      />
    ),
    []
  );

  const ModalLayer = useCallback(
    ({ children: layerChildren }: React.PropsWithChildren) => (
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="box-none"
        accessibilityViewIsModal
        onAccessibilityEscape={dismiss}
      >
        {layerChildren}
      </View>
    ),
    [dismiss]
  );

  const SheetHandle = useCallback(
    (props: BottomSheetHandleProps) => (
      <BottomSheetHandle {...props} accessible={false} indicatorStyle={styles.handleIndicator}>
        <VoiceOverCloseButton
          buttonRef={closeButtonRef}
          onPress={dismiss}
          iconColor={colors.mutedText}
          styles={styles}
        />
      </BottomSheetHandle>
    ),
    [colors.mutedText, dismiss, styles]
  );

  return (
    <BottomSheetModal
      ref={modalRef}
      accessible={false}
      enableDynamicSizing
      maxDynamicContentSize={windowHeight * MAX_SHEET_HEIGHT_RATIO}
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.background}
      handleComponent={SheetHandle}
      containerComponent={ModalLayer}
      onChange={moveFocusIntoSheet}
    >
      <SheetTitleContext.Provider value={titleRef}>
        <BottomSheetScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
        >
          {children}
        </BottomSheetScrollView>
      </SheetTitleContext.Provider>
    </BottomSheetModal>
  );
});

DetailSheet.displayName = 'DetailSheet';

type VoiceOverCloseButtonProps = {
  buttonRef: React.RefObject<FocusTarget | null>;
  onPress: () => void;
  iconColor: string;
  styles: ReturnType<typeof createStyles>;
};

function VoiceOverCloseButton({
  buttonRef,
  onPress,
  iconColor,
  styles,
}: VoiceOverCloseButtonProps) {
  const isScreenReaderEnabled = useScreenReaderEnabled();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(isScreenReaderEnabled ? 1 : 0, {
      duration: reduceMotion ? 0 : Motion.duration.base,
      easing: easeOut,
    });
  }, [isScreenReaderEnabled, opacity, reduceMotion]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      pointerEvents={isScreenReaderEnabled ? 'box-none' : 'none'}
      accessibilityElementsHidden={!isScreenReaderEnabled}
      importantForAccessibility={isScreenReaderEnabled ? 'auto' : 'no-hide-descendants'}
      style={[styles.closeButtonLayer, fadeStyle]}
    >
      <Pressable
        ref={buttonRef}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={CLOSE_HIT_SLOP}
        style={styles.closeCircle}
      >
        <Icon name="x" size={18} color={iconColor} />
      </Pressable>
    </Animated.View>
  );
}

export default DetailSheet;

const createStyles = (colors: (typeof Colors)['light'], radius: RadiusScale) =>
  StyleSheet.create({
    background: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
    },
    handleIndicator: {
      backgroundColor: colors.primary,
      width: 40,
    },
    closeButtonLayer: {
      position: 'absolute',
      top: SHEET_CORNER_INSET,
      left: SHEET_CORNER_INSET,
    },
    closeCircle: {
      width: CLOSE_CIRCLE_SIZE,
      height: CLOSE_CIRCLE_SIZE,
      borderRadius: radius.custom(CLOSE_CIRCLE_SIZE / 2),
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      padding: Spacing.xl,
      gap: Spacing.md,
    },
  });
