import React from 'react';
import { Text, TextInput, TextInputProps, View } from 'react-native';
import { useAppTheme } from '../../hooks/use-app-theme';
import { cn } from '../../utils/formatters';

interface InputProps extends Omit<TextInputProps, 'className' | 'style'> {
  error?: string;
  // Applied to the wrapper around the text field and its error message.
  className?: string;
}

// Every TextInput prop (keyboardType, autoCapitalize, autoCorrect, onBlur, ...) reaches the
// field; the screens rely on them, for example the email keyboard on sign-in.
export function Input({ error, className = '', ...textInputProps }: InputProps) {
  const { palette } = useAppTheme();

  return (
    <View className={className}>
      <TextInput
        className={cn(
          'rounded-xl border border-edge bg-field px-4 py-3 text-ink',
          error && 'border-danger'
        )}
        placeholderTextColor={palette.inkSubtle}
        {...textInputProps}
      />
      {error && <Text className="mt-1 text-sm text-danger">{error}</Text>}
    </View>
  );
}
