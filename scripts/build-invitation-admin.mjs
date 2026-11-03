import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('online-admin-dist',{recursive:true});
for (const [source,target] of [['quan-ly-link.html','index.html'],['online-invitations.js','online-invitations.js'],['guest-name.js','guest-name.js'],['tao-link.css','tao-link.css'],['tokens.css','tokens.css']]) {
  await copyFile(source,`online-admin-dist/${target}`);
}
