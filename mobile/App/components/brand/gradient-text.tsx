import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Text as SvgText } from 'react-native-svg';
import { gradientStops, useGradientId } from './gradient-fill';

const MAX_FONT_SCALE = 1.3;
// A rough width of one bold character, as a share of the font size.
const CHARACTER_WIDTH = 0.6;

interface GradientTextProps {
  text: string;
  colors: string[];
  fontSize: number;
}

// One centred line of gradient text. SVG text does not wrap, so it shrinks to fit the line, and
// screen readers do not see it: the parent must supply the accessible label.
export function GradientText({ text, colors, fontSize }: GradientTextProps) {
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const id = useGradientId();

  const preferredSize = fontSize * Math.min(fontScale, MAX_FONT_SCALE);
  const largestFittingSize = width / (text.length * CHARACTER_WIDTH);
  const size = Math.min(preferredSize, largestFittingSize);
  const textWidth = text.length * size * CHARACTER_WIDTH;
  const textStart = (width - textWidth) / 2;

  return (
    <View
      style={{ height: preferredSize * 1.35 }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height="100%">
          <Defs>
            <LinearGradient
              id={id}
              gradientUnits="userSpaceOnUse"
              x1={textStart}
              y1="0"
              x2={textStart + textWidth}
              y2="0">
              {gradientStops(colors)}
            </LinearGradient>
          </Defs>
          <SvgText
            x={width / 2}
            y={preferredSize}
            textAnchor="middle"
            fontSize={size}
            fontWeight="bold"
            fill={`url(#${id})`}>
            {text}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}
