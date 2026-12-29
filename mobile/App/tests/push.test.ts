import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  deviceLabel,
  isExpoPushToken,
  notificationRoute,
  pushIsOnFor,
  pushProblemMessage,
  readProjectId,
  readStoredPush,
} from '../libs/push';

test('only Expo push tokens are accepted', () => {
  assert.equal(isExpoPushToken('ExponentPushToken[abc123]'), true);
  assert.equal(isExpoPushToken('ExpoPushToken[abc123]'), true);
  assert.equal(isExpoPushToken('ExponentPushToken[]'), false);
  assert.equal(isExpoPushToken('raw-fcm-token'), false);
  assert.equal(isExpoPushToken(null), false);
});

test('a tap opens the same screen as the task list does', () => {
  assert.equal(
    notificationRoute({ taskId: 't1', feature: 'image_generation', status: 'completed' }),
    '/features/image?taskId=t1'
  );
  assert.equal(
    notificationRoute({ taskId: 't2', feature: 'voice_clone', status: 'failed' }),
    '/features/voice/clone?taskId=t2'
  );
  assert.equal(
    notificationRoute({ taskId: 't3', feature: 'chat_response', chatId: 'chat 9' }),
    '/features/chats/chat%209'
  );
});

test('anything a tap cannot place opens the task list', () => {
  assert.equal(notificationRoute(null), '/features/tasks');
  assert.equal(notificationRoute({}), '/features/tasks');
  assert.equal(notificationRoute({ taskId: 't3', feature: 'chat_response' }), '/features/tasks');
  assert.equal(
    notificationRoute({ taskId: 't4', feature: 'document_ingestion' }),
    '/features/tasks'
  );
  assert.equal(notificationRoute({ taskId: 5, feature: 'image_generation' }), '/features/tasks');
});

test('devices get a readable name', () => {
  assert.equal(deviceLabel('android', ' Pixel 8 '), 'Pixel 8');
  assert.equal(deviceLabel('android', null), 'Android phone');
  assert.equal(deviceLabel('ios'), 'iPhone');
  assert.equal(deviceLabel('android', 'x'.repeat(200)).length, 120);
});

test('the project id comes from extra.eas first, then the EAS config', () => {
  assert.equal(readProjectId({ extra: { eas: { projectId: ' abc ' } } }), 'abc');
  assert.equal(readProjectId({ extra: {} }, { projectId: 'def' }), 'def');
  assert.equal(readProjectId(null, null), null);
  assert.equal(readProjectId({ extra: { eas: { projectId: '' } } }), null);
});

test('every problem has a plain message', () => {
  for (const problem of [
    'web',
    'permission-denied',
    'no-project-id',
    'no-device-token',
    'server-rejected',
    'offline',
  ] as const) {
    assert.ok(pushProblemMessage(problem).length > 10, problem);
  }
});

test('the stored token belongs to one account', () => {
  const raw = JSON.stringify({ token: 'ExpoPushToken[abc]', userId: 'u1' });
  const stored = readStoredPush(raw);
  assert.deepEqual(stored, { token: 'ExpoPushToken[abc]', userId: 'u1' });
  assert.equal(pushIsOnFor(stored, 'u1'), true);
  assert.equal(pushIsOnFor(stored, 'u2'), false, 'the next person on this phone is not signed up');
  assert.equal(pushIsOnFor(stored, null), false);
  assert.equal(readStoredPush('ExpoPushToken[abc]'), null, 'a bare token is not trusted');
  assert.equal(readStoredPush('{"token":"bad","userId":"u1"}'), null);
  assert.equal(readStoredPush(null), null);
});
