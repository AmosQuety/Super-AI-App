import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  claimFirstMessage,
  describeLoadFailure,
  describeSendFailure,
  findSavedExchange,
  isPendingMessage,
  releaseFirstMessage,
  savedContentFor,
  titleFromMessage,
} from '../libs/chat-start';

test('a short message is its own title', () => {
  assert.equal(titleFromMessage('Plan my week'), 'Plan my week');
});

test('the title is trimmed and whitespace is collapsed', () => {
  assert.equal(titleFromMessage('  Plan\n\n my   week \t'), 'Plan my week');
});

test('a long message is cut to 40 characters and marked with an ellipsis, as on web', () => {
  const title = titleFromMessage('a'.repeat(60));
  assert.equal(title, `${'a'.repeat(40)}...`);
  assert.equal(titleFromMessage('a'.repeat(40)), 'a'.repeat(40));
});

test('cutting never splits an emoji in half', () => {
  const title = titleFromMessage('😀'.repeat(50));
  assert.equal(title, `${'😀'.repeat(40)}...`);
});

test('an empty message has no title, so the server default applies', () => {
  assert.equal(titleFromMessage('   '), undefined);
});

test('the first message of a chat can be claimed only once, even across remounts', () => {
  assert.equal(claimFirstMessage('chat-a'), true);
  assert.equal(claimFirstMessage('chat-a'), false);
  assert.equal(claimFirstMessage('chat-a'), false);
  assert.equal(claimFirstMessage('chat-b'), true);
});

test('a released claim can be taken again, other chats are untouched', () => {
  assert.equal(claimFirstMessage('chat-c'), true);
  releaseFirstMessage('chat-c');
  assert.equal(claimFirstMessage('chat-c'), true);
  assert.equal(claimFirstMessage('chat-b'), false);
});

test('a network failure is retryable and says so plainly', () => {
  const failure = describeSendFailure(new TypeError('Network request failed'));
  assert.equal(failure.canRetry, true);
  assert.match(failure.message, /connection/i);
});

test('an answer from the server is shown as its own message', () => {
  const serverError = Object.assign(new Error('Something broke'), {
    errors: [{ message: 'Something broke' }],
  });
  const failure = describeSendFailure(serverError);
  assert.equal(failure.canRetry, true);
  assert.equal(failure.message, 'Something broke');
});

test('a chat that no longer exists cannot be retried', () => {
  const missing = Object.assign(new Error('Chat not found'), {
    errors: [{ message: 'Chat not found', extensions: { code: 'BAD_USER_INPUT' } }],
  });
  const failure = describeSendFailure(missing);
  assert.equal(failure.canRetry, false);
  assert.match(failure.message, /no longer exists/i);
});

test('a server that failed internally gets fixed plain wording, never its raw text', () => {
  const internal = Object.assign(new Error('prisma: connection pool timeout'), {
    errors: [
      {
        message: 'prisma: connection pool timeout',
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
      },
    ],
  });
  const failure = describeSendFailure(internal);
  assert.equal(failure.canRetry, true);
  assert.doesNotMatch(failure.message, /prisma|pool/i);
  assert.match(failure.message, /server/i);
});

test('an HTTP error from the server is not reported as a lost connection', () => {
  const rateLimited = Object.assign(
    new Error('Response not successful: Received status code 429'),
    {
      statusCode: 429,
    }
  );
  const failure = describeSendFailure(rateLimited);
  assert.equal(failure.canRetry, true);
  assert.doesNotMatch(failure.message, /connection/i);
  assert.match(failure.message, /try again/i);
});

test('anything unexpected still gives a retryable generic message', () => {
  const failure = describeSendFailure('boom');
  assert.equal(failure.canRetry, true);
  assert.ok(failure.message.length > 0);
});

test('opening a chat that no longer exists cannot be retried', () => {
  const missing = Object.assign(new Error('Chat not found'), {
    errors: [{ message: 'Chat not found', extensions: { code: 'BAD_USER_INPUT' } }],
  });
  const failure = describeLoadFailure(missing);
  assert.equal(failure.canRetry, false);
  assert.match(failure.message, /no longer exists/i);
});

test('opening a chat without a connection can be retried', () => {
  const failure = describeLoadFailure(new TypeError('Network request failed'));
  assert.equal(failure.canRetry, true);
  assert.match(failure.message, /connection/i);
});

test('opening a chat never shows the raw text of any other server answer', () => {
  const validation = Object.assign(new Error('Variable "$limit" got invalid value'), {
    errors: [
      { message: 'Variable "$limit" got invalid value', extensions: { code: 'BAD_USER_INPUT' } },
    ],
  });
  const failure = describeLoadFailure(validation);
  assert.equal(failure.canRetry, true);
  assert.doesNotMatch(failure.message, /limit|variable/i);
  assert.match(failure.message, /could not be opened/i);
});

const earlier = [
  { id: 'm1', role: 'user', content: 'Hello' },
  { id: 'm2', role: 'assistant', content: 'Hi there' },
];
const known = new Set(['m1', 'm2']);

test('a failed send the server already answered is found, so Retry does not send it twice', () => {
  const history = [
    ...earlier,
    { id: 'm3', role: 'user', content: 'What is VAT?' },
    { id: 'm4', role: 'assistant', content: 'VAT is a tax on spending.' },
  ];
  const saved = findSavedExchange(history, known, 'What is VAT?');
  assert.equal(saved?.userMessage.id, 'm3');
  assert.equal(saved?.aiMessage.id, 'm4');
});

test('a message saved without a reply is not treated as delivered', () => {
  const history = [...earlier, { id: 'm3', role: 'user', content: 'What is VAT?' }];
  assert.equal(findSavedExchange(history, known, 'What is VAT?'), null);
});

test('the same text sent earlier in the chat does not count as this send', () => {
  const history = [
    { id: 'm1', role: 'user', content: 'What is VAT?' },
    { id: 'm2', role: 'assistant', content: 'VAT is a tax on spending.' },
  ];
  assert.equal(findSavedExchange(history, known, 'What is VAT?'), null);
});

test('a different new message does not count as this send', () => {
  const history = [
    ...earlier,
    { id: 'm3', role: 'user', content: 'Something else' },
    { id: 'm4', role: 'assistant', content: 'Sure.' },
  ];
  assert.equal(findSavedExchange(history, known, 'What is VAT?'), null);
});

test('the newest matching exchange is the one found', () => {
  const history = [
    ...earlier,
    { id: 'm3', role: 'user', content: 'Again' },
    { id: 'm4', role: 'assistant', content: 'First' },
    { id: 'm5', role: 'user', content: 'Again' },
    { id: 'm6', role: 'assistant', content: 'Second' },
  ];
  assert.equal(findSavedExchange(history, known, 'Again')?.aiMessage.id, 'm6');
  assert.equal(findSavedExchange([], known, 'Again'), null);
});

test('a file sent with no text is matched by the marker the server stores', () => {
  assert.equal(savedContentFor('', 'report.pdf'), '[Attached: report.pdf]');
  assert.equal(savedContentFor('Read this', 'report.pdf'), 'Read this');
  const history = [
    ...earlier,
    { id: 'm3', role: 'user', content: '[Attached: report.pdf]' },
    { id: 'm4', role: 'assistant', content: 'Here is a summary.' },
  ];
  assert.equal(
    findSavedExchange(history, known, savedContentFor('', 'report.pdf'))?.userMessage.id,
    'm3'
  );
});

test('only messages the server has saved can be copied or deleted', () => {
  assert.equal(isPendingMessage('temp-1734789000000'), true);
  assert.equal(isPendingMessage('cmj2x9k0a0001'), false);
});
