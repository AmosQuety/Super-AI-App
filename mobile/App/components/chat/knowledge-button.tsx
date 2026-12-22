// The small Knowledge button above the message box: opens the knowledge documents sheet and
// says how many documents the answers use.
import { Ionicons } from '@expo/vector-icons';
import { Text, TouchableOpacity } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';

export function KnowledgeButton({
  activeCount,
  onPress,
}: {
  activeCount: number;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <TouchableOpacity
      testID="chat-knowledge"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        activeCount > 0
          ? `Knowledge documents, ${activeCount} in use`
          : 'Knowledge documents, none in use'
      }
      className="mb-2 min-h-[32px] flex-row items-center self-start rounded-full bg-raised px-3">
      <Ionicons name="library-outline" size={14} color={palette.inkMuted} />
      <Text className="ml-1.5 text-xs font-semibold text-ink-muted">
        {activeCount > 0 ? `Knowledge: ${activeCount} on` : 'Knowledge'}
      </Text>
    </TouchableOpacity>
  );
}
