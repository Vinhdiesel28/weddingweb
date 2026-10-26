import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, relative, isAbsolute } from "node:path";
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { listAlbum, albumImage } from './album-library.js';
import { createAlbumAdmin } from './album-admin-api.js';

const port = Number(process.env.PORT || 4173);
const mime = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml; charset=utf-8",
};

export function createWeddingServer(root = process.cwd()) {
const admin = createAlbumAdmin(root);
return createServer(async (request, response) => {
  try {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (await admin.handle(request,response,url)) return;
  if (url.pathname === '/api/album') {
    try {
      let photos;
      if (url.searchParams.has('draft')) photos = await admin.readDraft(url.searchParams.get('draft'), request);
      else {
        try { photos = JSON.parse(await readFile(join(root,'album','manifest.json'),'utf8')); }
        catch { photos = await listAlbum(); }
      }
      response.writeHead(200, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      response.end(JSON.stringify(photos));
    } catch (error) { response.writeHead(error.status || 500,{'Content-Type':'application/json'}); response.end(JSON.stringify({error:'Album unavailable'})); }
    return;
  }
  if (url.pathname === '/api/album/image') {
    try {
      const file = await albumImage(url.searchParams.get('name'), url.searchParams.get('size'));
      response.writeHead(200, {'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','Content-Length':statSync(file).size});
      if (request.method === 'HEAD') response.end(); else createReadStream(file).pipe(response);
    } catch { response.writeHead(404); response.end('Album image unavailable'); }
    return;
  }
  const urlPath = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  if (urlPath.split(/[\\/]/).some(part => part.startsWith('.'))) {
    response.writeHead(403); response.end('Private workspace file'); return;
  }
  const safePath = normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(root, safePath === "/" ? "index.html" : safePath);
  const relativePath = relative(root,filePath);
  if (relativePath.startsWith('..') || isAbsolute(relativePath)) {
    response.writeHead(403); response.end('Forbidden'); return;
  }

  if (!filePath.startsWith(root) || !existsSync(filePath)) {
    filePath = join(root, "index.html");
  } else if (statSync(filePath).isDirectory()) {
    filePath = join(filePath, "index.html");
  }

  const size = statSync(filePath).size;
  const headers = {
    "Content-Type": mime[extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-cache",
    "Accept-Ranges": "bytes",
  };
  const range = request.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match ? (match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))) : NaN;
    const end = match ? (match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1) : NaN;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= size) {
      response.writeHead(416, { "Content-Range": `bytes */${size}` });
      response.end();
      return;
    }
    response.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
    if (request.method === "HEAD") response.end();
    else createReadStream(filePath, { start, end }).pipe(response);
    return;
  }
  response.writeHead(200, { ...headers, "Content-Length": size });
  if (request.method === "HEAD") { response.end(); return; }
  createReadStream(filePath).pipe(response);
  } catch {
    if (!response.headersSent) response.writeHead(500);
    response.end('Local server error');
  }
});
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createWeddingServer();
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? `Cổng ${port} đang được dùng. Dừng server cũ rồi chạy lại npm run start.` : error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => console.log(`Wedding website: http://127.0.0.1:${port}\nQuản trị album: http://127.0.0.1:${port}/quan-ly-album.html`));
}
