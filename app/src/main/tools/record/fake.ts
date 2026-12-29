/** 시험용 화면. 진짜 화면과 마이크를 읽지 않고, 운영체제의 권한도 건드리지 않는다. SNOTION_E2E=1일 때만 쓴다 */
import { app, type BrowserWindow, nativeImage, type Point, type Rectangle, screen } from 'electron'
import type { Monitor } from '../common/screens'
import type { RecordAdapter } from './adapter'

export interface FakeRecording {
  granted: boolean
  /** 권한 창에서 허락할지 */
  allow: boolean
  asked: number
  settings: string[]
  monitors: Rectangle[]
  /** 첫 모니터의 왼쪽 위에서 잰 커서의 자리 */
  cursor: Point
  windows: { id: string; name: string }[]
  /** 대신 찍을 화면. 앱의 창이라 권한이 필요 없다 */
  stand: (() => BrowserWindow | null) | null
  /** 남은 자리(바이트). null이면 진짜 값 */
  room: number | null
  unseen: boolean
}

export function fake(): RecordAdapter & { room(): number | null } {
  const place = globalThis as { __snotionRecording?: Partial<FakeRecording> }
  const s: FakeRecording = {
    granted: true, allow: false, asked: 0, settings: [], cursor: { x: 300, y: 200 }, stand: null, room: null, unseen: true,
    monitors: [{ x: 0, y: 0, width: 960, height: 600 }],
    windows: [{ id: 'window:1:0', name: '주간 보고.xlsx' }, { id: 'window:2:0', name: '사내 게시판' }],
    // 시험이 도구를 부르기 전에 정해 둔 것
    ...place.__snotionRecording
  }
  place.__snotionRecording = s
  /** 시험 창을 두는 화면. 정하지 않았으면 주 화면 */
  const base = (): Rectangle => {
    const at = process.env['SNOTION_TEST_SCREEN']?.split(',').map(Number)
    return (at ? screen.getDisplayNearestPoint({ x: at[0]!, y: at[1]! }) : screen.getPrimaryDisplay()).workArea
  }
  const monitors = (): Monitor[] => s.monitors.map((m, i) => {
    const b = base()
    const at = { ...m, x: b.x + m.x, y: b.y + m.y }
    return { id: String(i), bounds: at, workArea: at, width: m.width, height: m.height }
  })
  return {
    granted: () => s.granted,
    async askScreen() {
      s.asked++
      s.granted = s.allow
      return s.granted
    },
    // 가짜 마이크를 끼운 시험에서만 연다. 진짜 마이크는 켜지지 않는다
    askMic: async () => app.commandLine.hasSwitch('use-fake-device-for-media-stream'),
    async openSettings(what) { s.settings.push(what) },
    monitors,
    cursor: () => {
      const { x, y } = base()
      return { x: x + s.cursor.x, y: y + s.cursor.y }
    },
    async windows() {
      const picture = nativeImage.createFromBitmap(Buffer.alloc(160 * 100 * 4, 200), { width: 160, height: 100 }).toDataURL()
      return s.windows.map((w) => ({ ...w, picture, icon: null }))
    },
    async source(target) {
      if (target.type === 'window' && !s.windows.some((w) => w.id === target.id)) return null
      return s.stand?.()?.webContents.mainFrame ?? null
    },
    soundOk: true,
    get unseen() { return s.unseen },
    room: () => s.room
  }
}
