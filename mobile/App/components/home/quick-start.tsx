import { router } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../libs/utils';
import { FEATURES, type Feature } from './features';

function ShortcutPill({ feature }: { feature: Feature }) {
  const { palette } = useAppTheme();
  const { Icon, shortcut } = feature;

  return (
    <TouchableOpacity
      onPress={() => router.push(shortcut.route)}
      accessibilityRole="button"
      accessibilityLabel={`Quick start: ${shortcut.label}`}
      className={cn(
        'min-h-[44px] flex-row items-center gap-2 rounded-full border px-4',
        feature.tintClasses
      )}>
      <Icon size={16} color={palette[feature.hue]} />
      <Text className="text-sm font-medium text-ink">{shortcut.label}</Text>
    </TouchableOpacity>
  );
}

export function QuickStart() {
  return (
    <View className="items-center">
      <Text className="mb-3 text-xs font-bold uppercase tracking-widest text-ink-subtle">
        Quick start
      </Text>
      <View className="flex-row flex-wrap justify-center gap-2">
        {FEATURES.map((feature) => (
          <ShortcutPill key={feature.title} feature={feature} />
        ))}
      </View>
    </View>
  );
}
