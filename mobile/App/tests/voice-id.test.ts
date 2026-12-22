import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  MAX_CLONE_TEXT_LENGTH,
  canCloneText,
  cloneJobState,
  formatSeconds,
  looksLikeEmail,
  restoreCloneTask,
  spacedChallenge,
  spokenChallenge,
} from '../libs/voice-id';

test('recording time reads as minutes and seconds', () => {
  assert.equal(formatSeconds(0), '0:00');
  assert.equal(formatSeconds(7.9), '0:07');
  assert.equal(formatSeconds(65), '1:05');
  assert.equal(formatSeconds(-3), '0:00');
  assert.equal(formatSeconds(Number.NaN), '0:00');
});

test('the challenge code is shown digit by digit and read out one digit at a time', () => {
  assert.equal(spacedChallenge('4821'), '4 8 2 1');
  assert.equal(spacedChallenge(' 48 21 '), '4 8 2 1');
  assert.equal(spokenChallenge('4821'), '4, 8, 2, 1');
});

test('an email needs a name, an @ and a domain with a dot', () => {
  assert.equal(looksLikeEmail('amos@example.com'), true);
  assert.equal(looksLikeEmail('  amos@example.com '), true);
  assert.equal(looksLikeEmail('amos@example'), false);
  assert.equal(looksLikeEmail('amos example.com'), false);
  assert.equal(looksLikeEmail(''), false);
});

test('a finished clone job with audio is done', () => {
  assert.deepEqual(cloneJobState({ status: 'COMPLETED', audioUrl: 'https://x/a.wav' }), {
    kind: 'done',
    audioUrl: 'https://x/a.wav',
  });
});

test('a finished clone job without audio is a failure, never done', () => {
  assert.equal(cloneJobState({ status: 'COMPLETED', audioUrl: null }).kind, 'failed');
});

test('a failed job gets plain wording, not the engine error', () => {
  const state = cloneJobState({ status: 'FAILED', error: 'CUDA out of memory at layer 12' });
  assert.equal(state.kind, 'failed');
  assert.ok(state.kind === 'failed' && !state.message.includes('CUDA'));
});

test('any other status means the job is still working', () => {
  assert.equal(cloneJobState({ status: 'PROCESSING' }).kind, 'working');
  assert.equal(cloneJobState({ status: 'queued' }).kind, 'working');
});

test('clone text must have words and stay under the limit', () => {
  assert.equal(canCloneText('Hello there'), true);
  assert.equal(canCloneText('   '), false);
  assert.equal(canCloneText('a'.repeat(MAX_CLONE_TEXT_LENGTH)), true);
  assert.equal(canCloneText('a'.repeat(MAX_CLONE_TEXT_LENGTH + 1)), false);
});

test('a clone task from the tasks list gives back its job and text', () => {
  assert.deepEqual(
    restoreCloneTask({
      feature: 'voice_clone',
      status: 'processing',
      metadata: JSON.stringify({ text: 'Hello Kampala', textLength: 13 }),
      resultReference: 'job-1',
    }),
    { jobId: 'job-1', text: 'Hello Kampala', failed: false }
  );
  assert.equal(
    restoreCloneTask({ feature: 'voice_clone', status: 'failed', resultReference: 'job-2' })
      ?.failed,
    true
  );
});

test('other tasks, or a clone task without a job, restore nothing', () => {
  assert.equal(
    restoreCloneTask({ feature: 'image_generation', status: 'completed', resultReference: 'x' }),
    null
  );
  assert.equal(
    restoreCloneTask({ feature: 'voice_clone', status: 'queued', resultReference: null }),
    null
  );
  assert.equal(restoreCloneTask(null), null);
  assert.equal(
    restoreCloneTask({
      feature: 'voice_clone',
      status: 'completed',
      metadata: 'not json',
      resultReference: 'j',
    })?.text,
    ''
  );
});
