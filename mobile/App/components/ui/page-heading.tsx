import { Text, View } from 'react-native';
import { GradientText } from '../brand/gradient-text';

const TITLE_FONT_SIZE = 28;

interface PageHeadingProps {
  title: string;
  subtitle: string;
  colors: string[];
}

// The centred gradient title and subtitle that head the web app's feature pages.
export function PageHeading({ title, subtitle, colors }: PageHeadingProps) {
  return (
    <View className="items-center">
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={title}
        className="self-stretch">
        <GradientText text={title} colors={colors} fontSize={TITLE_FONT_SIZE} />
      </View>
      <Text className="text-center text-base text-ink-muted">{subtitle}</Text>
    </View>
  );
}
