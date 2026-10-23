import { normalizeGuestName, invitationLink } from './guest-name.js?v=1';

const form = document.querySelector('#guestForm');
const input = document.querySelector('#guestName');
const result = document.querySelector('#result');
const output = document.querySelector('#guestLink');
const status = document.querySelector('#status');
const copy = document.querySelector('#copyLink');

input.addEventListener('input', () => {
  input.setCustomValidity('');
  document.querySelector('#guestPreview').textContent = normalizeGuestName(input.value) || 'Anh/chị/bạn';
  result.hidden = true;
  copy.textContent = 'Sao chép link';
  status.textContent = '';
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = normalizeGuestName(input.value);
  if (!name) {
    input.setCustomValidity('Hãy nhập tên người nhận.');
    input.reportValidity();
    return;
  }
  input.value = name;
  output.value = invitationLink(name);
  document.querySelector('#openLink').href = output.value;
  result.hidden = false;
  status.textContent = 'Đã tạo link. Bạn có thể sao chép để gửi khách.';
});

copy.addEventListener('click', async () => {
  const link = output.value;
  copy.disabled = true;
  copy.textContent = 'Đang sao chép…';
  try {
    await navigator.clipboard.writeText(link);
    if (output.value === link && !result.hidden) {
      copy.textContent = 'Đã sao chép';
      status.textContent = 'Đã sao chép link mời.';
    }
  } catch {
    output.focus();
    output.select();
    copy.textContent = 'Sao chép link';
    status.textContent = 'Trình duyệt không cho sao chép tự động. Hãy sao chép link đã chọn trong ô phía trên.';
  } finally {
    copy.disabled = false;
    if (result.hidden) copy.textContent = 'Sao chép link';
  }
});
