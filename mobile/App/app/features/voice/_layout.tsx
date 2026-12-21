import { Stack } from 'expo-router';
import { useThemedStackOptions } from '../../../components/ui/screen-header';

export default function VoiceLayout() {
  return (
    <Stack screenOptions={{ ...useThemedStackOptions(), title: 'Voice' }}>
      <Stack.Screen name="clone" options={{ title: 'Voice Clone' }} />
    </Stack>
  );
}
