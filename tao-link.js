import { normalizeGuestName, invitationLink } from './guest-name.js?v=1';

const $ = selector => document.querySelector(selector);
const form = $('#guestForm');
const input = $('#guestName');
const result = $('#result');
const output = $('#guestLink');
const status = $('#status');
const copy = $('#copyLink');
const previewButton = $('#previewEnvelope');
const submitButton = $('#createInvitation');
const bulkButton = $('#generateBulk');
const local = ['127.0.0.1','localhost'].includes(location.hostname);
const generated = [];
let token = '';
let busy = false;
let previewObjectUrl = '';

function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle('is-error',error);
}
function lock(value) {
  busy = value;
  for (const button of [submitButton,previewButton,bulkButton]) button.disabled = value;
  input.disabled = value;
  $('#guestNames').disabled = value;
}
async function api(path, data, image = false) {
  if (!token) throw new Error('Chưa kết nối server local mới. Hãy dừng server cũ, chạy lại npm run start và tải lại trang.');
  const response = await fetch(path,{
    method:'POST',headers:{'Content-Type':'application/json','X-Album-Token':token},body:JSON.stringify(data)
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Không tạo được thiệp. Kiểm tra terminal rồi thử lại.');
  }
  return image ? response.blob() : response.json();
}
function showImage(src) {
  if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = ''; }
  $('#envelopeImage').src = src;
  $('#envelopePreview').hidden = false;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); message(local ? 'Đã sao chép link. Link cá nhân mới xuất cần được push trước khi gửi khách.' : 'Đã sao chép link mời.'); }
  catch { output.value = text; result.hidden = false; output.focus(); output.select(); message('Trình duyệt chặn sao chép tự động. Hãy sao chép link đã chọn.'); }
}
function addResults(entries) {
  generated.push(...entries);
  $('#generatedInvitations').hidden = false;
  for (const entry of entries) {
    const row = document.createElement('li');
    const name = document.createElement('strong'); name.textContent = entry.name;
    const link = document.createElement('a'); link.href = entry.localUrl; link.target = '_blank'; link.rel = 'noopener'; link.textContent = entry.url;
    link.setAttribute('aria-label',`Mở bản local cho ${entry.name}`);
    const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Sao chép link gửi khách';
    button.addEventListener('click',() => copyText(entry.url));
    row.append(name,link,button); $('#invitationList').append(row);
  }
}
input.addEventListener('input',() => {
  input.setCustomValidity('');
  $('#guestPreview').textContent = normalizeGuestName(input.value) || 'Anh/chị/bạn';
  result.hidden = true;
  $('#envelopePreview').hidden = true;
  copy.textContent = 'Sao chép link';
});
function nameFromInput() {
  const name = normalizeGuestName(input.value);
  if (!name) { input.setCustomValidity('Hãy nhập tên người nhận.'); input.reportValidity(); return ''; }
  return name;
}
previewButton.addEventListener('click',async () => {
  const name = nameFromInput();
  if (!name || busy) return;
  lock(true); message('Đang ghép tên lên phong thư…');
  try {
    const blob = await api('/api/admin/invitation-preview',{name},true);
    showImage(URL.createObjectURL(blob));
    previewObjectUrl = $('#envelopeImage').src;
    message('Đây là ảnh xem trước. Chưa xuất file hay tạo link mới.');
  } catch (error) { message(error.message,true); }
  finally { lock(false); }
});
form.addEventListener('submit',async event => {
  event.preventDefault();
  const name = nameFromInput();
  if (!name || busy) return;
  input.value = name;
  if (!local) {
    output.value = invitationLink(name);
    $('#openLink').href = output.value;
    result.hidden = false;
    message('Đây là link đổi tên bên trong thiệp, chưa có ảnh xem trước riêng. Muốn tạo phong thư có tên, hãy dùng trang này trên localhost.');
    return;
  }
  lock(true); message('Đang xuất ảnh phong thư và link riêng…');
  try {
    const data = await api('/api/admin/invitations',{names:[name]});
    const entry = data.invitations[0];
    addResults(data.invitations);
    output.value = entry.url;
    $('#openLink').href = entry.localUrl;
    $('#openLink').textContent = 'Mở thiệp local';
    result.hidden = false;
    showImage(entry.imageUrl);
    message('Đã xuất file trong thư mục moi. Chưa push GitHub; link gửi khách chỉ hoạt động sau khi push và triển khai xong.');
  } catch (error) { message(error.message,true); }
  finally { lock(false); }
});
copy.addEventListener('click',() => copyText(output.value));
bulkButton.addEventListener('click',async () => {
  if (busy) return;
  const lines = $('#guestNames').value.split(/\r?\n/).map(text => text.trim()).filter(Boolean);
  if (!lines.length || lines.length > 200 || lines.some(line => line.length > 80)) {
    message('Nhập 1–200 dòng, mỗi người nhận tối đa 80 ký tự.',true); return;
  }
  const names = [...new Set(lines.map(normalizeGuestName).filter(Boolean))];
  if (!names.length) { message('Hãy nhập tên người nhận.',true); return; }
  lock(true);
  const progress = $('#invitationProgress'); progress.hidden = false; progress.max = names.length; progress.value = 0;
  let completed = 0;
  try {
    for (let i = 0; i < names.length; i += 5) {
      message(`Đang xuất ${completed}/${names.length} thiệp cá nhân…`);
      const data = await api('/api/admin/invitations',{names:names.slice(i,i + 5)});
      addResults(data.invitations);
      completed += data.invitations.length;
      progress.value = completed;
    }
    message(`Đã xuất ${completed} link và ảnh phong thư. Tải bảng CSV để giữ danh sách, rồi push thư mục moi trước khi gửi khách.`);
  } catch (error) { message(`Đã xuất ${completed} thiệp. ${error.message} Các link đã tạo vẫn nằm trong danh sách phía dưới.`,true); }
  finally { lock(false); }
});
$('#downloadLinks').addEventListener('click',() => {
  const cell = value => '"' + String(value).replace(/^[=+\-@]/,"'$&").replaceAll('"','""') + '"';
  const csv = '\uFEFF' + [['Người nhận','Link gửi khách'],...generated.map(entry => [entry.name,entry.url])].map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = 'danh-sach-link-moi.csv'; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
if (local) {
  $('#localNotice').hidden = false; $('#bulkInvitations').hidden = false; previewButton.hidden = false;
  submitButton.textContent = 'Xuất link kèm ảnh có tên';
  fetch('/api/admin/session').then(async response => {
    if (!response.ok) throw new Error('Không kết nối được phiên local.');
    const data = await response.json(); token = data.token;
    if (!token) throw new Error('Server chưa hỗ trợ tạo thiệp cá nhân.');
    message('Sẵn sàng tạo phong thư có tên. Nhập tên rồi xem ảnh trước khi xuất link.');
  }).catch(() => message('Hãy dừng server cũ, chạy lại npm run start rồi tải lại trang này để dùng chức năng tạo ảnh.',true));
}
