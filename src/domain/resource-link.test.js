import assert from 'node:assert/strict';
import test from 'node:test';
import { resourceLink } from './resource-link.js';

test('normalizes HTTP(S) links and derives the domain from the URL, not untrusted metadata', () => {
  assert.deepEqual(resourceLink({ url: 'https://www.example.com/notes', title: ' Notes ', domain: 'other.com' }), {
    url: 'https://www.example.com/notes', title: 'Notes', domain: 'example.com',
  });
  assert.deepEqual(resourceLink({ url: 'http://example.com', title: 7 }), {
    url: 'http://example.com/', title: '', domain: 'example.com',
  });
});

test('rejects unsafe, relative and malformed links', () => {
  for (const value of [null, {}, { url: 42 }, ...[
    '', '/notes', 'javascript:alert(1)', 'data:text/html,test', 'ftp://example.com/',
    'https://user:password@example.com/', 'https://[broken',
  ].map((url) => ({ url }))]) {
    assert.equal(resourceLink(value), null);
  }
});
