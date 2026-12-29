// SNOTION_TEST_SCREEN="x,y": 시험 창을 그 점이 있는 화면에만 띄운다. 다른 화면을 쓰고 있을 때 가리지 않는다. 시험에서만 쓰고 앱에는 들어가지 않는다
// 임시 폴더의 snotion-test-screen 파일에 "x,y"를 적으면 그것을 따른다. 돌고 있는 시험도 다음 창부터 옮겨 간다
const { readFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { BrowserWindow, screen } = require('electron')
function spot() {
  try { return readFileSync(join(tmpdir(), 'snotion-test-screen'), 'utf8') } catch { return process.env.SNOTION_TEST_SCREEN }
}
const [x, y] = spot().split(',').map(Number)
const inside = (a, b) => b.x + b.width / 2 >= a.x && b.x + b.width / 2 < a.x + a.width && b.y + b.height / 2 >= a.y && b.y + b.height / 2 < a.y + a.height
function move(win) {
  const b = win.getBounds()
  const to = screen.getDisplayNearestPoint({ x, y }).workArea
  if (inside(to, b)) return
  const from = screen.getDisplayMatching(b).workArea
  const at = (p, size, start, room) => start + Math.max(0, Math.min(p, room - size))
  set.call(win, { ...b, x: at(b.x - from.x, b.width, to.x, to.width), y: at(b.y - from.y, b.height, to.y, to.height) })
}
const proto = BrowserWindow.prototype
const set = proto.setBounds
for (const name of ['show', 'showInactive']) {
  const run = proto[name]
  // 화면이 하나뿐이면 진짜 마우스가 시험 창 위에 있을 수 있다. 받지 않게 해 시험이 흔들리지 않고 누르기도 가리지 않는다. 시험의 입력은 그대로 들어간다
  proto[name] = function () { move(this); this.setIgnoreMouseEvents(true); return run.call(this) }
}
proto.setBounds = function (...a) { set.apply(this, a); if (this.isVisible()) move(this) }
