import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useThemedStackOptions } from '../../../components/ui/screen-header';

export default function ChatsLayout() {
  return (
    <Stack screenOptions={useThemedStackOptions()}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Chats',
          headerShown: false, // We use custom header in the screen
        }}
      />
      <Stack.Screen name="[id]" options={{ title: 'Conversation', headerShown: true }} />
      <Stack.Screen
        name="new"
        options={{
          title: 'New Chat',
          headerShown: true,
          presentation: Platform.OS === 'ios' ? 'modal' : 'card',
        }}
      />
    </Stack>
  );
}
