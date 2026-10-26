import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInvitationGenerator } from '../invitation-generator.js';

const digest = value => createHash('sha256').update(value).digest();
export default async function handler(req, res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') return res.status(405).json({error:'Chỉ hỗ trợ POST.'});
  const password = process.env.INVITATION_ADMIN_PASSWORD;
  if (!password || password.length < 24 || !process.env.INVITATION_GITHUB_TOKEN) return res.status(503).json({error:'Cần cấu hình mật khẩu ít nhất 24 ký tự và GitHub token trên Vercel.'});
  const supplied = String(req.headers.authorization || '').replace(/^Bearer /,'');
  if (!timingSafeEqual(digest(supplied),digest(password))) return res.status(401).json({error:'Mật khẩu không đúng.'});
  // Browser requests must originate on this admin deployment. No cross-origin API access.
  if (req.headers.origin && req.headers.origin !== `https://${req.headers.host}`) return res.status(403).json({error:'Nguồn truy cập không hợp lệ.'});
  let directory;
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!Array.isArray(body?.names) || !body.names.length || body.names.length > 25) return res.status(400).json({error:'Mỗi lần xuất bản từ 1 đến 25 tên.'});
    directory = await mkdtemp(join(tmpdir(),'wedding-invites-'));
    const generator = createInvitationGenerator(process.cwd(),directory);
    if (body.preview === true) {
      const image = await generator.preview(body.names[0]);
      res.setHeader('Content-Type','image/jpeg');
      return res.status(200).send(image);
    }
    const entries = await generator.generate(body.names);
    const repository = process.env.INVITATION_GITHUB_REPO || 'Vinhdiesel28/weddingweb';
    const branch = process.env.INVITATION_GITHUB_BRANCH || 'main';
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Cấu hình repository không hợp lệ.');
    const github = async (path, method = 'GET', body) => {
      const response = await fetch(`https://api.github.com/repos/${repository}${path}`,{
        method, headers:{Authorization:`Bearer ${process.env.INVITATION_GITHUB_TOKEN}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},
        ...(body ? {body:JSON.stringify(body)} : {}), signal:AbortSignal.timeout(20000)
      });
      if (!response.ok) throw Object.assign(new Error(`GitHub trả mã ${response.status}. Kiểm tra quyền Contents: Read and write, nhánh và giới hạn API.`),{githubStatus:response.status});
      return response.json();
    };
    const treeEntries = [];
    let bytes = 0;
    for (const entry of entries) {
      const folder = entry.localUrl.slice(1);
      for (const filename of ['preview.jpg','index.html']) {
        const content = await readFile(join(directory,folder,filename));
        bytes += content.length;
        const blob = await github('/git/blobs','POST',{content:content.toString('base64'),encoding:'base64'});
        treeEntries.push({path:folder+filename,mode:'100644',type:'blob',sha:blob.sha});
      }
    }
    // One commit for the complete batch; never force-push or replace existing files.
    for (let attempt = 0; attempt < 3; attempt++) {
      const ref = await github(`/git/ref/heads/${encodeURIComponent(branch)}`);
      const parent = await github(`/git/commits/${ref.object.sha}`);
      const tree = await github('/git/trees','POST',{base_tree:parent.tree.sha,tree:treeEntries});
      const commit = await github('/git/commits','POST',{message:`Publish ${entries.length} personalized invitations`,tree:tree.sha,parents:[ref.object.sha]});
      try {
        await github(`/git/refs/heads/${encodeURIComponent(branch)}`,'PATCH',{sha:commit.sha,force:false});
        return res.status(201).json({invitations:entries,commit:commit.sha,bytes,deploymentUrl:`https://github.com/${repository}/actions`,message:'Đã ghi lên GitHub. Chờ Pages triển khai trước khi gửi link.'});
      } catch (error) {
        if (![409,422].includes(error.githubStatus) || attempt === 2) throw error;
      }
    }
  } catch (error) {
    return res.status(error.status || 500).json({error:error.githubStatus ? error.message : error.status ? error.message : 'Không xuất bản được. Kiểm tra cấu hình và log Vercel trước khi thử lại.'});
  } finally {
    if (directory) await rm(directory,{recursive:true,force:true});
  }
}
