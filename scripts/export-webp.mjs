import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// Static assets work on GitHub Pages without the local image API.
const root = fileURLToPath(new URL('../', import.meta.url));
const files = ['index.html', 'styles.css'];
const assets = [
  ['ảnh/nền giấy.jpg', 'paper', 1600],
  ['ảnh/hồ thiên nga.jpg', 'intro-poster', 1920],
  ['ảnh/Bas-relief2.png', 'wax-seal', 480],
  ['ảnh/bao thư đã mở màu xanh.png', 'envelope-open', 1600],
  ['ảnh/bao thư đang đóng màu xanh.png', 'envelope-closed', 1600],
  ['ảnh/nhành hoa.png', 'envelope-flower', 900],
  ['ảnh/con bướm giấy trang trí bao thư2.png', 'envelope-butterfly', 640],
  ['assets/thiep-trang-lake.jpg', 'welcome', 2400],
  ['ảnh/cô dâu chú rể.png', 'welcome-couple', 1600],
  ['ảnh/cảnh vật đằng sau.png', 'welcome-scenery', 1920],
  ['assets/venue-poster.jpg', 'venue-poster', 1920],
  ['assets/invitation-new-wide.jpg', 'invitation-wide', 2400],
  ['assets/invitation-new-portrait.jpg', 'invitation-portrait', 1920],
  ['assets/album-background.jpg', 'album-background', 1920],
  ['assets/rsvp-pine-lake.jpg', 'rsvp', 2400],
  ['ảnh/thiên nga 2.jpg', 'thanks', 1920],
];
sharp.concurrency(1);
await mkdir(resolve(root, 'assets/webp'), { recursive: true });
await mkdir(resolve(root, 'album/webp'), { recursive: true });
const replacements = new Map();
let sourceBytes = 0, outputBytes = 0;
async function convert(source, target, size, quality = 84) {
  await sharp(resolve(root, source)).rotate()
    .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
    .webp({ quality, alphaQuality: 100, effort: 5 })
    .toFile(resolve(root, target));
  const info = await sharp(resolve(root, target)).metadata();
  if (info.format !== 'webp') throw new Error(`Invalid WebP: ${target}`);
  const bytes = (await stat(resolve(root, target))).size;
  outputBytes += bytes;
  console.log(`${target}: ${info.width}x${info.height}, ${(bytes / 1024).toFixed(0)} KB`);
}
for (const [source, name, size] of assets) {
  const target = `assets/webp/${name}.webp`;
  sourceBytes += (await stat(resolve(root, source))).size;
  await convert(source, target, size, source.endsWith('.png') ? 90 : 86);
  replacements.set(source, target);
}
const originals = (await readdir(resolve(root, 'album'), { withFileTypes: true }))
  .filter(entry => entry.isFile() && /\.(jpe?g|png|webp|avif)$/i.test(entry.name))
  .map(entry => entry.name).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
const manifest = [];
for (const name of originals) {
  const source = `album/${name}`;
  const stem = basename(name, extname(name)) + '-' + extname(name).slice(1).toLowerCase();
  const photo = { alt: `Ảnh album ${basename(name, extname(name))}` };
  sourceBytes += (await stat(resolve(root, source))).size;
  for (const [key, size] of [['thumb', 640], ['mobileSrc', 1024], ['src', 1920]]) {
    photo[key] = `album/webp/${stem}-${size}.webp`;
    await convert(source, photo[key], size);
  }
  replacements.set(source, photo.thumb);
  manifest.push(photo);
}
// Mechanical URL replacement only; leave layout and original images untouched.
for (const name of files) {
  const path = resolve(root, name);
  let text = await readFile(path, 'utf8');
  for (const [source, target] of replacements) text = text.replaceAll(source, target);
  await writeFile(path, text);
}
await writeFile(resolve(root, 'album/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Originals: ${(sourceBytes / 1048576).toFixed(2)} MB; WebP (including all three album sizes): ${(outputBytes / 1048576).toFixed(2)} MB`);
