const form = document.querySelector('#onlineForm');
const guest = document.querySelector('#guest');
const result = document.querySelector('#result');
const output = document.querySelector('#guestLink');
const status = document.querySelector('#status');
const reception = document.querySelector('#tiec');

function guestName() {
  return guest.value.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 80);
}

function updatePreview() {
  document.querySelector('#previewGuest').textContent = guestName() || 'Anh/chị/bạn';
  document.querySelector('#previewReception').textContent = reception.selectedOptions[0].textContent;
  document.querySelector('#previewAddress').textContent = reception.value === 'nha-gai-15'
    ? 'Nhà đa năng nhà thờ giáo xứ Tân Độ, Phượng Dực, Hà Nội'
    : 'Số 115, Đường Làng Tân Độ, Phượng Dực, Hà Nội';
}

updatePreview();

form.addEventListener('input', () => {
  guest.setCustomValidity('');
  result.hidden = true;
  status.textContent = '';
  updatePreview();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = guestName();
  if (!name) {
    guest.setCustomValidity('Hãy nhập tên người nhận.');
    guest.reportValidity();
    return;
  }

  const url = new URL('https://thuongiu.com/');
  url.searchParams.set('guest', name);
  if (reception.value !== 'nha-trai-14') url.searchParams.set('tiec', reception.value);
  output.value = url.href;
  document.querySelector('#openLink').href = url.href;
  result.hidden = false;
  status.textContent = 'Đã tạo link mời.';
});

document.querySelector('#copyLink').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = 'Đã sao chép link.';
  } catch {
    output.focus();
    output.select();
    status.textContent = 'Hãy sao chép link đã chọn.';
  }
});
