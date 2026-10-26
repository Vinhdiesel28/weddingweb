import { randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, copyFile, readdir, rm } from 'node:fs/promises';
import { join, basename, resolve, relative, isAbsolute } from 'node:path';
import sharp from 'sharp';
import { createInvitationGenerator } from './invitation-generator.js';

const sizes = [['thumb',640], ['mobileSrc',1024], ['src',1920]];
const idPattern = /^[a-f0-9-]{36}$/;
const MAX_PHOTOS = 60;
const MAX_UPLOAD = 16 * 1024 * 1024;
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function createAlbumAdmin(root) {
  const invitations = createInvitationGenerator(root);
  const privateRoot = join(root, '.album-admin');
  const drafts = new Map();
  const token = randomUUID();
  let busy = false;
  const json = (res, status, data) => {
    res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(data));
  };
  const fail = (message, status = 400) => Object.assign(new Error(message), {status});
  async function body(req, limit) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > limit) throw fail('Ảnh quá lớn. Mỗi ảnh tối đa 16 MB.', 413);
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
  async function object(req) {
    try { return JSON.parse((await body(req, 32768)).toString()); }
    catch { throw fail('Dữ liệu yêu cầu không hợp lệ.'); }
  }
  function local(req) {
    const host = req.headers.host || '';
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host)) return false;
    const origin = req.headers.origin;
    if (origin && origin !== `http://${host}`) return false;
    return !['cross-site','same-site'].includes(req.headers['sec-fetch-site']);
  }
  function authorized(req) {
    const supplied = Buffer.from(String(req.headers['x-album-token'] || ''));
    const expected = Buffer.from(token);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  }
  function draft(id) {
    if (!idPattern.test(id) || !drafts.has(id)) throw fail('Bản nháp không còn tồn tại. Hãy xử lý lại ảnh.', 404);
    return drafts.get(id);
  }
  function manifest(record, published = false) {
    return record.order.map(id => {
      const photo = record.photos.get(id);
      const entry = {alt:photo.name, width:photo.width, height:photo.height};
      for (const [key, size] of sizes) entry[key] = published
        ? `album/webp/${photo.id}-${size}.webp`
        : `/api/admin/drafts/${record.id}/images/${photo.id}-${size}.webp`;
      return entry;
    });
  }
  async function atomic(path, content) {
    const temp = path + '.' + randomUUID() + '.tmp';
    await writeFile(temp, content);
    for (let attempt = 0; ; attempt++) {
      try { await rename(temp, path); break; }
      catch (error) {
        if (!['EPERM','EBUSY','EACCES'].includes(error.code) || attempt >= 4) throw error;
        await new Promise(resolve => setTimeout(resolve,50 * (attempt + 1)));
      }
    }
  }
  async function removeInside(directory, target, recursive = false) {
    const base = resolve(directory);
    const absolute = resolve(target);
    const child = relative(base,absolute);
    if (!child || child.startsWith('..') || isAbsolute(child)) throw fail('Đường dẫn dọn album không hợp lệ.',500);
    await rm(absolute,{force:true,recursive,maxRetries:3,retryDelay:100});
  }
  async function discardOldAlbum(next, record) {
    const album = join(root,'album');
    const webp = join(album,'webp');
    const keep = new Set(next.flatMap(photo => sizes.map(([key]) => basename(photo[key]))));
    const warnings = [];
    // Only remove regular image files in the explicitly named album folders.
    // Never follow directories/symlinks or touch other website artwork.
    for (const [folder, obsolete] of [
      [webp, entry => /\.webp$/i.test(entry.name) && !keep.has(entry.name)],
      [album, entry => /\.(jpe?g|png|webp|avif)$/i.test(entry.name)]
    ]) {
      const entries = await readdir(folder,{withFileTypes:true});
      for (const entry of entries) {
        if (!entry.isFile() || !obsolete(entry)) continue;
        try { await removeInside(folder,join(folder,entry.name)); }
        catch { warnings.push(entry.name); }
      }
    }
    // Remove the applied staging copy and backups from the previous mechanism.
    for (const target of [record.folder,join(privateRoot,'backups')]) {
      try { await removeInside(privateRoot,target,true); }
      catch { warnings.push(relative(privateRoot,target)); }
    }
    return warnings;
  }
  async function activate(next) {
    if (!Array.isArray(next) || next.length < 8) throw fail('Cần ít nhất 8 ảnh để giữ bố cục album.');
    const indexPath = join(root,'index.html');
    const manifestPath = join(root,'album','manifest.json');
    const previousIndex = await readFile(indexPath,'utf8');
    const previousManifest = await readFile(manifestPath,'utf8');
    let count = 0;
    const updated = previousIndex.replace(/(<button\b[^>]*\bdata-photo="(\d+)"[^>]*>)([\s\S]*?)(<\/button>)/g, (whole, start, number, inside, end) => {
      const photo = next[Number(number)];
      if (!photo || !inside.includes('<img')) return whole;
      count++;
      const img = inside.replace(/<img\b[^>]*>/, `<img data-src="${escape(photo.thumb)}" alt="${escape(photo.alt)}" decoding="async" draggable="false" />`);
      return start.replace(/aria-label="[^"]*"/, `aria-label="Xem ảnh: ${escape(photo.alt)}"`) + img + end;
    });
    if (count !== 8) throw fail('Không nhận diện đủ 8 ô album. Chưa thay đổi web.', 409);
    try {
      await atomic(indexPath, updated);
      await atomic(manifestPath, JSON.stringify(next,null,2) + '\n');
    } catch (error) {
      await atomic(indexPath, previousIndex);
      await atomic(manifestPath, previousManifest);
      throw error;
    }
  }
  async function readDraft(id, req) {
    if (!local(req)) throw fail('Chỉ xem bản nháp trên localhost.',403);
    const record = draft(id);
    return manifest(record,record.published);
  }
  async function handle(req, res, url) {
    if (!url.pathname.startsWith('/api/admin/')) return false;
    if (!local(req)) { json(res,403,{error:'Trang quản trị chỉ dùng trên localhost, cùng nguồn.'}); return true; }
    try {
      if (req.method === 'GET' && url.pathname === '/api/admin/session') {
        json(res,200,{token, maxPhotos:MAX_PHOTOS, maxUpload:MAX_UPLOAD});
        return true;
      }
      const imageRoute = url.pathname.match(/^\/api\/admin\/drafts\/([a-f0-9-]+)\/images\/([a-f0-9-]+)-(640|1024|1920)\.webp$/);
      if (req.method === 'GET' && imageRoute) {
        const record = draft(imageRoute[1]);
        if (!record.photos.has(imageRoute[2])) throw fail('Không tìm thấy ảnh.',404);
        if (record.published && !record.order.includes(imageRoute[2])) throw fail('Ảnh không còn trong album.',404);
        const folder = record.published ? join(root,'album','webp') : record.folder;
        const file = await readFile(join(folder,`${imageRoute[2]}-${imageRoute[3]}.webp`));
        res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'private, max-age=3600'});
        res.end(file);
        return true;
      }
      if (req.method !== 'POST' || !authorized(req)) throw fail('Phiên quản trị hết hạn. Hãy tải lại trang.',403);
      if (busy) throw fail('Đang xử lý tác vụ khác. Hãy chờ một chút.',409);
      busy = true;
      try {
        if (url.pathname === '/api/admin/invitation-preview') {
          const data = await object(req);
          const jpeg = await invitations.preview(data.name);
          res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'no-store'});
          res.end(jpeg);
          return true;
        }
        if (url.pathname === '/api/admin/invitations') {
          const data = await object(req);
          json(res,201,{invitations:await invitations.generate(data.names)});
          return true;
        }
        if (url.pathname === '/api/admin/drafts') {
          const id = randomUUID();
          const folder = join(privateRoot,'drafts',id);
          await mkdir(folder,{recursive:true});
          drafts.set(id,{id, folder, photos:new Map(), order:[], published:false});
          json(res,201,{id});
          return true;
        }
        const route = url.pathname.match(/^\/api\/admin\/drafts\/([a-f0-9-]+)\/(photos|order|publish)$/);
        if (!route) throw fail('Không tìm thấy chức năng.',404);
        const record = draft(route[1]);
        if (record.published) throw fail('Bản nháp này đã áp dụng. Hãy tạo bản nháp mới.',409);
        if (route[2] === 'photos') {
          if (record.photos.size >= MAX_PHOTOS) throw fail(`Tối đa ${MAX_PHOTOS} ảnh mỗi album.`);
          const input = await body(req,MAX_UPLOAD);
          const name = basename(url.searchParams.get('name') || 'Ảnh cưới').slice(0,120);
          const pipeline = sharp(input,{limitInputPixels:80000000, animated:false}).rotate();
          const info = await pipeline.metadata().catch(() => { throw fail('Không đọc được ảnh. Hãy dùng JPG, PNG, WebP hoặc AVIF.'); });
          if (!['jpeg','png','webp','avif','heif'].includes(info.format) || (info.pages || 1) > 1) throw fail('Ảnh không được hỗ trợ hoặc là ảnh động.');
          const id = randomUUID();
          let thumb;
          for (const [, size] of sizes) {
            const output = await pipeline.clone().resize({width:size,height:size,fit:'inside',withoutEnlargement:true})
              .webp({quality:86,effort:4}).toFile(join(record.folder,`${id}-${size}.webp`));
            if (size === 640) thumb = output;
          }
          const photo = {id, name, width:thumb.width, height:thumb.height};
          record.photos.set(id,photo);
          record.order.push(id);
          json(res,201,{...photo, thumb:`/api/admin/drafts/${record.id}/images/${id}-640.webp`});
        } else if (route[2] === 'order') {
          const data = await object(req);
          if (!Array.isArray(data.ids) || data.ids.length > MAX_PHOTOS || new Set(data.ids).size !== data.ids.length || data.ids.some(id => !record.photos.has(id))) throw fail('Thứ tự ảnh không hợp lệ.');
          record.order = data.ids;
          json(res,200,{ok:true});
        } else {
          const next = manifest(record,true);
          if (next.length < 8) throw fail('Hãy chọn ít nhất 8 ảnh trước khi áp dụng.');
          await mkdir(join(root,'album','webp'),{recursive:true});
          for (const id of record.order) for (const [,size] of sizes) {
            await copyFile(join(record.folder,`${id}-${size}.webp`),join(root,'album','webp',`${id}-${size}.webp`));
          }
          await activate(next);
          record.published = true;
          let warnings;
          try { warnings = await discardOldAlbum(next,record); }
          catch { warnings = ['Chưa dọn hết ảnh cũ; kiểm tra quyền ghi thư mục album.']; }
          json(res,200,{ok:true,count:next.length,warnings});
        }
      } finally { busy = false; }
    } catch (error) {
      console.error('Album admin:',error.message);
      if (!res.headersSent && !res.destroyed) json(res,error.status || 500,{error:error.status ? error.message : 'Không xử lý được tác vụ. Chưa xác nhận hoàn tất; hãy kiểm tra terminal rồi thử lại.'});
    }
    return true;
  }
  return {handle, readDraft};
}
