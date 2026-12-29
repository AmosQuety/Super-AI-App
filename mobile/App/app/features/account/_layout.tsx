import { Stack } from 'expo-router';
import { useThemedStackOptions } from '../../../components/ui/screen-header';

export default function AccountLayout() {
  return (
    <Stack screenOptions={useThemedStackOptions()}>
      <Stack.Screen name="change-password" options={{ title: 'Change password' }} />
      <Stack.Screen name="edit-name" options={{ title: 'Edit name' }} />
      <Stack.Screen name="change-email" options={{ title: 'Change email' }} />
      <Stack.Screen name="assistant-settings" options={{ title: 'Assistant settings' }} />
      <Stack.Screen name="face-id" options={{ title: 'Face ID' }} />
      <Stack.Screen name="voice-id" options={{ title: 'Voice ID' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
    </Stack>
  );
}
