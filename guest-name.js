export function normalizeGuestName(value) {
  return String(value ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function invitationLink(name, base = location.href) {
  const url = new URL('./', base);
  url.searchParams.set('guest', normalizeGuestName(name));
  return url.href;
}

if (typeof document !== 'undefined') {
  const name = normalizeGuestName(new URLSearchParams(location.search).get('guest'));
  if (name) document.querySelectorAll('[data-guest-name]').forEach(element => { element.textContent = name; });
}
