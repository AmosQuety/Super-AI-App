import { Stack } from 'expo-router';
import { useThemedStackOptions } from '../../../components/ui/screen-header';

export default function SecurityLayout() {
  return (
    <Stack screenOptions={useThemedStackOptions()}>
      <Stack.Screen name="index" options={{ title: 'Security activity', headerShown: true }} />
    </Stack>
  );
}
