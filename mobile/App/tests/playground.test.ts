import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  analysisRows,
  crowdSummary,
  matchConfidence,
  pickWorkspace,
  processedImageUri,
  similarityPercent,
  twinVerdict,
} from '../libs/playground';

test('Magic Mirror shows what came back, as guesses, and leaves out what did not', () => {
  assert.deepEqual(
    analysisRows({ age: 27.6, gender: 'man', emotion: 'HAPPY', emotion_score: 0.91 }),
    [
      { label: 'Age (guess)', value: 'About 28' },
      { label: 'Gender (guess)', value: 'Man' },
      { label: 'Mood', value: 'Happy (91%)' },
    ]
  );
  assert.deepEqual(analysisRows({ emotion: 'neutral', emotion_score: 64 }), [
    { label: 'Mood', value: 'Neutral (64%)' },
  ]);
  assert.deepEqual(analysisRows({ age: null, gender: '', emotion: null }), []);
  assert.deepEqual(analysisRows(null), []);
});

test('similarity is a whole percentage between 0 and 100', () => {
  assert.equal(similarityPercent(73.4), 73);
  assert.equal(similarityPercent(0.82), 82);
  assert.equal(similarityPercent(140), 100);
  assert.equal(similarityPercent(-5), 0);
  assert.equal(similarityPercent(null), null);
  assert.equal(twinVerdict(true), "It's a match");
  assert.equal(twinVerdict(false), 'Different people');
});

test('the crowd picture becomes something an Image can show', () => {
  assert.equal(processedImageUri('data:image/png;base64,AAA'), 'data:image/png;base64,AAA');
  assert.equal(processedImageUri('AAA'), 'data:image/jpeg;base64,AAA');
  assert.equal(processedImageUri('https://x/y.jpg'), 'https://x/y.jpg');
  assert.equal(processedImageUri(''), null);
});

test('the crowd result is told in a sentence', () => {
  assert.equal(crowdSummary(0), 'The face was not found in the group photo.');
  assert.equal(crowdSummary(1), 'Found 1 match in the group photo.');
  assert.equal(crowdSummary(3), 'Found 3 matches in the group photo.');
  assert.equal(crowdSummary(null), 'The face was not found in the group photo.');
});

test('the chosen workspace is kept, else the default one, else the first', () => {
  const list = [
    { id: 'a', name: 'Friends' },
    { id: 'b', name: 'Family', isDefault: true },
  ];
  assert.equal(pickWorkspace(list, 'a')?.id, 'a');
  assert.equal(pickWorkspace(list, 'gone')?.id, 'b');
  assert.equal(pickWorkspace(list, null)?.id, 'b');
  assert.equal(pickWorkspace([{ id: 'x', name: 'Only' }], null)?.id, 'x');
  assert.equal(pickWorkspace([], null), null);
});

test('the match confidence is read from the server message', () => {
  assert.equal(matchConfidence('Match Found: Amos (97.6%)'), 98);
  assert.equal(matchConfidence('No Match Found in this workspace.'), null);
  assert.equal(matchConfidence(null), null);
});
