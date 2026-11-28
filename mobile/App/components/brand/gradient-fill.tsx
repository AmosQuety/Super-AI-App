import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export function gradientStops(colors: string[]) {
  return colors.map((color, index) => (
    <Stop key={color + index} offset={index / (colors.length - 1)} stopColor={color} />
  ));
}

// An id that is safe inside url(#...); React's ids contain colons.
export function useGradientId(): string {
  return `gradient${useId().replace(/:/g, '')}`;
}

interface GradientFillProps {
  colors: string[];
  // 'across' runs left to right, 'diagonal' from the top left to the bottom right.
  direction?: 'across' | 'diagonal';
}

// Paints a gradient behind its parent's content. The parent clips it (overflow-hidden).
export function GradientFill({ colors, direction = 'across' }: GradientFillProps) {
  const id = useGradientId();

  return (
    // The wrapper stretches over the parent's padding; percentage sizes on the Svg itself
    // would be measured inside it and leave an unpainted edge.
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2={direction === 'diagonal' ? '1' : '0'}>
            {gradientStops(colors)}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
