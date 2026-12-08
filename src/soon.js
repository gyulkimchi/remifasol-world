// 아직 준비 중인 기능을 눌렀을 때 화면 아래에 잠깐 뜨는 안내
export function soon(text = '아직 준비 중인 기능이에요') {
  document.querySelector('.soon-toast')?.remove()
  const el = document.createElement('div')
  el.className = 'soon-toast'
  el.setAttribute('role', 'status')
  el.textContent = text
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 1900)
}
