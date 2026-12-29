/** 소리와 화면이 맞는지, 놓치는 장이 없는지. 같은 시계로 화면을 깜빡이고 삐 소리를 내어 파일에서 견준다 */
import { readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { app, dir, finish, live, page, plan, recordTests, start, wait } from './record-rig'

recordTests()
/** 재는 길이(초). 길게 잴 때만 바꾼다 */
const LONG = Number(process.env['SNOTION_RECORD_SECONDS'] ?? 6)

/** 1초마다 첫 0.2초 동안 화면 가운데를 희게 칠한다 */
const inStand = (_: unknown, code: string): Promise<unknown> =>
  (globalThis as unknown as { __stand: Electron.BrowserWindow }).__stand.webContents.executeJavaScript(code)
const flash = (): Promise<unknown> => app.evaluate(inStand, `{
  const d = document.body.appendChild(document.createElement('div'))
  d.style.cssText = 'position:fixed;left:200px;top:300px;width:120px;height:120px'
  // 창이 바쁘면 늦게 칠한다. 정말 칠한 때를 적어 두었다가 뺀다
  window.flashes = []
  let was = true
  const tick = () => {
    const now = Date.now()
    const on = now % 1000 < 200
    if (on && !was) window.flashes.push({ due: Math.floor(now / 1000), late: (now % 1000) / 1000 })
    was = on
    d.style.background = on ? '#fff' : '#000'
    requestAnimationFrame(tick)
  }
  tick()
}`)
/** 마이크 대신 1초마다 첫 0.2초 동안 소리가 나는 줄. 스피커로는 보내지 않는다 */
const beep = (bar: Page): Promise<void> => bar.evaluate(() => {
  const Own = AudioContext
  // 녹화가 소리를 섞으려고 여는 것을 시험에서 멈춰 볼 수 있게 붙잡는다
  window.AudioContext = class extends Own {
    constructor(o?: AudioContextOptions) {
      super(o)
      Object.assign(window, { mixer: this })
    }
  }
  navigator.mediaDevices.getUserMedia = async () => {
    const ac = new Own({ sampleRate: 48000, sinkId: { type: 'none' } } as AudioContextOptions)
    await ac.resume()
    const osc = ac.createOscillator()
    const gate = ac.createGain()
    const out = ac.createMediaStreamDestination()
    gate.gain.value = 0
    osc.connect(gate).connect(out)
    osc.start()
    // 오디오 시계는 컴퓨터가 바쁘면 밀린다. 삐 소리마다 벽시계에 다시 맞춘다
    let next = Math.ceil(Date.now() / 1000)
    // 예약한 뒤에 시계가 밀리거나 따라잡으면 소리도 그만큼 어긋난다. 정말 난 때를 적어 두었다가 뺀다
    const made: { due: number; at: number; late: number | null }[] = []
    Object.assign(window, { beeps: made })
    let was = { clock: ac.currentTime, wall: Date.now() / 1000 }
    const watch = (): void => {
      const now = { clock: ac.currentTime, wall: Date.now() / 1000 }
      for (const b of made) if (b.late === null && now.clock >= b.at) b.late = (now.clock - b.at < 0.02 ? now.wall - (now.clock - b.at) : was.wall) - b.due
      was = now
    }
    setInterval(watch, 4)
    const plan = (): void => {
      const left = next - Date.now() / 1000
      if (left > 0.3) return
      if (left > 0) {
        const at = ac.currentTime + left
        gate.gain.setValueAtTime(0.8, at)
        gate.gain.setValueAtTime(0, at + 0.2)
        made.push({ due: next, at, late: null })
      }
      next++
    }
    plan()
    setInterval(plan, 100)
    return out.stream
  }
})

/** 삐 소리와 깜빡임이 나야 할 때(초)와 늦은 만큼 */
interface Made { due: number; late: number }
interface Seen {
  /** 깜빡임과 삐 소리의 어긋남(초). 음수면 소리가 늦다 */
  pairs: number[]
  /** 앞 장을 되풀이한 비율 */
  again: number
}
/** 찍고, 영상을 천천히 재생하며 소리와 견준다. upset: 찍는 동안 막대의 창에서 벌일 일 */
async function shoot(seconds: number, upset?: (bar: Page) => Promise<void>): Promise<Seen> {
  test.setTimeout(60_000 + seconds * 5000)
  await plan({ what: 'screen', wait: false, mic: true, cursor: false })
  await flash()
  const bar = await start('screen')
  await beep(bar)
  await bar.keyboard.press('KeyR')
  await live(bar)
  // 파일의 0초쯤. 깜빡임과 삐 소리가 몇 초의 것인지 가르는 데만 쓴다
  const began = Date.now() / 1000
  await upset?.(bar)
  await wait(seconds * 1000)
  const name = await finish(bar)
  const beeps = await bar.evaluate(() => (window as unknown as { beeps: Made[] }).beeps)
  const flashes = await app.evaluate(inStand, 'window.flashes') as Made[]
  const got = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes.slice().buffer)
    const wave = sound.getChannelData(0)
    const heard: number[] = []
    for (let i = 480, quiet = 1e9; i < wave.length; i++) {
      if (Math.abs(wave[i]!) > 0.1) {
        if (quiet > 9600) heard.push(i / 48000)
        quiet = 0
      } else quiet++
    }
    const v = document.createElement('video')
    v.muted = true
    v.src = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no })
    const c = document.createElement('canvas')
    c.width = 17
    c.height = 1
    const g = c.getContext('2d', { willReadFrequently: true })!
    // 칸마다 가운데의 점 하나만 옮긴다
    g.imageSmoothingEnabled = false
    const scale = v.videoWidth / 960
    // 천천히 재생하면서 지나가는 장마다 본다
    v.playbackRate = 0.4
    const frames: { t: number; white: boolean; n: number }[] = []
    await new Promise<void>((done) => {
      const see = (_: number, m: VideoFrameCallbackMetadata): void => {
        g.drawImage(v, 0, 0, 256 * scale, 16 * scale, 0, 0, 16, 1)
        g.drawImage(v, 260 * scale, 360 * scale, 1, 1, 16, 0, 1, 1)
        const { data: dots } = g.getImageData(0, 0, 17, 1)
        const on = (i: number): boolean => dots[i * 4]! > 128
        frames.push({ t: m.mediaTime, white: on(16), n: Array.from({ length: 16 }, (_x, i) => (on(i) ? 1 << i : 0)).reduce((a, b) => a + b, 0) })
        v.requestVideoFrameCallback(see)
      }
      v.requestVideoFrameCallback(see)
      v.onended = () => done()
      void v.play()
    })
    // 견주려고 재생하다 건너뛴 자리에서 희어졌으면 언제 바뀌었는지 모른다
    const seen = frames.filter((f, i) => i && f.white && !frames[i - 1]!.white && f.t - frames[i - 1]!.t < 0.06).map((f) => f.t)
    // 재생하다 건너뛴 자리는 빼고, 바로 이어진 두 장만 견준다
    const next = frames.filter((f, i) => i && f.t - frames[i - 1]!.t < 0.06)
    const same = next.filter((f) => frames[frames.indexOf(f) - 1]!.n === f.n).length
    return { heard, seen, duration: v.duration, pairs: next.length, same }
  }, readFileSync(join(dir, 'media', name), 'base64'))
  /** 제때 났더라면 파일의 어디에 있을지 */
  const placed = (all: number[], made: Made[]): number[] => all.map((t) => t - (made.find((m) => m.due === Math.round(began + t))?.late ?? 0))
  const heard = placed(got.heard, beeps)
  const pairs = placed(got.seen, flashes).map((t) => t - heard.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)))
  // 화면은 1초에 60번 바뀌고 영상은 30장이다. 번호가 앞과 같은 장은 새 장을 받지 못해 되풀이한 것이다
  const again = got.same / got.pairs
  console.log(JSON.stringify({ frames: got.pairs, again, load: loadavg()[0], long: got.duration, heard: got.heard.length, pairs: pairs.map((x) => Math.round(x * 1000)) }))
  expect(pairs.length).toBeGreaterThan(seconds - 3)
  return { pairs, again }
}
const most = (pairs: number[]): number => Math.max(...pairs.map(Math.abs))

test('소리와 화면이 0.1초 안에서 맞고 장을 놓치지 않는다', async () => {
  const { pairs, again } = await shoot(LONG)
  expect(most(pairs)).toBeLessThan(0.1)
  expect(again).toBeLessThan(0.02)
})
test('막대의 창이 잠깐씩 멈춰도 장을 잃지 않고 제때에 놓는다', async () => {
  const { pairs, again } = await shoot(6, (bar) => bar.evaluate(() => {
    setInterval(() => {
      const to = performance.now() + 150
      while (performance.now() < to);
    }, 1370)
  }))
  expect(most(pairs)).toBeLessThan(0.1)
  expect(again).toBeLessThan(0.06)
})
test('소리를 섞는 시계가 밀려도 다시 맞춘다', async () => {
  // 고치지 않으면 밀릴 때마다 소리가 쌓여 0.04초쯤 늦은 채로 끝까지 간다
  const { pairs } = await shoot(9, (bar) => bar.evaluate(() => {
    const { mixer } = window as unknown as { mixer: AudioContext }
    let left = 3
    const id = setInterval(() => {
      if (!left--) return clearInterval(id)
      void mixer.suspend().then(() => setTimeout(() => void mixer.resume(), 140))
    }, 1500)
  }))
  // 밀린 순간의 소리 하나는 어긋날 수 있다. 0.25초 안에 알아채고, 마지막으로 밀린 뒤에는 제자리에 있다.
  // 어긋남은 찍을 때마다 0~0.03초로 다르지만 한 번 찍는 동안은 같다. 밀리기 전의 첫 소리에서 옮겨 간 만큼을 본다
  const after = pairs.slice(-3)
  expect(most(after)).toBeLessThan(0.1)
  expect(Math.abs(after.toSorted((a, b) => a - b)[1]! - pairs[0]!)).toBeLessThan(0.025)
})
