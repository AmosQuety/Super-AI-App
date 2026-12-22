import { ArrowUp } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, TextInput, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../libs/utils';
import { GradientFill } from '../brand/gradient-fill';

const MAX_MESSAGE_LENGTH = 1000;

interface MessageComposerProps {
  value: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  isSending: boolean;
  // Shown above the box, inside the same panel (the Knowledge button).
  accessory?: ReactNode;
}

// The "Ask anything" box that starts a new conversation.
export function MessageComposer({
  value,
  onChangeText,
  onSend,
  isSending,
  accessory,
}: MessageComposerProps) {
  const { palette, gradients } = useAppTheme();
  const cannotSend = isSending || value.trim().length === 0;

  return (
    <View className="border-t border-edge bg-surface px-4 py-3">
      {accessory}
      <View className="flex-row items-end gap-2">
        <TextInput
          testID="chat-composer"
          accessibilityLabel="Your message"
          placeholder="Ask anything"
          placeholderTextColor={palette.inkSubtle}
          value={value}
          onChangeText={onChangeText}
          multiline
          maxLength={MAX_MESSAGE_LENGTH}
          editable={!isSending}
          className="max-h-28 min-h-[48px] flex-1 rounded-3xl bg-raised px-4 py-3 text-base text-ink"
        />
        <TouchableOpacity
          testID="chat-composer-send"
          accessibilityRole="button"
          accessibilityLabel="Send message"
          accessibilityState={{ disabled: cannotSend, busy: isSending }}
          disabled={cannotSend}
          onPress={onSend}
          className={cn(
            'h-12 w-12 items-center justify-center overflow-hidden rounded-full',
            cannotSend && 'opacity-50'
          )}>
          <GradientFill colors={gradients.action} direction="diagonal" />
          {isSending ? <ActivityIndicator color="white" /> : <ArrowUp size={22} color="white" />}
        </TouchableOpacity>
      </View>
    </View>
  );
}
