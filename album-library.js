import { readdir, stat, mkdir, access } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

export const albumRoot = join(process.cwd(), 'album');
const cacheRoot = join(process.cwd(), '.album-cache');
const supported = /\.(jpe?g|png|webp|avif)$/i;
const jobs = new Map();
// Resize away from the browser's animation thread; never modify originals.
sharp.concurrency(1);
export async function listAlbum() {
  const files = (await readdir(albumRoot, { withFileTypes:true }))
    .filter(file => file.isFile() && supported.test(file.name))
    .map(file => file.name).sort((a,b) => a.localeCompare(b, 'vi', {numeric:true}));
  return Promise.all(files.map(async name => {
    const info = await stat(join(albumRoot, name));
    const url = '/api/album/image?name=' + encodeURIComponent(name) + '&v=' + info.mtimeMs;
    return {src:url + '&size=1600', mobileSrc:url + '&size=1024', thumb:url + '&size=640', alt:basename(name).replace(/\.[^.]+$/, '')};
  }));
}
export async function albumImage(name, requestedSize) {
  if (!name || name !== basename(name) || /[\\/]/.test(name) || !supported.test(name)) throw new Error('Invalid album filename');
  const size = [640,1024,1600].includes(Number(requestedSize)) ? Number(requestedSize) : 1024;
  const source = join(albumRoot, name), info = await stat(source);
  if (!info.isFile()) throw new Error('Not an image file');
  const key = createHash('sha256').update(name + info.mtimeMs + info.size + size).digest('hex');
  const output = join(cacheRoot, key + '.webp');
  if (jobs.has(key)) return jobs.get(key);
  try { await access(output); return output; } catch {}
  if (!jobs.has(key)) jobs.set(key, (async () => {
    await mkdir(cacheRoot, {recursive:true});
    await sharp(source, {limitInputPixels:80000000}).rotate().resize({width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toFile(output);
    return output;
  })().finally(() => jobs.delete(key)));
  return jobs.get(key);
}
