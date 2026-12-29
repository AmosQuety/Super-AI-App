// Push notifications on this phone. The app gets an Expo push token, the server keeps it, and
// when an AI task finishes the server sends a notification through Expo's push service. A tap
// opens the task's screen (see hooks/use-push-notifications.ts).
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { apolloClient } from '../libs/apollo-client';
import {
  ANDROID_TASK_CHANNEL,
  PUSH_TOKEN_KEY,
  deviceLabel,
  isExpoPushToken,
  pushIsOnFor,
  readProjectId,
  readStoredPush,
  type PushSetupProblem,
} from '../libs/push';
import { REGISTER_MOBILE_PUSH_TOKEN, UNREGISTER_MOBILE_PUSH_TOKEN } from './graphql/operations';
import { storageService } from './storage';

export type PushResult = { ok: true } | { ok: false; problem: PushSetupProblem };

const isNativePhone = Platform.OS === 'android' || Platform.OS === 'ios';

// A notification that arrives while the app is open is still shown, so a finished task is
// noticed on any screen.
if (isNativePhone) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_TASK_CHANNEL, {
    name: 'AI tasks',
    description: 'When a chat reply, image or voice task is ready or did not finish',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

function phoneModel(): string | null {
  const constants = Platform.constants as { Model?: unknown };
  return typeof constants?.Model === 'string' ? constants.Model : null;
}

async function getDeviceToken(): Promise<{ token: string } | { problem: PushSetupProblem }> {
  const projectId = readProjectId(
    Constants.expoConfig as Parameters<typeof readProjectId>[0],
    Constants.easConfig as Parameters<typeof readProjectId>[1]
  );
  if (!projectId) return { problem: 'no-project-id' };
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return isExpoPushToken(data) ? { token: data } : { problem: 'no-device-token' };
  } catch (error) {
    console.warn('Could not get a push token:', error instanceof Error ? error.message : error);
    return { problem: 'no-device-token' };
  }
}

async function sendTokenToServer(token: string): Promise<PushResult> {
  if (!apolloClient) return { ok: false, problem: 'offline' };
  try {
    const result = await apolloClient.mutate({
      mutation: REGISTER_MOBILE_PUSH_TOKEN,
      variables: {
        input: {
          token,
          platform: Platform.OS,
          deviceLabel: deviceLabel(Platform.OS, phoneModel()),
        },
      },
    });
    if (result.error) {
      const message = result.error.message ?? '';
      return {
        ok: false,
        problem: /network|fetch|timeout/i.test(message) ? 'offline' : 'server-rejected',
      };
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    return {
      ok: false,
      problem: /network|fetch|timeout/i.test(message) ? 'offline' : 'server-rejected',
    };
  }
}

async function storedPush() {
  return readStoredPush(await storageService.getItem(PUSH_TOKEN_KEY));
}

export async function isPushTurnedOn(userId: string | null | undefined): Promise<boolean> {
  if (!isNativePhone) return false;
  const [stored, permission] = await Promise.all([
    storedPush(),
    Notifications.getPermissionsAsync(),
  ]);
  return pushIsOnFor(stored, userId) && permission.granted;
}

// Asks for permission if needed, gets this phone's token and gives it to the server.
export async function turnOnPush(userId: string): Promise<PushResult> {
  if (!isNativePhone) return { ok: false, problem: 'web' };

  await ensureAndroidChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return { ok: false, problem: 'permission-denied' };

  const device = await getDeviceToken();
  if ('problem' in device) return { ok: false, problem: device.problem };

  const saved = await sendTokenToServer(device.token);
  if (!saved.ok) return saved;
  await storageService.setItem(PUSH_TOKEN_KEY, JSON.stringify({ token: device.token, userId }));
  return { ok: true };
}

// Tells the server to stop sending to this phone. The local token is forgotten even when the
// server cannot be reached, so the phone never claims to be on when it may not be.
export async function turnOffPush(): Promise<PushResult> {
  const token = (await storedPush())?.token;
  await storageService.removeItem(PUSH_TOKEN_KEY);
  if (!token || !apolloClient) return { ok: true };
  try {
    const result = await apolloClient.mutate({
      mutation: UNREGISTER_MOBILE_PUSH_TOKEN,
      variables: { token },
    });
    return result.error ? { ok: false, problem: 'offline' } : { ok: true };
  } catch {
    return { ok: false, problem: 'offline' };
  }
}

// At sign-out, before the sign-in token is cleared: the next person on this phone must not get
// the previous person's notifications. Waits a few seconds at most, so sign-out is never stuck.
export async function forgetPushBeforeSignOut(): Promise<void> {
  if (!isNativePhone) return;
  await Promise.race([
    turnOffPush().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
}

// On app start, while signed in: a phone's token can change (a reinstall, a restore), so the
// server is given the current one. Does nothing unless this account turned them on here.
export async function refreshPushRegistration(userId: string): Promise<void> {
  if (!isNativePhone) return;
  const saved = await storedPush();
  if (!saved) return;
  // Left behind by an account whose session ended without a sign-out; this person did not ask.
  if (!pushIsOnFor(saved, userId)) {
    await storageService.removeItem(PUSH_TOKEN_KEY);
    return;
  }
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await ensureAndroidChannel();
  const device = await getDeviceToken();
  if ('problem' in device) return;
  const result = await sendTokenToServer(device.token);
  if (result.ok && device.token !== saved.token) {
    await storageService.setItem(PUSH_TOKEN_KEY, JSON.stringify({ token: device.token, userId }));
  }
}
