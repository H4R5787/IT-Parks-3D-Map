import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFreshReloadUrl,
  isChunkLoadError,
  withChunkRetry,
} from './dynamicImportRecovery';

test('isChunkLoadError detects Vite and browser dynamic import failures', () => {
  assert.equal(
    isChunkLoadError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://h4r5787.github.io/IT-Parks-3D-Map/assets/bagmane-tech-park-DevHO51C.js'
      )
    ),
    true
  );
  assert.equal(
    isChunkLoadError('Importing a module script failed.'),
    true
  );
  assert.equal(
    isChunkLoadError(new Error('Loading chunk 14 failed.')),
    true
  );
  assert.equal(
    isChunkLoadError(new Error('Unexpected JSON syntax')),
    false
  );
});

test('withChunkRetry succeeds when a transient failure recovers on retry', async () => {
  let calls = 0;
  const result = await withChunkRetry(
    async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError('Failed to fetch dynamically imported module: ./chunk.js');
      }
      return 'ok';
    },
    1,
    1
  );
  assert.equal(result, 'ok');
  assert.equal(calls, 2);
});

test('withChunkRetry rethrows the last error after exhausting retries', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      withChunkRetry(
        async () => {
          calls += 1;
          throw new Error(`fail-${calls}`);
        },
        1,
        1
      ),
    /fail-2/
  );
  assert.equal(calls, 2);
});

test('buildFreshReloadUrl adds or updates cache-bust parameter preserving path and hash', () => {
  assert.equal(
    buildFreshReloadUrl('https://example.github.io/IT-Parks-3D-Map/?foo=1#top', 12345),
    'https://example.github.io/IT-Parks-3D-Map/?foo=1&_r=12345#top'
  );
});
