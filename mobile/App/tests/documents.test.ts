import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  MAX_DOCUMENT_BYTES,
  activeDocumentIds,
  anyProcessing,
  decodeSelection,
  documentProblem,
  documentStatus,
  documentsSwitchedOff,
  encodeSelection,
  nextSelection,
  seedSelection,
  statusText,
} from '../libs/documents';

test('the same files as on the web can be added', () => {
  assert.equal(documentProblem({ name: 'tax.pdf', type: 'application/pdf', size: 1000 }), null);
  assert.equal(
    documentProblem({ name: 'notes.md', type: 'application/octet-stream', size: 10 }),
    null
  );
  assert.equal(documentProblem({ name: 'Report.DOCX', type: null, size: 10 }), null);
  assert.match(
    documentProblem({ name: 'photo.jpg', type: 'image/jpeg', size: 10 }) ?? '',
    /Only PDF/
  );
  assert.match(
    documentProblem({ name: 'big.pdf', type: 'application/pdf', size: MAX_DOCUMENT_BYTES + 1 }) ??
      '',
    /15 MB/
  );
});

test('statuses are read safely and in plain words', () => {
  assert.equal(documentStatus('READY'), 'ready');
  assert.equal(documentStatus('failed'), 'failed');
  assert.equal(documentStatus('PROCESSING'), 'processing');
  assert.equal(documentStatus('uploaded'), 'processing');
  assert.equal(statusText('ready'), 'Ready');
  assert.equal(statusText('FAILED'), 'Could not be read');
  assert.equal(statusText('queued'), 'Reading...');
  assert.equal(anyProcessing([{ id: 'a', filename: 'a', status: 'ready' }]), false);
  assert.equal(anyProcessing([{ id: 'a', filename: 'a', status: 'PROCESSING' }]), true);
});

test('a document that becomes ready is switched on, choices on known ones are kept', () => {
  const docs = [
    { id: 'a', filename: 'a.pdf', status: 'READY' },
    { id: 'b', filename: 'b.pdf', status: 'READY' },
    { id: 'c', filename: 'c.pdf', status: 'PROCESSING' },
  ];
  const first = nextSelection(new Set(), new Set(), docs);
  assert.deepEqual([...first.selected].sort(), ['a', 'b']);

  // The person switches b off; on the next poll c becomes ready.
  const second = nextSelection(new Set(['a']), first.seenReady, [
    docs[0],
    docs[1],
    { id: 'c', filename: 'c.pdf', status: 'READY' },
  ]);
  assert.deepEqual([...second.selected].sort(), ['a', 'c']);
});

test('a message is sent only with documents that are switched on and ready', () => {
  const docs = [
    { id: 'a', filename: 'a.pdf', status: 'READY' },
    { id: 'b', filename: 'b.pdf', status: 'FAILED' },
    { id: 'c', filename: 'c.pdf', status: 'READY' },
  ];
  assert.deepEqual(activeDocumentIds(new Set(['a', 'b']), docs), ['a']);
  assert.deepEqual(activeDocumentIds(new Set(['gone']), docs), []);
});

test('switching every ready document off is told apart from having none', () => {
  const docs = [
    { id: 'a', filename: 'a.pdf', status: 'READY' },
    { id: 'b', filename: 'b.pdf', status: 'PROCESSING' },
  ];
  assert.equal(documentsSwitchedOff(new Set(), docs), true);
  assert.equal(documentsSwitchedOff(new Set(['a']), docs), false);
  // No ready document (none added yet, or the list is still loading): nothing was switched off.
  assert.equal(documentsSwitchedOff(new Set(), [docs[1]]), false);
  assert.equal(documentsSwitchedOff(new Set(), []), false);
});

test('the new-chat choice survives the trip to the chat screen', () => {
  assert.equal(encodeSelection(['a', 'b']), 'a,b');
  assert.deepEqual(decodeSelection('a,b'), ['a', 'b']);
  assert.deepEqual(decodeSelection(''), []);
  assert.deepEqual(decodeSelection(['a']), ['a']);
  assert.equal(decodeSelection(undefined), null);
});

test('a carried-over choice keeps switched-off documents off', () => {
  const docs = [
    { id: 'a', filename: 'a.pdf', status: 'ready' },
    { id: 'b', filename: 'b.pdf', status: 'ready' },
    { id: 'c', filename: 'c.pdf', status: 'processing' },
  ];
  const seeded = seedSelection(['b'], docs);
  assert.deepEqual([...seeded.selected], ['b']);
  assert.deepEqual([...seeded.seenReady].sort(), ['a', 'b']);
  // When c becomes ready later it is switched on, as for any new document; a stays off.
  const later = nextSelection(seeded.selected, seeded.seenReady, [
    docs[0],
    docs[1],
    { ...docs[2], status: 'ready' },
  ]);
  assert.deepEqual([...later.selected].sort(), ['b', 'c']);
});
