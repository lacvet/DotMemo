/** 앱의 다리(window.snotion) 대신. 부품은 운영체제 이름만 읽고, '도구' 화면은 아래의 지어낸 자료를 읽는다. 다른 것보다 먼저 읽혀야 한다 */
import type { WorkItem, WorksApi } from '../../../src/shared/tools/works'

declare global { interface Window { log: [name: string, value: unknown][]; drawn: number } }
window.log = []
window.drawn = 0
const log = (name: string) => async (...a: unknown[]): Promise<void> => { window.log.push([name, a]) }

const ago = (min: number): string => new Date(Date.now() - min * 60_000).toISOString()
const work = (id: string, title: string, note: string | null, min: number, more: Partial<WorkItem> = {}): WorkItem =>
  ({ id, tool: id.split(':')[0]!, title, note, path: `C:\\그림\\DotMemo\\${title}`, lost: false, at: ago(min), entry: null, version: 1, ...more })
let list: WorkItem[] = [
  work('paint:draft', '창고 배치도', '레이어 4개', 3, { path: null }),
  work('capture:a', '화면 캡처 2026-12-25 141208.png', '1240 × 780', 26),
  work('video:demo', '새 양식 쓰는 법', '1분 42초', 95, { path: null }),
  work('record:b', '화면 녹화 2026-12-25 113015.mp4', '0분 48초', 190),
  work('capture:c', '화면 캡처 2026-12-24 180511.png', '860 × 1420', 1260),
  work('capture:d', '화면 캡처 2026-12-24 092133.png', '1920 × 1080', 1800, { lost: true }),
  ...Array.from({ length: 9 }, (_, i) => work(`capture:old${i}`, `화면 캡처 2026-12-2${i % 4} 10000${i}.png`, '1280 × 720', 4000 + i * 700))
]
/** 지어낸 화면 한 장 */
function draw(seed: number): string {
  const c = document.createElement('canvas')
  const [w, h] = seed % 5 === 4 ? [200, 330] : [320, 200]
  Object.assign(c, { width: w, height: h })
  const g = c.getContext('2d')!
  const hue = (seed * 67) % 360
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.fillStyle = `hsl(${hue} 45% 92%)`
  g.fillRect(0, 0, w, 22)
  g.fillRect(0, 22, 58, h)
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i ? '#e3e7ee' : `hsl(${hue} 60% 55%)`
    g.fillRect(72, 36 + i * 20, (w - 92) * (0.45 + ((seed * 7 + i * 5) % 10) / 20), i ? 7 : 10)
  }
  g.fillStyle = `hsl(${hue} 65% 62%)`
  for (let i = 0; i < 5; i++) g.fillRect(w - 110 + i * 18, h - 20 - ((seed + i * 3) % 7) * 9, 12, ((seed + i * 3) % 7) * 9 + 6)
  return c.toDataURL('image/png')
}
const heard = new Set<() => void>()
const works: WorksApi = {
  list: async () => (new URLSearchParams(location.search).has('empty') ? [] : [...list]),
  picture: async (id) => (id.startsWith('record:') ? null : draw(list.findIndex((w) => w.id === id) + 1)),
  open: log('open'),
  pick: async (...a) => { window.log.push(['pick', a]); return true },
  reveal: log('reveal'),
  async forget(id) { list = list.filter((w) => w.id !== id); for (const f of heard) f() },
  dirs: async () => ({ capture: 'C:\\그림\\DotMemo' }),
  openDir: log('openDir')
}
Object.assign(window, { snotion: {
  platform: 'win32', works, app: { info: async () => ({ globalKeys: [] }) },
  ...Object.fromEntries(['capture', 'record', 'paint', 'video'].map((x) => [x, { start: log(x), edit: log(`${x}.edit`) }])), company: { state: async () => ({ off: [] }) },
  settings: { all: async () => ({ v5_tool_capture_key: 'Ctrl+Alt+X' }) },
  on(event: string, cb: () => void) { if (event === 'works:changed') heard.add(cb); return () => heard.delete(cb) }
} })
