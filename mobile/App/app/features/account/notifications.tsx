// app/features/account/notifications.tsx
// Notifications on this phone: turn them on or off, as in the web app's notification settings.
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Platform, ScrollView, Text, View } from 'react-native';
import { Button } from '../../../components/ui/button';
import { useToast } from '../../../components/ui/toast';
import { useAppTheme } from '../../../hooks/use-app-theme';
import { useAuth } from '../../../hooks/use-auth';
import { pushProblemMessage, type PushSetupProblem } from '../../../libs/push';
import { isPushTurnedOn, turnOffPush, turnOnPush } from '../../../services/push-notifications';

const isNativePhone = Platform.OS === 'android' || Platform.OS === 'ios';

export default function NotificationsScreen() {
  const { palette } = useAppTheme();
  const { showSuccess, showError } = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [isOn, setIsOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<PushSetupProblem | null>(isNativePhone ? null : 'web');

  // Checked each time the screen opens: permission can be changed in the phone's settings.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      isPushTurnedOn(userId)
        .then((on) => active && setIsOn(on))
        .catch(() => active && setIsOn(false));
      return () => {
        active = false;
      };
    }, [userId])
  );

  const turnOn = async () => {
    if (busy || !userId) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await turnOnPush(userId);
      if (result.ok) {
        setIsOn(true);
        showSuccess('Notifications are on', 'You will hear from Xemora when a task is ready.');
      } else {
        setProblem(result.problem);
      }
    } catch {
      setProblem('offline');
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await turnOffPush();
      setIsOn(false);
      if (result.ok) {
        showSuccess('Notifications are off');
      } else {
        showError(
          'Turned off on this phone',
          'The server could not be reached, so it may send one more before it hears.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-page" contentContainerClassName="p-6">
      <View className="rounded-2xl border border-edge bg-surface p-5">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center">
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-action/15">
              <Ionicons name="notifications" size={22} color={palette.accent} />
            </View>
            <View className="flex-1">
              <Text accessibilityRole="header" className="text-lg font-bold text-ink">
                Task notifications
              </Text>
              <Text className="text-sm text-ink-muted">When an AI task is ready or fails</Text>
            </View>
          </View>
          {isOn === null || !isNativePhone ? null : (
            <View
              testID="notifications-status"
              className={`rounded-full px-3 py-1 ${isOn ? 'bg-success/10' : 'bg-raised'}`}>
              <Text className={`text-xs font-semibold ${isOn ? 'text-success' : 'text-ink-muted'}`}>
                {isOn ? 'On' : 'Off'}
              </Text>
            </View>
          )}
        </View>

        <View className="mt-5 flex-row rounded-xl border border-edge bg-field p-4">
          <Ionicons name="information-circle" size={18} color={palette.accent} />
          <Text className="ml-3 flex-1 text-sm text-ink-muted">
            A chat reply, an image or a voice clone can take a while. With notifications on, you can
            leave the app and Xemora tells you when the result is ready. Tapping the notification
            opens it.
          </Text>
        </View>

        {problem ? (
          <Text
            testID="notifications-problem"
            accessibilityRole="alert"
            className="mt-4 text-sm text-danger">
            {pushProblemMessage(problem)}
          </Text>
        ) : null}

        {problem === 'permission-denied' ? (
          <Button
            testID="notifications-open-settings"
            title="Open phone settings"
            variant="outline"
            className="mt-3"
            onPress={() => Linking.openSettings().catch(() => undefined)}
          />
        ) : null}

        {!isNativePhone ? null : isOn ? (
          <Button
            testID="notifications-turn-off"
            title="Turn off notifications"
            variant="outline"
            className="mt-4"
            loading={busy}
            disabled={busy}
            onPress={turnOff}
          />
        ) : (
          <Button
            testID="notifications-turn-on"
            title="Turn on notifications"
            className="mt-4"
            loading={busy}
            disabled={busy || isOn === null}
            onPress={turnOn}
          />
        )}
      </View>
    </ScrollView>
  );
}
