// expo-router 5 loads query-string with require() and calls queryString.stringify and .parse
// (build/fork/getPathFromState.js). query-string 8 and later are ESM-only, and with them the
// first screen after sign-in crashed with "queryString.stringify is not a function". A type check
// or bundle export cannot see that, so this test pins the shape expo-router needs.
const { test } = require('node:test');
const assert = require('node:assert/strict');

test('query-string stays the CommonJS 7.x that expo-router requires', () => {
  const pkg = require('query-string/package.json');
  assert.equal(pkg.version.split('.')[0], '7', `query-string ${pkg.version} is installed`);
  assert.notEqual(pkg.type, 'module');
  const queryString = require('query-string');
  assert.equal(typeof queryString.stringify, 'function');
  assert.equal(typeof queryString.parse, 'function');
  assert.equal(queryString.stringify({ q: 'a b' }), 'q=a%20b');
});
