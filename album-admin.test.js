import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { createAlbumAdmin } from './album-admin-api.js';

test('local album drafts, validation and replacement without backups', async () => {
  sharp.cache(false);
  const root = await mkdtemp(join(tmpdir(),'wedding-album-admin-'));
  try {
    await mkdir(join(root,'album','webp'),{recursive:true});
    const original = Array.from({length:8},(_,i) => ({alt:`Old ${i}`,thumb:`album/webp/old-${i}.webp`,mobileSrc:`album/webp/old-${i}.webp`,src:`album/webp/old-${i}.webp`}));
    const index = original.map((photo,i) => `<button class="memory-stamp" data-photo="${i}" aria-label="Old"><img data-src="${photo.thumb}" alt="Old" /></button>`).join('\n');
    await writeFile(join(root,'index.html'),index);
    await writeFile(join(root,'album','manifest.json'),JSON.stringify(original));
    const input = await sharp({create:{width:64,height:48,channels:3,background:'#668844'}}).jpeg().toBuffer();
    for (let i = 0; i < 8; i++) await writeFile(join(root,'album','webp',`old-${i}.webp`),input);
    const admin = createAlbumAdmin(root);
    async function call(path, {method='GET',data, token='', headers={}} = {}) {
      const payload = Buffer.isBuffer(data) ? data : data ? Buffer.from(JSON.stringify(data)) : Buffer.alloc(0);
      const request = Readable.from(payload.length ? [payload] : []);
      request.method = method;
      request.headers = {host:'127.0.0.1:4173',origin:'http://127.0.0.1:4173','x-album-token':token,...headers};
      let code, responseHeaders, output;
      const response = {writeHead(status,h){code=status;responseHeaders=h;},end(value){output=value;},headersSent:false};
      assert.equal(await admin.handle(request,response,new URL(path,'http://127.0.0.1:4173')),true);
      return {code, data:responseHeaders?.['Content-Type']?.includes('application/json') ? JSON.parse(output) : output};
    }
    const session = await call('/api/admin/session');
    assert.equal(session.code,200);
    const token = session.data.token;
    assert.equal((await call('/api/admin/drafts',{method:'POST'})).code,403);
    assert.equal((await call('/api/admin/drafts',{method:'POST',token,headers:{origin:'https://attacker.example'}})).code,403);
    assert.equal((await call('/api/admin/session',{headers:{host:'attacker.example:4173'}})).code,403);
    const created = await call('/api/admin/drafts',{method:'POST',token});
    assert.equal(created.code,201);
    const id = created.data.id;
    const invalid = await call(`/api/admin/drafts/${id}/photos?name=bad.jpg`,{method:'POST',token,data:Buffer.from('not an image')});
    assert.equal(invalid.code,400);
    assert.deepEqual(JSON.parse(await readFile(join(root,'album','manifest.json'),'utf8')),original);
    const photos = [];
    for (let i = 0; i < 8; i++) {
      const result = await call(`/api/admin/drafts/${id}/photos?name=photo-${i}.jpg`,{method:'POST',token,data:input});
      assert.equal(result.code,201);
      photos.push(result.data);
      const thumb = await call(result.data.thumb);
      const info = await sharp(thumb.data).metadata();
      assert.equal(info.format,'webp');
      assert.equal(info.width,64); // Small originals are not upscaled.
    }
    const ids = photos.map(photo => photo.id).reverse();
    assert.equal((await call(`/api/admin/drafts/${id}/order`,{method:'POST',token,data:{ids:[ids[0],ids[0]]}})).code,400);
    await call(`/api/admin/drafts/${id}/order`,{method:'POST',token,data:{ids:ids.slice(0,7)}});
    assert.equal((await call(`/api/admin/drafts/${id}/publish`,{method:'POST',token})).code,400);
    assert.equal(await readFile(join(root,'index.html'),'utf8'),index);
    await call(`/api/admin/drafts/${id}/order`,{method:'POST',token,data:{ids}});
    const preview = await admin.readDraft(id,{headers:{host:'127.0.0.1:4173'}});
    assert.ok(preview[0].thumb.includes(ids[0]));
    const publication = await call(`/api/admin/drafts/${id}/publish`,{method:'POST',token});
    assert.equal(publication.code,200);
    const current = JSON.parse(await readFile(join(root,'album','manifest.json'),'utf8'));
    assert.equal(current.length,8);
    assert.ok(current[0].thumb.includes(ids[0]));
    assert.ok((await readFile(join(root,'index.html'),'utf8')).includes(current[0].thumb));
    for (const photo of current) for (const key of ['thumb','mobileSrc','src']) {
      assert.equal((await sharp(join(root,photo[key])).metadata()).format,'webp');
    }
    assert.deepEqual(publication.data.warnings,[]);
    await assert.rejects(readFile(join(root,'album','webp','old-0.webp')),{code:'ENOENT'});
    await assert.rejects(readFile(join(root,'.album-admin','drafts',id,`${ids[0]}-640.webp`)),{code:'ENOENT'});
    assert.equal((await call('/api/admin/restore',{method:'POST',token,data:{id:publication.data.backupId}})).code,404);
    assert.equal((await call('/api/admin/session')).data.backups,undefined);
  } finally {
    assert.ok(root.startsWith(join(tmpdir(),'wedding-album-admin-')));
    await rm(root,{recursive:true,force:true,maxRetries:6,retryDelay:100});
  }
});
