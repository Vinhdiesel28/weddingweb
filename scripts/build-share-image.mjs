import sharp from 'sharp';

// Standard social preview. Contain preserves the complete supplied composition.
await sharp('assets/invitation-share-source.png')
  .flatten({ background:'#f0ede6' })
  .resize(1200, 630, { fit:'contain', background:'#f0ede6' })
  .jpeg({ quality:92, mozjpeg:true }).toFile('assets/invitation-share-v2.jpg');
