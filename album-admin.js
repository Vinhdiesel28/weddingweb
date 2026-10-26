const $ = selector => document.querySelector(selector);
const input = $('#albumFiles');
const queue = $('#photoQueue');
const status = $('#adminStatus');
const processButton = $('#processAlbum');
const previewButton = $('#previewAlbum');
const publishButton = $('#publishAlbum');
const progress = $('#uploadProgress');
let token = '';
let items = [];
let draftId = '';
let busy = false;
let published = false;
let draggedId = '';

function message(text, error = false) { status.textContent = text; status.classList.toggle('is-error',error); }
function controls() {
  input.disabled = busy;
  processButton.disabled = busy || !token || items.length < 8;
  const ready = draftId && items.length >= 8 && items.every(item => item.photo);
  previewButton.disabled = busy || !ready || published;
  publishButton.disabled = busy || !ready || published;
  queue.querySelectorAll('button').forEach(button => { button.disabled = busy; });
  $('#selectionCount').textContent = items.length < 8
    ? `${items.length} ảnh đã chọn. Chọn thêm ${8 - items.length} ảnh để đủ 8 ảnh và bật nút xử lý. Có thể chọn từng ảnh hoặc nhiều ảnh mỗi lần.`
    : `${items.length} ảnh đã chọn · 8 ảnh đầu hiển thị ngoài thiệp. Bấm chọn tệp để thêm ảnh, hoặc dùng ↑ ↓ để sắp thứ tự.`;
}
async function request(path, options = {}) {
  const response = await fetch(path,{...options,headers:{'X-Album-Token':token,...options.headers}});
  let data;
  try { data = await response.json(); }
  catch { throw new Error('Server chưa hỗ trợ quản trị album. Hãy dừng server cũ và chạy lại npm run start.'); }
  if (!response.ok) throw new Error(data.error || 'Không hoàn thành được thao tác.');
  return data;
}
async function session() {
  const data = await request('/api/admin/session');
  token = data.token;
  controls();
}
function move(from, to) {
  if (busy || from === to || from < 0 || to < 0 || to >= items.length) return;
  const [item] = items.splice(from,1);
  items.splice(to,0,item);
  render();
}
function render() {
  queue.replaceChildren();
  items.forEach((item,index) => {
    const row = document.createElement('li');
    row.draggable = !busy;
    const image = document.createElement('img');
    image.src = item.photo?.thumb || item.url;
    image.alt = item.file.name;
    image.loading = 'lazy';
    image.draggable = false;
    const caption = document.createElement('p');
    caption.textContent = `${index + 1}. ${item.file.name}${item.photo ? ' · Đã xử lý' : ''}`;
    const actions = document.createElement('div');
    actions.className = 'queue-controls';
    for (const [label, title, action] of [
      ['↑','Đưa ảnh lên trước',() => move(index,index - 1)],
      ['↓','Đưa ảnh xuống sau',() => move(index,index + 1)],
      ['×','Bỏ ảnh này khỏi bản nháp',() => { if (busy) return; URL.revokeObjectURL(item.url); items.splice(index,1); render(); }]
    ]) {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = label; button.setAttribute('aria-label',title);
      button.addEventListener('click',() => {
        action();
        queue.querySelectorAll('li')[Math.min(index,items.length - 1)]?.querySelector('button')?.focus();
      });
      actions.append(button);
    }
    row.addEventListener('dragstart',event => {
      if (busy) { event.preventDefault(); return; }
      draggedId = item.key;
      event.dataTransfer.setData('text/plain',item.key);
      row.classList.add('is-dragging');
    });
    row.addEventListener('dragend',() => row.classList.remove('is-dragging'));
    row.addEventListener('dragover',event => event.preventDefault());
    row.addEventListener('drop',event => { event.preventDefault(); move(items.findIndex(entry => entry.key === draggedId),items.indexOf(item)); });
    row.append(image,caption,actions);
    queue.append(row);
  });
  controls();
}
input.addEventListener('change',() => {
  if (busy) return;
  const files = [...input.files];
  input.value = ''; // Let choosing the same filename trigger change again.
  if (!files.length) return;
  let added = 0;
  let duplicate = 0;
  const errors = [];
  for (const file of files) {
    if (!/\.(jpe?g|png|webp|avif)$/i.test(file.name) || file.size > 16 * 1024 * 1024 || file.size === 0) {
      errors.push(`${file.name}: cần ảnh JPG, PNG, WebP hoặc AVIF, dung lượng 1 byte–16 MB.`);
      continue;
    }
    if (items.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) {
      duplicate++;
      continue;
    }
    if (items.length >= 60) { errors.push('Album đã đủ 60 ảnh. Hãy bỏ bớt ảnh trước khi thêm.'); break; }
    items.push({file,key:crypto.randomUUID(),url:URL.createObjectURL(file)});
    added++;
  }
  if (added && published) {
    draftId = '';
    published = false;
    items.forEach(item => { item.photo = null; });
  }
  progress.hidden = true;
  render();
  const next = items.length < 8
    ? `Chọn thêm ${8 - items.length} ảnh để đủ 8 ảnh trước khi xử lý.`
    : 'Sắp thứ tự rồi bấm “Xử lý ảnh thành WebP”. Album hiện tại chưa thay đổi.';
  message([`Đã thêm ${added} ảnh. Tổng: ${items.length} ảnh.`,duplicate ? `Bỏ qua ${duplicate} ảnh đã có trong danh sách.` : '',next,...errors].filter(Boolean).join('\n'),errors.length > 0);
});
$('#uploadForm').addEventListener('submit',async event => {
  event.preventDefault();
  if (busy || items.length < 8) return;
  busy = true; controls();
  progress.hidden = false; progress.max = items.length; progress.value = 0;
  try {
    if (!draftId || published) {
      draftId = (await request('/api/admin/drafts',{method:'POST'})).id;
      items.forEach(item => { item.photo = null; });
      published = false;
    }
    for (let i = 0; i < items.length; i++) {
      message(`Đang xử lý ảnh ${i + 1}/${items.length}: ${items[i].file.name}`);
      if (!items[i].photo) items[i].photo = await request(`/api/admin/drafts/${draftId}/photos?name=${encodeURIComponent(items[i].file.name)}`,{
        method:'POST',headers:{'Content-Type':'application/octet-stream'},body:items[i].file
      });
      progress.value = i + 1;
    }
    message('Bản nháp đã sẵn sàng. Xem thử và kiểm tra thứ tự trước khi áp dụng. Chưa thay album hiện tại.');
  } catch (error) { message(error.message + ' Các ảnh xử lý thành công được giữ lại; có thể bấm xử lý để thử tiếp.',true); }
  finally { busy = false; render(); }
});
async function saveOrder() {
  await request(`/api/admin/drafts/${draftId}/order`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:items.map(item => item.photo.id)})});
}
previewButton.addEventListener('click',async () => {
  if (busy) return;
  // Open synchronously so mobile browsers do not block the preview tab.
  const tab = window.open('about:blank','_blank');
  if (!tab) { message('Hãy cho phép mở tab mới để xem bản nháp.',true); return; }
  busy = true; controls();
  try {
    await saveOrder();
    const url = new URL('./',location.href);
    url.searchParams.set('albumDraft',draftId); url.searchParams.set('intro','1');
    tab.location.replace(url.href);
    tab.opener = null;
  } catch (error) { tab.close(); message(error.message,true); }
  finally { busy = false; controls(); }
});
publishButton.addEventListener('click',async () => {
  if (busy || !confirm(`Thay toàn bộ album bằng ${items.length} ảnh mới? Sau khi áp dụng thành công, ảnh cũ trong thư mục album sẽ bị xóa, không sao lưu và không thể khôi phục từ trang này. Chưa push GitHub.`)) return;
  busy = true; controls();
  try {
    await saveOrder();
    const result = await request(`/api/admin/drafts/${draftId}/publish`,{method:'POST'});
    published = true;
    await session();
    message(result.warnings?.length
      ? 'Album mới đã áp dụng, nhưng một số file cũ đang bị khóa nên chưa xóa hết: ' + result.warnings.join(', ') + '. Chưa push GitHub.'
      : 'Đã thay album local và xóa ảnh album cũ. Không tạo bản sao lưu. Tải lại thiệp để xem; cần commit và push để cập nhật web thật.',Boolean(result.warnings?.length));
  } catch (error) { message(error.message,true); }
  finally { busy = false; controls(); }
});
if (!['localhost','127.0.0.1'].includes(location.hostname)) message('Trang này chỉ dùng local. Chạy npm run start trên máy rồi mở địa chỉ quản trị được in trong terminal.',true);
else session().then(() => message('Sẵn sàng. Chọn ảnh để tạo bản nháp; album đang dùng sẽ không bị đổi trước khi bạn áp dụng.')).catch(error => message(error.message,true));
