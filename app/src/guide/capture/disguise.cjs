/**
 * 설명서 화면을 찍을 때 메인 프로세스에 먼저 읽히는 파일. 앱에는 들어가지 않는다.
 * 날짜를 고정하고, 이 컴퓨터의 이름, 사용자, 실제 경로가 화면에 나가지 않게 바꾼다.
 * GUIDE_LOOK: { now, computer, dirs: [[실제, 보일 경로]], status }
 */
const os = require('node:os')
const sqlite = require('node:sqlite')
const { syncBuiltinESMExports } = require('node:module')
const look = JSON.parse(process.env.GUIDE_LOOK)

const Real = Date
// 시계는 정한 때에서 아주 천천히 간다. 분이 넘어가 화면이 달라지는 일이 없고, 고친 차례는 남는다
const from = Real.now()
let start = new Real(look.now).getTime()
const now = () => start + Math.floor((Real.now() - from) / 50)
/** 처음 자료를 넣을 때 기록마다 그날에 적은 것처럼 보이게 한다(setup.ts) */
globalThis.guideClock = (at) => { start = new Real(at).getTime() - Math.floor((Real.now() - from) / 50) }
class Fixed extends Real {
  constructor(...a) { if (a.length) super(...a); else super(now()) }
  static now() { return now() }
}
globalThis.Date = Fixed

os.hostname = () => look.computer
os.userInfo = () => ({ username: '사용자', uid: -1, gid: -1, shell: null, homedir: os.homedir() })

// 기록을 고친 때는 SQLite가 적는다. 같은 시계를 보게 한다
const Database = sqlite.DatabaseSync
sqlite.DatabaseSync = class extends Database {
  constructor(...a) {
    super(...a)
    if (!a[1]?.readOnly) this.function('strftime', { varargs: true }, () => new Fixed(now()).toISOString())
  }
}
syncBuiltinESMExports()

// ── 화면과 주고받는 값의 경로 ──
const swap = (s, back) => {
  for (const [real, shown] of look.dirs) {
    const [a, b] = back ? [shown, real] : [real, shown]
    if (!s.includes(a)) continue
    s = s.split(a).map((part, i) => {
      if (!i) return part
      const tail = /^[^\s"'`<>|*?]*/.exec(part)[0]
      return b + (back ? tail.replaceAll('\\', '/') : tail.replaceAll('/', '\\')) + part.slice(tail.length)
    }).join('')
  }
  return s
}
/** 백업은 다른 스레드가 실제 시각으로 적는다. 앱을 켠 뒤의 시각이면 화면의 시계로 옮긴다 */
const moment = (s) => {
  const at = Real.parse(s)
  return at > from - 60_000 && at <= Real.now() ? new Real(start + (at - from) / 50).toISOString() : s
}
const walk = (v, back) => {
  if (v === 'darwin' && !back) return 'win32'
  if (typeof v === 'string' && !back && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v)) return moment(v)
  if (typeof v === 'string') return v.startsWith('snotion-file:') ? v : swap(v, back)
  if (Array.isArray(v)) return v.map((x) => walk(x, back))
  // SQLite가 주는 행은 원형이 없다
  const plain = v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v))
  if (plain) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, back)]))
  return v
}
const { ipcMain, app, clipboard, protocol } = require('electron')
// 화면은 다른 출처의 영상을 그림으로 옮기지 못한다. 설명서를 찍을 때만 읽을 수 있게 한다(stage.ts, tape.ts)
const register = protocol.registerSchemesAsPrivileged.bind(protocol)
protocol.registerSchemesAsPrivileged = (list) => register(list.map((x) => ({ ...x, privileges: { ...x.privileges, corsEnabled: true } })))
const serve = protocol.handle.bind(protocol)
protocol.handle = (scheme, fn) => serve(scheme, async (req) => {
  const { body, status, statusText, headers } = await fn(req)
  return new Response(body, { status, statusText, headers: { ...Object.fromEntries(headers), 'access-control-allow-origin': '*' } })
})
// ‘복사’를 눌러도 쓰고 있는 사람의 클립보드를 바꾸지 않는다
clipboard.write = async () => {}
clipboard.writeText = async () => {}
const handle = ipcMain.handle.bind(ipcMain)
ipcMain.handle = (channel, fn) => handle(channel, async (e, ns, method, args) => {
  const r = walk(await fn(e, ns, method, walk(args, true)), false)
  if (ns === 'app' && method === 'status' && r.ok) Object.assign(r.value, look.status)
  return r
})
app.on('web-contents-created', (_e, wc) => {
  const send = wc.send.bind(wc)
  wc.send = (channel, ...a) => send(channel, ...a.map((x) => walk(x, false)))
})
