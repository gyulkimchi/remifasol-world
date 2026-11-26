// 브라우저에 작은 메모를 저장해요 (예약에 붙는 선생님 정보, 영수증 목록)
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* 저장 못 해도 화면은 계속 작동 */ }
}

export const bookingMeta = {
  get: (bookingKey) => read('rw.bookingMeta', {})[bookingKey],
  set: (bookingKey, meta) => write('rw.bookingMeta', { ...read('rw.bookingMeta', {}), [bookingKey]: meta }),
}

export const receiptStore = {
  all: () => read('rw.receipts', []),
  add: (r) => { const list = [r, ...read('rw.receipts', [])]; write('rw.receipts', list); return list },
}
