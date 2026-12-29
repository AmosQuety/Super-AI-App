// app/_layout.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { AuthProvider, useAuth } from 'hooks/use-auth';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppToast } from '../components/ui/toast';
import { ApolloProvider } from '@apollo/client/react';
import { apolloClient } from '../libs/apollo-client';
import '../global.css';
import { ErrorBoundary } from 'components/ui/error-boundary';
import { ThemeProvider, useAppTheme } from '../hooks/use-app-theme';
import { usePushNotifications } from '../hooks/use-push-notifications';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

// Inside ThemeProvider, so that the status bar and the navigator can follow the theme.
function ThemedNavigator() {
  const { theme, palette } = useAppTheme();
  const { user } = useAuth();
  usePushNotifications(user?.id ?? null);

  return (
    <>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.page } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="auth/sign-up" options={{ headerShown: false }} />
        <Stack.Screen name="features" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ title: 'Oops!' }} />
      </Stack>
      <AppToast />
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    console.log('App initialized with Apollo Client');
  }, []);

  if (!apolloClient) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-center text-base text-gray-700">
          The app is not available because GraphQL is disabled in this build.
        </Text>
      </View>
    );
  }

  return (
    <ApolloProvider client={apolloClient}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <ErrorBoundary
                onError={(error) => {
                  console.log('Root error:', error);
                }}
                resetOnNavigate={true}
                showDetails={__DEV__}>
                <ThemedNavigator />
              </ErrorBoundary>
            </AuthProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ApolloProvider>
  );
}
