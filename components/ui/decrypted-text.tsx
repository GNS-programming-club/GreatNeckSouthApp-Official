import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { scrambleText } from '@/lib/scramble-text';

type DecryptedTextProps = {
  text: string;
  style: StyleProp<TextStyle>;
  scrambleColor: string;
};

const REVEAL_STEP_MS = 45;
const START_DELAY_MS = 200;

function glyphPoolFor(text: string) {
  return Array.from(new Set(Array.from(text).filter((character) => !/\s/.test(character))));
}

export default function DecryptedText({ text, style, scrambleColor }: DecryptedTextProps) {
  const isReducedMotion = useReducedMotion();
  const characters = useMemo(() => Array.from(text), [text]);
  const glyphPool = useMemo(() => glyphPoolFor(text), [text]);
  const [frame, setFrame] = useState(() => ({
    revealedCount: 0,
    shown: scrambleText(text, 0, (index) => glyphPool[(index * 7) % glyphPool.length]),
  }));

  useEffect(() => {
    if (isReducedMotion || frame.revealedCount >= characters.length) {
      return;
    }

    const timer = setTimeout(
      () => {
        const revealedCount = frame.revealedCount + 1;

        setFrame({
          revealedCount,
          shown: scrambleText(
            text,
            revealedCount,
            () => glyphPool[Math.floor(Math.random() * glyphPool.length)]
          ),
        });
      },
      frame.revealedCount === 0 ? START_DELAY_MS : REVEAL_STEP_MS
    );

    return () => clearTimeout(timer);
  }, [characters.length, frame.revealedCount, glyphPool, isReducedMotion, text]);

  const shownCharacters = isReducedMotion ? characters : Array.from(frame.shown);
  const revealedCount = isReducedMotion ? characters.length : frame.revealedCount;

  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text}>
      <Text style={[style, styles.sizer]} importantForAccessibility="no">
        {text}
      </Text>
      <Text style={[style, StyleSheet.absoluteFill]} importantForAccessibility="no">
        {shownCharacters.slice(0, revealedCount).join('')}
        <Text style={{ color: scrambleColor }}>
          {shownCharacters.slice(revealedCount).join('')}
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sizer: {
    opacity: 0,
  },
});
