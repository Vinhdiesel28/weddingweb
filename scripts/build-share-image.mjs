import sharp from 'sharp';

// Fit the existing closed envelope inside a standard link-preview canvas.
// Leave safe space around every edge so social crops never cut off the flap.
const envelope = await sharp('assets/webp/envelope-closed.webp')
  .resize({ width:690, height:515, fit:'inside' }).toBuffer();
const dimensions = await sharp(envelope).metadata();
await sharp({ create:{ width:1200, height:630, channels:3, background:'#f0ede6' } })
  .composite([{ input:envelope, left:Math.round((1200 - dimensions.width) / 2), top:Math.round((630 - dimensions.height) / 2) }])
  .jpeg({ quality:92, mozjpeg:true }).toFile('assets/invitation-share-v1.jpg');
