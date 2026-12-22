import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  bodyHasUploads,
  deviceFileUpload,
  extensionOf,
  mimeTypeFor,
  extractUploads,
  fileUpload,
  isFileUpload,
  multipartBody,
  multipartHeaders,
  uploadAwareFetch,
} from '../libs/uploads';

const photo = fileUpload('file:///cache/face.jpg', 'face.jpg', 'image/jpeg');

test('a file variable is recognised, look-alikes are not', () => {
  assert.equal(isFileUpload(photo), true);
  assert.equal(isFileUpload({ uri: 'file:///x', name: 'x', type: 'image/jpeg' }), false);
  assert.equal(isFileUpload({ __upload: true, uri: 'file:///x' }), false);
  assert.equal(isFileUpload(null), false);
  assert.equal(isFileUpload('file:///x'), false);
});

test('files are replaced by null and mapped to their variable paths', () => {
  const result = extractUploads({
    query:
      'mutation ($a: Upload!, $b: Upload!) { compareFaces(image1: $a, image2: $b) { similarity } }',
    variables: { a: photo, b: fileUpload('file:///cache/b.png', 'b.png', 'image/png'), n: 3 },
  });
  assert.deepEqual(result.map, { '0': ['variables.a'], '1': ['variables.b'] });
  assert.deepEqual((result.operations as { variables: unknown }).variables, {
    a: null,
    b: null,
    n: 3,
  });
  assert.deepEqual(result.files, [
    { uri: 'file:///cache/face.jpg', name: 'face.jpg', type: 'image/jpeg' },
    { uri: 'file:///cache/b.png', name: 'b.png', type: 'image/png' },
  ]);
});

test('files inside lists keep their index in the path', () => {
  const result = extractUploads({ variables: { files: [photo, photo] } });
  assert.deepEqual(result.map, { '0': ['variables.files.0'], '1': ['variables.files.1'] });
});

test('a request without files is left as it was', () => {
  const operations = { query: 'query { me { id } }', variables: { limit: 5 } };
  const result = extractUploads(operations);
  assert.deepEqual(result.operations, operations);
  assert.deepEqual(result.map, {});
  assert.deepEqual(result.files, []);
});

test('only bodies that carry a file are sent as multipart', () => {
  assert.equal(bodyHasUploads(JSON.stringify({ variables: { image: photo } })), true);
  assert.equal(bodyHasUploads(JSON.stringify({ variables: { limit: 5 } })), false);
  assert.equal(bodyHasUploads(undefined), false);
});

test('multipart headers drop the JSON content type, keep the rest and add the CSRF header', () => {
  assert.deepEqual(
    multipartHeaders({
      'Content-Type': 'application/json',
      authorization: 'Bearer t',
      accept: '*/*',
    }),
    { authorization: 'Bearer t', accept: '*/*', 'apollo-require-preflight': 'true' }
  );
  assert.deepEqual(multipartHeaders(undefined), { 'apollo-require-preflight': 'true' });
});

test('the multipart body follows the spec order: operations, map, then files', () => {
  const parts: [string, unknown][] = [];
  const fakeForm = { append: (name: string, value: unknown) => parts.push([name, value]) };
  multipartBody(
    JSON.stringify({ operationName: 'RegisterUserFace', variables: { image: photo } }),
    () => fakeForm as unknown as FormData
  );
  assert.deepEqual(
    parts.map(([name]) => name),
    ['operations', 'map', '0']
  );
  assert.deepEqual(JSON.parse(parts[0][1] as string).variables, { image: null });
  assert.deepEqual(JSON.parse(parts[1][1] as string), { '0': ['variables.image'] });
  assert.deepEqual(parts[2][1], {
    uri: 'file:///cache/face.jpg',
    name: 'face.jpg',
    type: 'image/jpeg',
  });
});

test('the wrapped fetch sends ordinary requests unchanged and file requests as multipart', async () => {
  const calls: { body: unknown; headers: unknown }[] = [];
  const fakeFetch = (async (_input: unknown, init?: { body?: unknown; headers?: unknown }) => {
    calls.push({ body: init?.body, headers: init?.headers });
    return new Response('{}');
  }) as unknown as typeof fetch;
  const wrapped = uploadAwareFetch(fakeFetch);

  const plain = JSON.stringify({ variables: { limit: 5 } });
  await wrapped('http://x/graphql', {
    method: 'POST',
    body: plain,
    headers: { 'content-type': 'application/json' },
  });
  assert.equal(calls[0].body, plain);
  assert.deepEqual(calls[0].headers, { 'content-type': 'application/json' });

  await wrapped('http://x/graphql', {
    method: 'POST',
    body: JSON.stringify({ variables: { image: photo } }),
    headers: { 'content-type': 'application/json', authorization: 'Bearer t' },
  });
  assert.ok(calls[1].body instanceof FormData);
  assert.deepEqual(calls[1].headers, {
    authorization: 'Bearer t',
    'apollo-require-preflight': 'true',
  });
});

test('device files are named after their kind and typed by their extension', () => {
  assert.deepEqual(deviceFileUpload('file:///cache/Camera/ab12.jpg', 'face', 'image/jpeg'), {
    __upload: true,
    uri: 'file:///cache/Camera/ab12.jpg',
    name: 'face.jpg',
    type: 'image/jpeg',
  });
  assert.equal(deviceFileUpload('file:///cache/rec.m4a', 'voice', 'audio/m4a').type, 'audio/m4a');
  assert.equal(deviceFileUpload('file:///cache/rec', 'voice', 'audio/m4a').name, 'voice');
  assert.equal(
    deviceFileUpload('content://media/1?x=y.png', 'photo', 'image/jpeg').type,
    'image/jpeg'
  );
  assert.equal(mimeTypeFor('Report.PDF', 'application/octet-stream'), 'application/pdf');
  assert.equal(mimeTypeFor('noext', 'application/octet-stream'), 'application/octet-stream');
  assert.equal(extensionOf('.hidden'), '');
});
