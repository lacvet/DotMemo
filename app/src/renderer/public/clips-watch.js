// 클립보드 모음의 숨은 창. 바뀌었다는 말만 한다. 알림에는 내용이 없고, 여기서는 읽지 않는다.
// 시험(#test)에서는 진짜 클립보드의 알림을 듣지 않고, 시험이 이 창에 보낸 것만 듣는다
;(location.hash === '#test' ? window : navigator.clipboard).addEventListener('clipboardchange', () => console.log('changed'))
