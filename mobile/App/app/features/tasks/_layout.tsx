import { Stack } from 'expo-router';
import { useThemedStackOptions } from '../../../components/ui/screen-header';

export default function TasksLayout() {
  return (
    <Stack screenOptions={useThemedStackOptions()}>
      <Stack.Screen name="index" options={{ title: 'AI tasks', headerShown: true }} />
    </Stack>
  );
}
