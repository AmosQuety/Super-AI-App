import { Bot, MessageSquare, Sparkles, Zap } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import type { Palette } from '../../libs/theme';
import { GradientFill } from '../brand/gradient-fill';

interface Suggestion {
  text: string;
  Icon: ComponentType<{ size?: number; color?: string }>;
  hue: keyof Palette;
}

// The same four prompts the web app offers.
const SUGGESTIONS: Suggestion[] = [
  { text: 'Generate a react landing page', Icon: Sparkles, hue: 'amber' },
  { text: 'Explain quantum computing', Icon: Zap, hue: 'info' },
  { text: 'Write a professional email', Icon: MessageSquare, hue: 'success' },
  { text: 'Refactor this code snippet', Icon: Bot, hue: 'accent' },
];

interface ChatWelcomeProps {
  // Sends the suggested prompt at once, as the web app does.
  onSuggestionPress: (text: string) => void;
  disabled: boolean;
}

// What an empty conversation shows.
export function ChatWelcome({ onSuggestionPress, disabled }: ChatWelcomeProps) {
  const { palette, gradients } = useAppTheme();

  return (
    <View className="flex-1 items-center justify-center px-5 py-6">
      <View className="overflow-hidden rounded-full p-1">
        <GradientFill colors={gradients.action} direction="diagonal" />
        <View className="h-24 w-24 items-center justify-center rounded-full bg-surface">
          <Bot size={48} color={palette.accent} />
        </View>
      </View>
      <Text accessibilityRole="header" className="mt-6 text-center text-2xl font-bold text-ink">
        How can I help you today?
      </Text>
      <Text className="mt-2 text-center text-base text-ink-subtle">
        I can help you analyze data, generate code, write copy, or just chat.
      </Text>
      <View className="mt-6 gap-3 self-stretch">
        {SUGGESTIONS.map(({ text, Icon, hue }) => (
          <TouchableOpacity
            key={text}
            onPress={() => onSuggestionPress(text)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={text}
            accessibilityState={{ disabled }}
            className="min-h-[56px] flex-row items-center rounded-2xl border border-edge bg-surface px-4">
            <View className="rounded-lg bg-raised p-2">
              <Icon size={20} color={palette[hue]} />
            </View>
            <Text className="ml-3 flex-1 text-sm font-medium text-ink-muted">{text}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
