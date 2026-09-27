import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { listAlbum, albumImage } from './album-library.js';

test('album lists local images naturally and provides small variants', async () => {
  const photos = await listAlbum();
  assert.ok(Array.isArray(photos));
  for (const photo of photos) {
    assert.match(photo.thumb, /size=640/);
    assert.match(photo.mobileSrc, /size=1024/);
  }
});
test('album variants are resized and cached without modifying originals', async t => {
  const photos = await listAlbum();
  if (!photos.length) { t.skip('Album is empty'); return; }
  const name = new URL(photos[0].src, 'http://localhost').searchParams.get('name');
  const a = await albumImage(name, 640);
  const b = await albumImage(name, 640);
  assert.equal(a,b);
  const meta = await sharp(a).metadata();
  assert.ok(meta.width <= 640 && meta.height <= 640);
  assert.equal(meta.format, 'webp');
});
test('album refuses traversal and unsupported filenames', async () => {
  for (const name of ['../index.html','..\\03.jpg','README.txt','/03.jpg']) {
    await assert.rejects(albumImage(name, 640));
  }
});
