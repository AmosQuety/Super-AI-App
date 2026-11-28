import { Settings } from 'lucide-react-native';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../libs/utils';

export interface VoiceSetting {
  label: string;
  value: string;
  icon: string;
  // Written out in full: Tailwind only builds the classes it can read as whole words.
  tintClasses: string;
}

interface CurrentSettingsProps {
  settings: VoiceSetting[];
  onOpenSettings: () => void;
}

// The voice, tone and language in use, with the button that changes them.
export function CurrentSettings({ settings, onOpenSettings }: CurrentSettingsProps) {
  const { palette } = useAppTheme();

  return (
    <View className="mx-4 mt-5 rounded-3xl border border-edge bg-surface p-4">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-lg font-bold text-ink">Current settings</Text>
        <TouchableOpacity
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Voice settings"
          className="h-12 w-12 items-center justify-center rounded-2xl border border-edge bg-raised">
          <Settings size={20} color={palette.inkMuted} />
        </TouchableOpacity>
      </View>
      <View className="flex-row justify-between">
        {settings.map((setting) => (
          <View key={setting.label} className="flex-1 items-center">
            <View
              className={cn(
                'mb-2 h-12 w-12 items-center justify-center rounded-2xl border',
                setting.tintClasses
              )}>
              <Text className="text-lg">{setting.icon}</Text>
            </View>
            <Text className="text-center text-xs font-medium text-ink">{setting.value}</Text>
            <Text className="text-center text-xs text-ink-subtle">{setting.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
