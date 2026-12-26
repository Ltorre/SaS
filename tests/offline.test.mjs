import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

test('the service worker caches every module', () => {
  const listed = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/\.\.\.\[(.*?)\]/s)[1].match(/\w+/g);
  const modules = readdirSync(new URL('../src/', import.meta.url)).map((f) => f.replace('.js', ''));
  assert.deepEqual(listed.sort(), modules.sort());
});
