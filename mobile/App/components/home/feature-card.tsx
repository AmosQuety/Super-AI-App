import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../libs/utils';
import type { Feature } from './features';

export function FeatureCard({ feature }: { feature: Feature }) {
  const { palette } = useAppTheme();
  const { Icon } = feature;
  const hue = palette[feature.hue];

  return (
    <TouchableOpacity
      onPress={() => router.push(feature.route)}
      accessibilityRole="button"
      accessibilityLabel={feature.openLabel}
      className="flex-row items-center rounded-3xl border border-edge bg-surface p-4">
      <View
        className={cn(
          'h-12 w-12 items-center justify-center rounded-2xl border',
          feature.tintClasses
        )}>
        <Icon size={24} color={hue} />
      </View>
      <View className="flex-1 px-4">
        <Text className="text-[10px] font-bold uppercase tracking-widest" style={{ color: hue }}>
          {feature.category}
        </Text>
        <Text className="text-lg font-bold text-ink">{feature.title}</Text>
        <Text className="text-sm text-ink-muted">{feature.summary}</Text>
      </View>
      <ChevronRight size={20} color={hue} />
    </TouchableOpacity>
  );
}
