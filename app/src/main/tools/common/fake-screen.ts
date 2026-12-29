/** 시험용 화면. 진짜 화면을 읽지 않고, 운영체제의 권한도 건드리지 않는다. SNOTION_E2E=1일 때만 쓴다 */
import { nativeImage, screen, type Rectangle } from 'electron'
import type { RawPicture } from '../../../shared/tools/raw'
import { patternAt } from './pattern'
import type { Monitor, ScreenReader } from './screens'

export interface FakeMonitors {
  granted: boolean
  /** 권한 창에서 허락할지 */
  allow: boolean
  /** 모니터마다 자리와 배율. 자리는 시험 화면의 왼쪽 위에서 잰다 */
  monitors: { bounds: Rectangle; scale: number }[]
  /** 커서가 있는 모니터와 그 그림의 점 */
  current: number
  cursor: { x: number; y: number }
  /** 그릴 그림. 없으면 점마다 색이 다른 무늬 */
  picture: string | null
  /** 캡처 방지로 검게 나온 것을 흉내 낸다 */
  black: boolean
  fail: string | null
  asked: number
  settings: number
}

export function pattern(width: number, height: number, n: number): RawPicture {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const [r, g, b] = patternAt(x, y, n)
      data[i] = b
      data[i + 1] = g
      data[i + 2] = r
      data[i + 3] = 255
    }
  }
  return { data, width, height }
}
function load(file: string, width: number, height: number): RawPicture {
  const image = nativeImage.createFromPath(file).resize({ width, height, quality: 'best' })
  return { data: new Uint8Array(image.toBitmap()), width, height }
}
function black(width: number, height: number): RawPicture {
  const data = new Uint8Array(width * height * 4)
  for (let i = 3; i < data.length; i += 4) data[i] = 255
  return { data, width, height }
}

/** 시험이 바꾸는 값. 도구마다 따로 읽어도 같은 것을 본다. 시험이 도구를 부르기 전에 정해 둔 것은 그대로 둔다 */
export function screenState<T extends object>(more: T): FakeMonitors & T {
  const place = globalThis as { __snotionScreen?: object }
  const first: FakeMonitors = {
    granted: true, allow: false, current: 0, cursor: { x: 200, y: 150 }, picture: null, black: false, fail: null, asked: 0, settings: 0,
    monitors: [{ bounds: { x: 0, y: 0, width: 640, height: 400 }, scale: 1 }, { bounds: { x: 660, y: 0, width: 480, height: 300 }, scale: 1.5 }]
  }
  place.__snotionScreen ??= {}
  return Object.assign(place.__snotionScreen, { ...first, ...more, ...place.__snotionScreen })
}
/** 시험 창을 두는 화면. 정하지 않았으면 주 화면 */
const base = (): Rectangle => {
  const at = process.env['SNOTION_TEST_SCREEN']?.split(',').map(Number)
  return (at ? screen.getDisplayNearestPoint({ x: at[0]!, y: at[1]! }) : screen.getPrimaryDisplay()).workArea
}
export const fakeReader = (s: FakeMonitors): ScreenReader => ({
  granted: () => s.granted,
  async ask() {
    s.asked++
    s.granted = s.allow
    return s.granted
  },
  async openSettings() { s.settings++ },
  monitors: (): Monitor[] => s.monitors.map(({ bounds, scale }, i) => {
    const b = base()
    const at = { ...bounds, x: b.x + bounds.x, y: b.y + bounds.y }
    return { id: String(i), bounds: at, workArea: at, width: Math.round(bounds.width * scale), height: Math.round(bounds.height * scale) }
  }),
  cursor: () => ({ monitor: String(s.current), ...s.cursor }),
  async grab(list, got) {
    if (s.fail) throw new Error(s.fail)
    for (const m of list) {
      got(m.id, s.black ? black(m.width, m.height) : s.picture ? load(s.picture, m.width, m.height) : pattern(m.width, m.height, Number(m.id)))
    }
  }
})
