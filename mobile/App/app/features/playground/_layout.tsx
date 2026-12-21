import { Stack } from 'expo-router';
import { useThemedStackOptions } from '../../../components/ui/screen-header';

export default function PlaygroundLayout() {
  return (
    <Stack screenOptions={useThemedStackOptions()}>
      <Stack.Screen name="index" options={{ title: 'Face Playground' }} />
      <Stack.Screen name="mirror" options={{ title: 'Magic Mirror' }} />
      <Stack.Screen name="twins" options={{ title: 'Twin-O-Meter' }} />
      <Stack.Screen name="crowd" options={{ title: 'Crowd Scanner' }} />
      <Stack.Screen name="characters" options={{ title: 'Characters' }} />
    </Stack>
  );
}
