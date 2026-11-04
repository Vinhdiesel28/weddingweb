const event = new URLSearchParams(location.search).get('tiec');
if (event === null || event === 'nha-trai-14' || event === 'nha-trai-15' || event === 'nha-gai-15') {
  const gift = document.querySelector('#saturdayGift');
  const qr = gift.querySelector('[data-gift-src]');
  if (event === 'nha-gai-15') {
    qr.width = 282;
    qr.height = 315;
    qr.src = 'assets/wedding-qr-bride.png';
  } else {
    qr.src = qr.dataset.giftSrc;
  }
  gift.hidden = false;
}
if (event === 'nha-trai-15' || event === 'nha-gai-15') {
  document.querySelector('.hero-details span').textContent = '15 . 11 . 2026';
  const reception = document.querySelector('.inv-reception');
  reception.querySelector('.inv-kicker').textContent = 'Tiệc cưới · Chủ Nhật';
  reception.querySelector('.royal-time').textContent = '12:00';
  reception.querySelector('.royal-date').textContent = '15/11/2026';
  reception.querySelector('.inv-lunar').textContent = 'Chủ Nhật nhằm ngày 7 tháng 10 năm Bính Ngọ';

  if (event === 'nha-gai-15') {
    const address = 'Nhà đa năng nhà thờ giáo xứ Tân Độ, Phượng Dực, Hà Nội';
    reception.querySelector('address').textContent = address;
    const map = reception.querySelector('#openMap');
    const params = new URLSearchParams({ api: '1', query: address });
    map.href = 'https://www.google.com/maps/search/?' + params;
    map.setAttribute('aria-label', 'Mở Google Maps đến ' + address);
  }
}
