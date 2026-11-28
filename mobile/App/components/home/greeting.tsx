import { Text, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { GradientText } from '../brand/gradient-text';

// Longer names would run past the screen edge, because gradient text does not wrap.
const MAX_NAME_LENGTH = 14;
const NAME_FONT_SIZE = 40;

function shortened(name: string): string {
  return name.length > MAX_NAME_LENGTH ? `${name.slice(0, MAX_NAME_LENGTH - 1)}…` : name;
}

export function Greeting({ firstName }: { firstName?: string }) {
  const { gradients } = useAppTheme();

  return (
    <View className="items-center">
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={firstName ? `Hello, ${firstName}` : 'Hello'}
        className="self-stretch">
        <Text className="text-center text-3xl font-bold text-ink">
          {firstName ? 'Hello,' : 'Hello'}
        </Text>
        {firstName ? (
          <GradientText
            text={shortened(firstName)}
            colors={gradients.brandText}
            fontSize={NAME_FONT_SIZE}
          />
        ) : null}
      </View>
      <Text className="mt-1 text-center text-base text-ink-muted">What are we building today?</Text>
    </View>
  );
}
