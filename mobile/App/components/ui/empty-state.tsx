import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  message: string;
}

export function EmptyState({ icon, title, message }: EmptyStateProps) {
  return (
    <View className="items-center px-6 py-8">
      <View className="mb-5 h-24 w-24 items-center justify-center rounded-full border-4 border-edge bg-raised">
        {icon}
      </View>
      <Text className="mb-2 text-center text-2xl font-bold text-ink">{title}</Text>
      <Text className="text-center text-base text-ink-muted">{message}</Text>
    </View>
  );
}
