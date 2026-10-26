const $ = id => document.getElementById(id);
const entries = [];
let imageUrl;
let working = false;
function message(text) { $('status').textContent = text; }
async function run(preview) {
  if (working || !$('onlineForm').reportValidity()) return;
  const names = [...new Set($('names').value.split(/\r?\n/).map(name => name.trim().normalize('NFC')).filter(Boolean))];
  if (!names.length || names.length > 25 || names.some(name => name.length > 80)) return message('Nhập 1–25 tên, mỗi tên tối đa 80 ký tự.');
  working = true; $('preview').disabled = $('publish').disabled = true;
  message(preview ? 'Đang tạo ảnh xem trước…' : 'Đang tạo ảnh và ghi lên GitHub. Vui lòng giữ trang mở…');
  try {
    const response = await fetch('/api/publish-invitations',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${$('password').value}`},body:JSON.stringify({names,preview})});
    if (!response.ok) throw new Error((await response.json()).error || 'Không xuất bản được.');
    if (preview) {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = URL.createObjectURL(await response.blob());
      $('previewImage').src = imageUrl; $('previewFigure').hidden = false;
      message('Ảnh xem trước, chưa ghi lên GitHub.'); return;
    }
    const data = await response.json(); entries.push(...data.invitations);
    $('results').hidden = false; $('deployment').href = data.deploymentUrl;
    for (const entry of data.invitations) {
      const item = document.createElement('li');
      const label = document.createElement('p'); label.textContent = entry.name;
      const link = document.createElement('a'); link.textContent = entry.url; link.href = entry.url; link.target = '_blank'; link.rel = 'noopener';
      const copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Sao chép';
      copy.onclick = async () => { try { await navigator.clipboard.writeText(entry.url); message('Đã sao chép. Chờ triển khai xong trước khi gửi.'); } catch { message(`Sao chép thủ công: ${entry.url}`); } };
      item.append(label,link,copy); $('list').append(item);
    }
    message(`Đã push ${data.invitations.length} thiệp (${Math.round(data.bytes/1024)} KB), commit ${data.commit.slice(0,7)}. Chờ Pages triển khai; tải CSV để giữ link.`);
  } catch (error) { message(`${error.message} Nếu mất kết nối khi xuất bản, kiểm tra GitHub trước khi bấm lại để tránh tạo trùng.`); }
  finally { working = false; $('preview').disabled = $('publish').disabled = false; }
}
$('preview').onclick = () => run(true);
$('onlineForm').onsubmit = event => { event.preventDefault(); run(false); };
$('csv').onclick = () => {
  const cell = value => '"'+String(value).replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"';
  const content = '\uFEFF'+[['Người nhận','Link'],...entries.map(entry => [entry.name,entry.url])].map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = 'link-moi.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
};
