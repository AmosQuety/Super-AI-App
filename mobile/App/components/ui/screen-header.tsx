import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../hooks/use-app-theme';

// The part of the navigation header props this component reads.
export interface ScreenHeaderProps {
  options: { title?: string };
  back?: unknown;
}

const HEADER_CONTENT_HEIGHT = 56;
const MIN_TOUCH_TARGET = 48;

// Draws its own status-bar inset: on edge-to-edge Android the native stack header does not,
// so its title and back button would sit under the clock and status icons.
export function ScreenHeader({ title, showBack }: { title: string; showBack: boolean }) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          backgroundColor: palette.surface,
          borderBottomColor: palette.edge,
        },
      ]}>
      <View style={styles.row}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() => router.back()}
            style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={palette.ink} />
          </Pressable>
        ) : null}
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[styles.title, { color: palette.ink }, !showBack && styles.titleWithoutBack]}>
          {title}
        </Text>
      </View>
    </View>
  );
}

// Adapts the props React Navigation passes to a `header` option.
export function renderScreenHeader() {
  return function HeaderForStack({ options, back }: ScreenHeaderProps) {
    return <ScreenHeader title={options.title ?? ''} showBack={Boolean(back)} />;
  };
}

// What every feature stack shares: the themed header, and a themed backdrop so that screen
// transitions do not flash white in dark mode.
export function useThemedStackOptions() {
  const { palette } = useAppTheme();

  return {
    // Draws its own status-bar inset; the native stack header does not on edge-to-edge Android.
    header: renderScreenHeader(),
    contentStyle: { backgroundColor: palette.page },
    animation: 'slide_from_right' as const,
  };
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    height: HEADER_CONTENT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  backButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  titleWithoutBack: {
    paddingLeft: 8,
  },
});
