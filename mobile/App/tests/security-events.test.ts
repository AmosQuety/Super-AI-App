import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  describeClient,
  detailSummary,
  eventLabel,
  eventSummary,
  eventTone,
  formatEventTime,
  needsAttention,
  securityStats,
  type SecurityEvent,
} from '../libs/security-events';

function event(overrides: Partial<SecurityEvent> = {}): SecurityEvent {
  return {
    id: 'e1',
    event: 'PASSWORD_CHANGED',
    ipAddress: '41.210.145.140',
    userAgent: 'okhttp/4.12.0',
    details: '{"otherSessionsEnded":true}',
    createdAt: '2026-12-21T11:05:00.000Z',
    ...overrides,
  };
}

test('every event the backend writes has a plain label', () => {
  const known = [
    'VOICE_LOGIN_SUCCESS',
    'VOICE_LOGIN_FAILED',
    'ACCOUNT_LOCKED',
    'PASSWORD_CHANGED',
    'PASSWORD_CHECK_FAILED',
    'PASSWORD_CHECK_LOCKED',
    'LOGIN_REFUSED_DISABLED',
    'FACE_LOGIN_LOCKED',
    'OTHER_SESSIONS_ENDED',
    'PROFILE_UPDATED',
    'EMAIL_CHANGED',
    'PREFERENCES_UPDATED',
  ];
  for (const name of known) {
    const label = eventLabel(name);
    assert.ok(!label.includes('_'), `${name} has no plain label`);
    assert.notEqual(label.toUpperCase(), label, `${name} is shown as a raw name`);
  }
  assert.equal(eventLabel('PASSWORD_CHANGED'), 'Password changed');
});

test('an unknown event reads as words, never as a raw code', () => {
  assert.equal(eventLabel('PASSKEY_ADDED'), 'Passkey added');
  assert.equal(eventLabel('___'), 'Security event');
  assert.equal(eventTone('PASSKEY_ADDED'), 'neutral');
});

test('failures and locks need attention, routine changes do not', () => {
  assert.equal(needsAttention('VOICE_LOGIN_FAILED'), true);
  assert.equal(needsAttention('PASSWORD_CHECK_FAILED'), true);
  assert.equal(needsAttention('ACCOUNT_LOCKED'), true);
  assert.equal(needsAttention('FACE_LOGIN_LOCKED'), true);
  assert.equal(needsAttention('EMAIL_CHANGED'), true);
  assert.equal(needsAttention('PASSWORD_CHANGED'), false);
  assert.equal(needsAttention('VOICE_LOGIN_SUCCESS'), false);
  assert.equal(needsAttention('SOMETHING_NEW'), false);
});

test('stats count all events, sign-ins and the ones that need attention', () => {
  const stats = securityStats([
    { event: 'VOICE_LOGIN_SUCCESS' },
    { event: 'VOICE_LOGIN_SUCCESS' },
    { event: 'VOICE_LOGIN_FAILED' },
    { event: 'PASSWORD_CHECK_LOCKED' },
    { event: 'PROFILE_UPDATED' },
  ]);
  assert.deepEqual(stats, { total: 5, signIns: 2, needsAttention: 2 });
  assert.deepEqual(securityStats([]), { total: 0, signIns: 0, needsAttention: 0 });
});

test('clients get short plain names', () => {
  assert.equal(describeClient('okhttp/4.12.0'), 'Android app');
  assert.equal(describeClient('Xemora/1 CFNetwork/1490 Darwin/23.0.0'), 'iPhone app');
  assert.equal(
    describeClient('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131'),
    'Android browser'
  );
  assert.equal(
    describeClient('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'),
    'iPhone browser'
  );
  assert.equal(
    describeClient('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131'),
    'Windows browser'
  );
  assert.equal(
    describeClient('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605'),
    'Mac browser'
  );
  assert.equal(describeClient('Mozilla/5.0 (X11; Linux x86_64) Firefox/133'), 'Linux browser');
  assert.equal(describeClient('curl/8.5'), 'Unknown device');
  assert.equal(describeClient(null), 'Unknown device');
  assert.equal(describeClient(''), 'Unknown device');
});

test('details become a plain sentence from known keys only', () => {
  assert.equal(detailSummary('{"action":"login"}'), 'Happened during sign-in.');
  assert.equal(
    detailSummary('{"action":"change_password","knownAccount":false}'),
    'Happened while changing the password. The email had no account.'
  );
  assert.equal(detailSummary('{"changed":["name","email"]}'), 'Changed: name, email.');
  assert.equal(
    detailSummary('{"changed":["defaultModel","temperature"]}'),
    'Changed: default model, temperature.'
  );
  assert.equal(detailSummary('{"otherSessionsEnded":true}'), 'Other devices were signed out.');
  assert.equal(
    detailSummary('{"reason":"Max voice attempts exceeded","attempts":5}'),
    'After 5 attempts.'
  );
});

test('internal wording in details is never shown', () => {
  assert.equal(detailSummary('{"error":"Engine timeout at node 3","similarity":0.41}'), null);
  assert.equal(detailSummary('{"similarity":0.93}'), null);
  assert.equal(detailSummary('{"action":"drop_tables"}'), null);
  assert.equal(detailSummary('{}'), null);
  assert.equal(detailSummary('not json'), null);
  assert.equal(detailSummary('[1,2]'), null);
  assert.equal(detailSummary(null), null);
});

test('times are shown as day and 24-hour time in the given zone', () => {
  assert.equal(formatEventTime('2026-12-21T11:05:00.000Z', 'en-GB', 'UTC'), '21 Dec 2026, 11:05');
  assert.equal(
    formatEventTime('2026-12-21T11:05:00.000Z', 'en-GB', 'Africa/Kampala'),
    '21 Dec 2026, 14:05'
  );
  assert.equal(formatEventTime('not a date'), '');
});

test('a row reads as one sentence for screen readers', () => {
  assert.equal(
    eventSummary(event(), 'en-GB', 'UTC'),
    'Password changed, 21 Dec 2026, 11:05, Android app, Other devices were signed out.'
  );
  assert.equal(
    eventSummary(
      event({ event: 'VOICE_LOGIN_SUCCESS', details: '{"similarity":0.9}' }),
      'en-GB',
      'UTC'
    ),
    'Signed in with voice, 21 Dec 2026, 11:05, Android app'
  );
});
