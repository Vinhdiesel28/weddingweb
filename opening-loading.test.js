import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

test('slow opening stays covered past 12 seconds until every image decodes', async () => {
  let finish, timeout;
  const pending = new Promise(resolve => { finish = resolve; });
  const classes = new Set();
  const loader = { hidden: false, querySelector: () => ({}), append() {} };
  const button = { disabled: true };
  const image = { decode: () => pending, naturalWidth: 800, classList: { add() {} } };
  const opening = { querySelectorAll: () => [image], querySelector: () => loader, classList: { add: name => classes.add(name) } };
  const document = { querySelector: selector => selector === '#opening' ? opening : button,
    createElement: () => ({ addEventListener() {} }), dispatchEvent() {} };
  vm.runInNewContext(readFileSync(new URL('./opening-loading.js', import.meta.url), 'utf8'), {
    document, Event, Image: class { decode() { return Promise.resolve(); } },
    setTimeout: callback => { timeout = callback; return 1; }, clearTimeout() {}
  });
  timeout();
  assert.equal(loader.hidden, false);
  assert.equal(button.disabled, true);
  assert.equal(classes.has('opening-assets-ready'), false);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(loader.hidden, true);
  assert.equal(button.disabled, false);
});

test('offscreen image URLs are deferred in HTML', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /<img[^>]*\ssrc="album\//);
  assert.match(html, /data-src="assets\/webp\/welcome.webp"/);
  assert.match(html, /data-poster="assets\/webp\/venue-first-frame.webp"/);
});
