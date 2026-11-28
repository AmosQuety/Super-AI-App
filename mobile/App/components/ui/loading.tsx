import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../utils/formatters';

interface LoadingProps {
  size?: 'small' | 'large';
  message?: string;
  fullScreen?: boolean;
}

export function Loading({ size = 'large', message, fullScreen = false }: LoadingProps) {
  const { palette } = useAppTheme();

  return (
    <View className={cn('items-center justify-center p-5', fullScreen ? 'flex-1 bg-page' : '')}>
      <ActivityIndicator size={size} color={palette.accent} />
      {message && <Text className="mt-3 text-sm text-ink-muted">{message}</Text>}
    </View>
  );
}
