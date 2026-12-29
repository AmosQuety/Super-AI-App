// Pure helpers for push notifications: which screen a tap opens, what the device is called on
// the server, and what to tell the user when notifications cannot be turned on.
import { taskDestination } from './tasks';

// Android shows task notifications on this channel; the server sends with the same id.
export const ANDROID_TASK_CHANNEL = 'tasks';

// Where the token this phone registered is kept, so it can be removed at sign-out.
export const PUSH_TOKEN_KEY = 'push_token';

// What is kept on the phone: the token and whose account it was registered for. A session that
// ends without a normal sign-out leaves this behind, and the next person to sign in must not be
// signed up for notifications without turning them on.
export interface StoredPush {
  token: string;
  userId: string;
}

export function readStoredPush(raw: string | null | undefined): StoredPush | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { token, userId } = parsed as Record<string, unknown>;
    if (!isExpoPushToken(token) || typeof userId !== 'string' || userId === '') return null;
    return { token, userId };
  } catch {
    return null;
  }
}

export function pushIsOnFor(stored: StoredPush | null, userId: string | null | undefined): boolean {
  return Boolean(stored && userId && stored.userId === userId);
}

const EXPO_TOKEN_PATTERN = /^Expo(nent)?PushToken\[[^\]\s]+\]$/;

export function isExpoPushToken(token: unknown): token is string {
  return typeof token === 'string' && token.length <= 255 && EXPO_TOKEN_PATTERN.test(token);
}

// The task fields the server puts in a notification's data.
export interface TaskNotificationData {
  taskId?: unknown;
  feature?: unknown;
  status?: unknown;
  chatId?: unknown;
}

const TASKS_SCREEN = '/features/tasks';

// A tap opens the same screen as tapping the task in the task list; anything it cannot place
// opens the task list, so a tap never lands nowhere.
export function notificationRoute(data: TaskNotificationData | null | undefined): string {
  if (!data || typeof data.taskId !== 'string' || data.taskId === '') return TASKS_SCREEN;
  if (typeof data.feature !== 'string') return TASKS_SCREEN;
  const metadata =
    typeof data.chatId === 'string' && data.chatId !== ''
      ? JSON.stringify({ chatId: data.chatId })
      : null;
  return taskDestination({ id: data.taskId, feature: data.feature, metadata }) ?? TASKS_SCREEN;
}

// The name shown for this phone if the user ever sees their devices listed, e.g. "Pixel 8".
export function deviceLabel(platform: string, model?: string | null): string {
  const name = typeof model === 'string' ? model.trim() : '';
  if (name) return name.slice(0, 120);
  if (platform === 'ios') return 'iPhone';
  if (platform === 'android') return 'Android phone';
  return 'Phone';
}

export type PushSetupProblem =
  | 'web'
  | 'permission-denied'
  | 'no-project-id'
  | 'no-device-token'
  | 'server-rejected'
  | 'offline';

// What the Notifications screen says when turning them on did not work.
export function pushProblemMessage(problem: PushSetupProblem): string {
  switch (problem) {
    case 'web':
      return 'In a browser, turn on notifications in the web app’s settings. This screen is for the phone app.';
    case 'permission-denied':
      return 'Notifications are blocked for Xemora. Allow them in your phone’s settings, then try again.';
    case 'no-project-id':
      return 'This build of the app is not set up for notifications yet.';
    case 'no-device-token':
      return 'Your phone did not give the app a notification address. Check your connection and try again.';
    case 'server-rejected':
      return 'The server did not accept this phone for notifications. Try again later.';
    case 'offline':
      return 'Could not reach the server. Check your connection and try again.';
  }
}

// Reads the Expo project id from the app config; without it the phone cannot get a token.
export function readProjectId(
  expoConfig: { extra?: { eas?: { projectId?: unknown } } } | null | undefined,
  easConfig?: { projectId?: unknown } | null
): string | null {
  const fromExtra = expoConfig?.extra?.eas?.projectId;
  if (typeof fromExtra === 'string' && fromExtra.trim()) return fromExtra.trim();
  const fromEas = easConfig?.projectId;
  if (typeof fromEas === 'string' && fromEas.trim()) return fromEas.trim();
  return null;
}
