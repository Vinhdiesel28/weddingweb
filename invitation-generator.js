import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { normalizeGuestName } from './guest-name.js';

const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fontFamily = 'Respondent PERSONAL USE ONLY Medium PERSONAL USE ONLY';

export function createInvitationGenerator(root, outputRoot = root) {
  let artwork;
  const previews = new Map();
  function guestName(value) {
    if (typeof value !== 'string' || value.length > 80) throw Object.assign(new Error('Tên người nhận tối đa 80 ký tự.'),{status:400});
    const name = normalizeGuestName(value);
    if (!name) throw Object.assign(new Error('Hãy nhập tên người nhận.'),{status:400});
    return name;
  }
  async function prepareArtwork() {
    if (artwork) return artwork;
    artwork = (async () => {
      const background = await sharp(join(root,'assets/webp/intro-poster.webp')).resize(1200,630,{fit:'cover',position:'centre'}).toBuffer();
      const veil = Buffer.from('<svg width="1200" height="630"><rect width="1200" height="630" fill="#f0ede6" fill-opacity=".56"/></svg>');
      const envelope = await sharp(join(root,'assets/webp/envelope-closed.webp')).resize({width:780,height:575,fit:'inside'}).toBuffer();
      const meta = await sharp(envelope).metadata();
      const seal = await sharp(join(root,'assets/webp/wax-seal.webp')).resize({width:90,height:106,fit:'inside'}).toBuffer();
      const flower = await sharp(join(root,'assets/webp/envelope-flower.webp')).resize({width:150,height:195,fit:'inside'}).toBuffer();
      const butterfly = await sharp(join(root,'assets/webp/envelope-butterfly.webp')).resize({width:130,height:105,fit:'inside'}).toBuffer();
      return sharp(background).composite([
        {input:veil},
        {input:envelope,left:Math.round((1200-meta.width)/2),top:24},
        {input:seal,left:555,top:300},
        {input:flower,left:835,top:30},
        {input:butterfly,left:190,top:260}
      ]).png().toBuffer();
    })();
    try { return await artwork; }
    catch (error) { artwork = null; throw error; }
  }
  async function textLayer(text, width, height, size) {
    // Render without a wrapping width, then fit proportionally on one line.
    const line = await sharp({text:{
      text:`<span foreground="#fff4dc" weight="bold">${escape(text)}</span>`,
      font:`${fontFamily} ${size}`,
      fontfile:resolve(root,'assets/fonts/RespondentMedium_PERSONAL_USE_ONLY.otf'),
      rgba:true
    }}).png().toBuffer();
    return sharp(line).resize({width,height,fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
  }
  async function preview(value) {
    const name = guestName(value);
    if (previews.has(name)) return previews.get(name);
    const job = (async () => {
      const base = await prepareArtwork();
      const greeting = await textLayer('Kính mời',300,52,62);
      const recipient = await textLayer(name,660,96,100);
      // Keep the entire rendered line (including descenders) inside the envelope.
      const recipientTop = Math.min(430, 530 - recipient.info.height);
      return sharp(base).composite([
        {input:greeting.data,left:Math.round((1200-greeting.info.width)/2),top:155},
        {input:recipient.data,left:Math.round((1200-recipient.info.width)/2),top:recipientTop}
      ]).jpeg({quality:90,mozjpeg:true}).toBuffer();
    })();
    previews.set(name,job);
    if (previews.size > 16) previews.delete(previews.keys().next().value);
    try { return await job; }
    catch (error) { previews.delete(name); throw error; }
  }
  async function generate(values) {
    if (!Array.isArray(values) || !values.length || values.length > 25) throw Object.assign(new Error('Mỗi lượt xuất từ 1 đến 25 người nhận.'),{status:400});
    const names = [...new Set(values.map(guestName))];
    const domain = (await readFile(join(root,'CNAME'),'utf8')).trim();
    if (!/^[a-z0-9.-]+$/i.test(domain) || !domain.includes('.')) throw new Error('CNAME chưa có tên miền hợp lệ để tạo link gửi khách.');
    const result = [];
    for (const name of names) {
      const id = randomUUID().replaceAll('-','');
      const folder = join(outputRoot,'moi',id);
      const url = `https://${domain}/moi/${id}/`;
      const imageUrl = url + 'preview.jpg';
      const target = '../../?' + new URLSearchParams({guest:name}).toString();
      // New paths per export prevent overwriting links already sent to guests.
      const jpeg = await preview(name);
      const html = `<!doctype html>
<html lang="vi"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Thiệp và Trang — Kính mời ${escape(name)}</title>
<meta property="og:type" content="website">
<meta property="og:title" content="Thiệp và Trang — Kính mời ${escape(name)}">
<meta property="og:description" content="Trân trọng kính mời bạn chung vui trong ngày thành hôn của chúng mình.">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${imageUrl}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Phong thư kính mời ${escape(name)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Thiệp và Trang — Kính mời ${escape(name)}">
<meta name="twitter:image" content="${imageUrl}">
<link rel="canonical" href="${url}">
<script>location.replace(new URL(${JSON.stringify(target)},location.href).href);</script>
<style>body{margin:0;background:#f0ede6;color:#293e32;text-align:center;font:18px/1.6 Georgia,serif}a{display:inline-block;margin:24px;padding:12px 24px;background:#293e32;color:#fff4dc}</style>
</head><body>
<noscript><a href="${escape(target)}">Mở thiệp cưới</a></noscript>
</body></html>\n`;
      await mkdir(folder,{recursive:true});
      await writeFile(join(folder,'preview.jpg'),jpeg);
      // Publish the HTML last, so its image always exists first.
      await writeFile(join(folder,'index.html.tmp'),html);
      await rename(join(folder,'index.html.tmp'),join(folder,'index.html'));
      result.push({name,url,localUrl:`/moi/${id}/`,imageUrl:`/moi/${id}/preview.jpg`});
    }
    return result;
  }
  return {preview,generate};
}
