import React from 'react';
import { StyleSheet } from 'react-native';
import Toast, { BaseToast, type BaseToastProps } from 'react-native-toast-message';
import { useAppTheme } from '../../hooks/use-app-theme';

type ToastKind = 'success' | 'error' | 'info';

// The coloured edge hints at the kind; the words carry the meaning.
function ThemedToast({ kind, ...props }: BaseToastProps & { kind: ToastKind }) {
  const { palette } = useAppTheme();
  const edgeColor = { success: palette.success, error: palette.danger, info: palette.info }[kind];

  return (
    <BaseToast
      {...props}
      style={[styles.base, { backgroundColor: palette.raised, borderLeftColor: edgeColor }]}
      contentContainerStyle={styles.contentContainer}
      text1Style={[styles.title, { color: palette.ink }]}
      text2Style={[styles.description, { color: palette.inkMuted }]}
      text1NumberOfLines={1}
      text2NumberOfLines={2}
    />
  );
}

export const toastConfig = {
  success: (props: BaseToastProps) => <ThemedToast {...props} kind="success" />,
  error: (props: BaseToastProps) => <ThemedToast {...props} kind="error" />,
  info: (props: BaseToastProps) => <ThemedToast {...props} kind="info" />,
};

const styles = StyleSheet.create({
  base: {
    borderLeftWidth: 5,
    borderRadius: 12,
    elevation: 3,
  },
  contentContainer: {
    paddingHorizontal: 15,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  description: {
    fontSize: 12,
  },
});

export function AppToast() {
  return <Toast config={toastConfig} />;
}

// Hook for easy toast usage
export function useToast() {
  const showToast = (type: ToastKind, text1: string, text2?: string) => {
    Toast.show({
      type,
      text1,
      text2,
      position: 'bottom',
      visibilityTime: 4000,
    });
  };

  return {
    showSuccess: (message: string, description?: string) =>
      showToast('success', message, description),
    showError: (message: string, description?: string) => showToast('error', message, description),
    showInfo: (message: string, description?: string) => showToast('info', message, description),
  };
}
