// Opens the task's screen when a notification is tapped, including one tapped while the app was
// closed, and keeps this phone's push token current while signed in.
import { useMutation } from '@apollo/client/react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { notificationRoute, type TaskNotificationData } from '../libs/push';
import { TRACK_PUSH_ENGAGEMENT } from '../services/graphql/operations';
import { refreshPushRegistration } from '../services/push-notifications';

const isNativePhone = Platform.OS === 'android' || Platform.OS === 'ios';

function useNativePushNotifications(userId: string | null) {
  const isSignedIn = Boolean(userId);
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  const [trackEngagement] = useMutation(TRACK_PUSH_ENGAGEMENT);

  useEffect(() => {
    if (userId) refreshPushRegistration(userId).catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    // Wait for sign-in: a tap before it would open a screen that needs an account.
    if (!isSignedIn || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;

    const data = lastResponse.notification.request.content.data as TaskNotificationData | null;
    router.push(notificationRoute(data) as never);
    Notifications.clearLastNotificationResponseAsync().catch(() => undefined);

    if (data && typeof data.taskId === 'string') {
      trackEngagement({ variables: { taskId: data.taskId, eventType: 'CLICKED' } }).catch(
        () => undefined
      );
    }
  }, [isSignedIn, lastResponse, trackEngagement]);
}

// In a browser there are no phone notifications (the web app has its own), so the hook does nothing.
export const usePushNotifications: (userId: string | null) => void = isNativePhone
  ? useNativePushNotifications
  : () => undefined;
