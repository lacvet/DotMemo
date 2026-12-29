/** 할 일마다 실제 앱에서 하는 법. 새 할 일은 script.ts의 Step에 모양을 적고 여기에 한 줄을 더한다 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { SNotionBridge } from '../../shared/api'
import { PRETEND_MODEL_TEXT } from '../../shared/tools/speech'
import { OTHER, WINDOWS } from '../data/work'
import type { Rect } from '../format'
import type { Step } from '../script'
import { ease, PACE } from '../timing'
import { around, type Point } from '../view'
import { find, spotIn } from './aim'
import { wait, type Recorder } from './recorder'
import { SIZE } from './stage'

type Of<K extends Step['do']> = Extract<Step, { do: K }>
type Ways = { readonly [K in Step['do']]: (r: Recorder, s: Of<K>) => Promise<void> }

const KEYS: Readonly<Record<string, string>> = {
  Ctrl: 'Control', Esc: 'Escape', '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight', '?': 'Shift+Slash'
}

const WAYS: Ways = {
  click, watch, type, drag, scroll, look, choose, paste, trash,
  async point(r, s) {
    await r.reach(s.at, s.spot)
    r.t += PACE.between
  },
  async press(r, s) {
    r.badge(s.keys)
    await r.page.keyboard.press(s.keys.split('+').map((k) => KEYS[k] ?? k).join('+'))
    await done(r)
  },
  async rest(r, s) {
    if (r.live) r.t += s.ms
    else await wait(s.ms)
  },
  async until(r, s) {
    await r.box(s.at)
    await done(r)
  },
  off: (r, s) => r.unseen(async () => { for (const step of s.steps) await perform(r, step) }),
  pc: (r, s) => r.turnTo(s.name),
  async window(r, s) {
    await r.turnTo(s.name)
    r.t += PACE.between
  },
  async screen(r, s) {
    await r.pc.app.evaluate((_e, [picture, width, height]) => {
      const at = globalThis as { __snotionScreen?: object }
      at.__snotionScreen = { ...at.__snotionScreen, picture, monitors: [{ bounds: { x: 0, y: 0, width, height }, scale: 2 }] }
    }, [r.desk.file(s.file), ...SIZE] as const)
  },
  other, roll, shoot, copy, speech,
  async hotkey(r, s) {
    r.badge(s.keys)
    const home = [...r.desk.pcs.values()][0]!.page
    await home.evaluate(() => void (window as unknown as { snotion: SNotionBridge }).snotion.capture.start('palette', 'key'))
    await wait(300)
  }
}

export const perform = <K extends Step['do']>(r: Recorder, s: Of<K>): Promise<void> => (WAYS[s.do as K] as (r: Recorder, s: Of<K>) => Promise<void>)(r, s)

/** 한 일의 결과가 다 보일 때까지 적고 잠깐 쉰다 */
async function done(r: Recorder): Promise<void> {
  if (!r.live) return wait(150)
  await r.keep()
  r.t += PACE.between
}

async function click(r: Recorder, s: Of<'click'>): Promise<void> {
  const { rect, point } = await r.reach(s.at, s.spot)
  r.hint(rect, point)
  await r.page.mouse.click(...point, { button: s.right ? 'right' : 'left', clickCount: s.times ?? 1 })
  if (!s.into) return done(r)
  await find(r.page, s.into.ready).waitFor()
  await perform(r, { do: 'window', name: s.into.name })
}

async function watch(r: Recorder, s: Of<'watch'>): Promise<void> {
  const { rect, point } = await r.reach(s.at)
  r.hint(rect, point)
  await r.page.mouse.click(...point)
  const ends = find(r.page, s.ends)
  await ends.waitFor({ state: 'hidden' })
  const late = Date.now() + 10_000
  for (let [was, i] = [Date.now(), 0]; !(await ends.isVisible()); i++) {
    if (was > late) throw new Error('움직임이 끝나지 않습니다.')
    await wait(100)
    await r.glance(i % (s.every ?? 1) ? 'none' : 'rough')
    const now = Date.now()
    if (r.live) r.t += now - was
    was = now
  }
  await done(r)
}

async function type(r: Recorder, s: Of<'type'>): Promise<void> {
  if (!r.live) return r.page.keyboard.type(s.text)
  const from = r.t
  const letter = s.text.length > 30 ? PACE.letter * 0.7 : PACE.letter
  for (const c of s.text) {
    await r.page.keyboard.type(c)
    await wait(30)
    await r.glance()
    r.t += letter
  }
  r.log.typing.push([from, Math.round(r.t)])
  await done(r)
}

async function scroll(r: Recorder, s: Of<'scroll'>): Promise<void> {
  // 화면보다 긴 종이는 가운데가 화면 밖일 수 있다. 보이는 데까지만 간다
  const [x, y] = spotIn(await r.box(s.at))
  await r.go([Math.min(Math.max(x, 8), SIZE[0] - 8), Math.min(Math.max(y, 8), SIZE[1] - 8)])
  const n = 14
  for (let i = 1; i <= n; i++) {
    await r.page.mouse.wheel(0, s.by * (ease(i / n) - ease((i - 1) / n)))
    if (!r.live) continue
    await wait(30)
    await r.glance()
    r.t += 45
  }
  await done(r)
}

/** 다른 프로그램의 창에서 커서를 옮기고 찍는 키를 누른다. 앱은 다른 앱의 키를 읽지 않으므로 막대를 거쳐 찍는다 */
async function shoot(r: Recorder, s: Of<'shoot'>): Promise<void> {
  const bar = r.page
  const count = (): Promise<number> => bar.evaluate(() => (window as unknown as { snotion: SNotionBridge }).snotion.steps.state().then((x) => x.count))
  const spot = spotIn([0, 0, ...SIZE], s.spot)
  await r.also(OTHER, () => r.go(spot))
  // 찍을 화면은 지금 다른 프로그램의 모습이고, 누른 자리는 설명서의 커서가 있는 곳이다
  await r.pc.app.evaluate((_e, cursor) => {
    const at = globalThis as { __snotionScreen?: object }
    at.__snotionScreen = { ...at.__snotionScreen, cursor }
  }, { x: spot[0] * 2, y: spot[1] * 2 })
  const was = await count()
  r.badge(s.keys)
  await bar.evaluate(() => void (window as unknown as { snotion: SNotionBridge }).snotion.steps.shoot(0))
  for (let i = 0; (await count()) === was; i++) {
    if (i > 100) throw new Error('찍히지 않았습니다.')
    await wait(100)
  }
  await done(r)
}

/** 가짜 클립보드에 담고, 맥처럼 앱이 형식을 들여다본 뒤일 때만 알린다. 진짜 클립보드는 쓰지 않는다 */
async function copy(r: Recorder, s: Of<'copy'>): Promise<void> {
  await r.pc.app.evaluate(async ({ BrowserWindow }, text) => {
    const held = (globalThis as unknown as { __snotionClips: { clipboard: { set(d: object): void; notifies(): boolean } } }).__snotionClips
    held.clipboard.set({ text })
    const watch = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('clips-watch'))
    if (watch && held.clipboard.notifies()) await watch.webContents.executeJavaScript("void dispatchEvent(new Event('clipboardchange'))")
  }, s.text)
  // 알림 뒤의 기다림이 지나야 목록에 온다
  await wait(700)
  await done(r)
}

async function speech(r: Recorder, s: Of<'speech'>): Promise<void> {
  const file = join(mkdtempSync(join(tmpdir(), 'snotion-guide-speech-')), 'pretend.gguf')
  writeFileSync(file, PRETEND_MODEL_TEXT)
  await r.pc.app.evaluate((_e, [model, lines]) => {
    const g = globalThis as { __snotionVoice?: object }
    g.__snotionVoice = { ...g.__snotionVoice, model, hear: { ms: 900, battery: false, free: 8 * 1024 ** 3, fail: null, opened: 0, lines } }
    // 짧은 녹음은 한 조각이라, 줄을 한 조각에 모두 담는다
  }, [file, [s.lines.join('\n')]] as const)
  const picked = await r.page.evaluate(() => (window as unknown as { snotion: SNotionBridge }).snotion.voice.pickModel())
  if (!picked || !('ready' in picked) || !picked.ready) throw new Error('받아쓰기 파일을 넣지 못했습니다.')
}

/** 창을 띄우고, 화면 캡처와 녹화가 그 창을 찍게 한다. 얼린 화면은 지금 모습을 찍은 그림이다 */
async function other(r: Recorder, s: Of<'other'>): Promise<void> {
  await r.pc.app.evaluate(async ({ BrowserWindow }, [file, hash, width, height]) => {
    const win = new BrowserWindow({ width, height, frame: false, show: false, skipTaskbar: true, focusable: false, webPreferences: { backgroundThrottling: false } })
    await win.loadFile(file, { hash })
    win.showInactive()
    const at = globalThis as { __snotionScreen?: object; __snotionRecording?: object }
    at.__snotionScreen = { ...at.__snotionScreen, stand: () => win }
    at.__snotionRecording = { stand: () => win, monitors: [{ x: 0, y: 0, width, height }] }
  }, [r.desk.file(s.file), WINDOWS[OTHER]!.page, ...SIZE] as const)
  await r.turnTo(OTHER)
  const name = `${s.file}.png`
  writeFileSync(join(dirname(r.desk.file(s.file)), name), await r.page.screenshot())
  await perform(r, { do: 'screen', file: name })
}

async function roll(r: Recorder, s: Of<'roll'>): Promise<void> {
  const page = r.desk.pcs.get(OTHER)!.page
  await r.also(OTHER, () => r.go(spotIn([0, 0, ...SIZE], s.spot)))
  const from = await page.evaluate(() => scrollY)
  const n = Math.ceil(Math.abs(s.by) / 110)
  for (let i = 1; i <= n; i++) {
    await page.evaluate((y) => scrollTo(0, y), Math.round(from + s.by * ease(i / n)))
    // 앱이 화면을 읽어 이어 붙일 틈을 준다
    await wait(260)
    if (!r.live) continue
    await r.also(OTHER, () => r.glance())
    // 이어 붙인 그림은 두 번에 한 번만 담아 설명서가 커지지 않게 한다
    if (i % 2 === 0 || i === n) await r.glance()
    r.t += 120
  }
  await done(r)
}

async function look(r: Recorder, s: Of<'look'>): Promise<void> {
  if (!r.live) return
  const rect = s.at.length ? r.placed(around(await Promise.all(s.at.map((t) => r.box(t))))) : null
  // 가려져 있던 것을 찾느라 화면이 넘어갔을 수 있다
  await r.keep()
  r.log.views.push([r.t, PACE.zoom, rect])
  r.t += PACE.zoom + 150
}

/** 끌고 가는 그림은 운영체제가 그려서 녹화되지 않는다. 끌기 전에 그 자리만 찍어 둔다 */
async function shadow(r: Recorder, [x, y]: Point): Promise<{ rect: Rect; image: string } | null> {
  const rect = await r.page.evaluate(([px, py]) => {
    const b = document.elementFromPoint(px, py)?.closest('[draggable="true"]')?.getBoundingClientRect()
    return b ? ([b.x, b.y, b.width, b.height] as const) : null
  }, [x, y] as const)
  if (!rect) return null
  const png = await r.page.screenshot({ clip: { x: rect[0], y: rect[1], width: rect[2], height: rect[3] } })
  return { rect, image: `data:image/png;base64,${png.toString('base64')}` }
}

/** 지금부터 운영체제의 끌기가 시작되는지 지켜본다. 손잡이로 크기를 바꾸는 것처럼 앱이 직접 다루는 끌기에는 따라가는 그림이 없다 */
async function watchDrag(r: Recorder): Promise<() => Promise<boolean>> {
  await r.page.evaluate(() => {
    delete document.documentElement.dataset['guideDrag']
    addEventListener('dragstart', (e) => { if (!e.defaultPrevented) document.documentElement.dataset['guideDrag'] = '' }, { once: true })
  })
  return () => r.page.evaluate(() => 'guideDrag' in document.documentElement.dataset)
}

async function drag(r: Recorder, s: Of<'drag'>): Promise<void> {
  const { rect, point: from } = await r.reach(s.at, s.spot)
  if (r.live) r.t += PACE.aim
  const carried = r.live ? await shadow(r, from) : null
  const started = await watchDrag(r)
  await r.page.mouse.down()
  // 끌기가 시작될 만큼 움직인 뒤에 놓을 곳을 찾는다. 끌 때만 나타나는 자리도 있다
  await r.page.mouse.move(from[0] + 6, from[1] + 4, { steps: 3 })
  await wait(60)
  const to = spotIn(await r.box(s.to), s.drop)
  const n = PACE.dragSteps
  const start = r.t
  if (r.live) {
    const [x, y] = r.placed([...to, 0, 0])
    r.log.moves.push([start, n * PACE.dragStep, x, y])
  }
  for (let i = 1; i <= n; i++) {
    const k = ease(i / n)
    await r.page.mouse.move(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k)
    if (!r.live) continue
    r.t = start + i * PACE.dragStep
    await wait(25)
    await r.glance(i % 2 === 0 || i === n ? 'rough' : 'none')
  }
  // 컴퓨터가 바쁘면 dragstart가 늦게 온다. 다 끈 뒤에 본다
  const carries = await started()
  r.dropped(to)
  if (r.live) {
    r.t += PACE.aim
    // 화면 전체에서 끄는 것이면 끌기 시작한 자리만 두른다
    const whole = rect[2] >= SIZE[0] && rect[3] >= SIZE[1]
    r.log.presses.push([start, r.t, r.placed(whole ? [from[0] - 20, from[1] - 14, 40, 28] : rect)])
    if (carried && carries) {
      const [x, y, w, h] = carried.rect
      r.log.carries.push({ at: start, until: r.t, image: carried.image, dx: x - from[0], dy: y - from[1], w, h })
    }
  }
  await r.page.mouse.up()
  await done(r)
}

async function choose(r: Recorder, s: Of<'choose'>): Promise<void> {
  // 화면이 스스로 여는 고르기 창
  r.page.once('filechooser', (c) => void c.setFiles(r.desk.file(s.file)))
  await r.pc.app.evaluate(({ dialog }, p) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog
    // 저장할 때는 앱이 권하는 이름을 그대로 쓴다
    dialog.showSaveDialog = (async (...a: { defaultPath?: string }[]) => {
      const name = a.at(-1)!.defaultPath!.split(/[\\/]/).at(-1)!
      return { canceled: false, filePath: `${p}/${name}` }
    }) as unknown as typeof dialog.showSaveDialog
  }, r.desk.file(s.file))
}

async function paste(r: Recorder, s: Of<'paste'>): Promise<void> {
  r.badge('Ctrl+V')
  await r.page.evaluate(([name, base64]) => {
    const data = new DataTransfer()
    data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name, { type: 'image/png' }))
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, [s.file, readFileSync(r.desk.file(s.file)).toString('base64')] as const)
  await wait(400)
  await done(r)
}

async function trash(r: Recorder, s: Of<'trash'>): Promise<void> {
  await r.page.evaluate(async ({ title, gone }) => {
    const { entries } = (window as unknown as { snotion: SNotionBridge }).snotion
    const ids = (await entries.list()).filter((e) => e.title === title).map((e) => e.id)
    await entries.remove(ids)
    if (gone) await entries.purge(ids)
  }, s)
  await wait(200)
  await r.glance()
}
