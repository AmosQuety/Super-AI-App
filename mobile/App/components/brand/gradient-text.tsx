import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Text as SvgText } from 'react-native-svg';
import { useAppTheme } from '../../hooks/use-app-theme';
import { gradientStops, useGradientId } from './gradient-fill';

const FONT_SIZE = 40;
const MAX_FONT_SCALE = 1.3;
// A rough width of one bold character, as a share of the font size, to place the gradient.
const CHARACTER_WIDTH = 0.6;

// One centred line of gradient text. SVG text does not wrap, so keep it short, and screen
// readers do not see it: the parent must supply the accessible label.
export function GradientText({ text }: { text: string }) {
  const { gradients } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const id = useGradientId();

  const fontSize = FONT_SIZE * Math.min(fontScale, MAX_FONT_SCALE);
  const textWidth = Math.min(text.length * fontSize * CHARACTER_WIDTH, width);
  const textStart = (width - textWidth) / 2;

  return (
    <View
      style={{ height: fontSize * 1.35 }}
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
              {gradientStops(gradients.brandText)}
            </LinearGradient>
          </Defs>
          <SvgText
            x={width / 2}
            y={fontSize}
            textAnchor="middle"
            fontSize={fontSize}
            fontWeight="bold"
            fill={`url(#${id})`}>
            {text}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}
