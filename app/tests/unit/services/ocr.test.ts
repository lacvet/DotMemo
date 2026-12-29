/** 그림 한 장 읽기와 언제 읽을지. 읽기 창은 가짜다 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CLOSE_AFTER, type OcrPage, PIC_HANG, PIC_LIMIT, type PictureRead, PictureReader } from '../../../src/main/services/file-search/ocr'
import { pictureWait, readPictures, room, ROOM_MIN, ROOM_OPEN, type Waiting } from '../../../src/main/services/file-search/pictures'
import type { OcrBegin, OcrLine, OcrStep } from '../../../src/shared/ocr'
import { tempDir } from './helpers'

const line = (text: string, first = true, box = [10, 10, 100, 20]): OcrLine => ({ text, first, box })

interface Fake { page: OcrPage; destroyed: () => boolean; shown: (string | Uint8Array)[] }
/** step마다 answers에서 하나씩 준다. 'hang'이면 답하지 않고, Error면 던진다 */
function fake(answers: (OcrStep | 'hang' | Error)[], begin: OcrBegin = { state: 'ok' }): Fake {
  let gone = false
  const shown: (string | Uint8Array)[] = []
  return {
    shown,
    destroyed: () => gone,
    page: {
      show: (f) => { if (f !== null) shown.push(f) },
      begin: async () => begin,
      step: () => {
        const next = answers.shift() ?? { lines: [], done: true }
        if (next === 'hang') return new Promise<never>(() => {})
        if (next instanceof Error) return Promise.reject(next)
        return Promise.resolve(next)
      },
      destroy: () => { gone = true }
    }
  }
}
const reader = (f: Fake, size: { width: number; height: number } | null = null): PictureReader => new PictureReader(async () => f.page, async () => size)
const never = (): boolean => false

afterEach(() => vi.useRealTimers())

describe('사용자가 기다리는 그림', () => {
  const png = new Uint8Array([1, 2, 3])
  it('뒤에서 읽던 것을 그만두고 먼저 읽는다', async () => {
    const f = fake([{ lines: [line('첨부')], done: false }, { lines: [line('첨부 둘')], done: false }, { lines: [line('첨부 셋')], done: false }])
    const r = reader(f)
    const step = f.page.step
    let first: Promise<PictureRead | null> | null = null
    f.page.step = async (ms) => {
      if (first) return { lines: [line('찍은 글')], done: true }
      first = r.readFirst(png, never)
      return step(ms)
    }
    expect(await r.read('/a.png', never)).toBeNull()
    expect(await first).toEqual({ state: 'ok', cut: false, lines: [{ text: '찍은 글', box: [10, 10, 100, 20] }] })
    expect(f.shown).toEqual(['/a.png', png])
  })
  it('읽는 동안 뒤의 일이 창을 닫지 못하고, 앱이 끝나면 닫는다', async () => {
    const f = fake([])
    const r = reader(f)
    f.page.step = async () => { r.close(); return { lines: [line('글')], done: true } }
    expect((await r.readFirst(png, never))!.state).toBe('ok')
    expect(f.destroyed()).toBe(false)
    f.page.step = async () => { setTimeout(() => r.shut()); return new Promise<never>(() => {}) }
    expect((await r.readFirst(png, never))!.state).toBe('retry')
    await vi.waitFor(() => expect(f.destroyed()).toBe(true))
  })
  it('다 읽거나 그만두면 그림을 놓는다', async () => {
    const f = fake([{ lines: [line('글')], done: true }])
    const kept: unknown[] = []
    f.page.show = (x) => { kept.push(x) }
    const r = reader(f)
    await r.readFirst(png, never)
    let n = 0
    await r.readFirst(png, () => ++n > 1)
    expect(kept).toEqual([png, null, png, null])
  })
  it('앞의 것이 던져도 다음 것을 읽는다', async () => {
    let n = 0
    const f = fake([{ lines: [line('글')], done: true }])
    const r = new PictureReader(async () => { if (!n++) throw new Error('no window'); return f.page }, async () => null)
    await expect(r.readFirst(png, never)).rejects.toThrow('no window')
    expect((await r.readFirst(png, never))!.state).toBe('ok')
  })
})

describe('한 장 읽기', () => {
  it('같은 행의 조각을 한 줄로 잇고 자리를 합친다', async () => {
    const f = fake([
      { lines: [line('견적', true, [10, 100, 40, 20]), line('합계', false, [60, 98, 40, 24])], done: false },
      { lines: [line('다음', false, [110, 100, 30, 20]), line('둘째 줄', true)], done: true }
    ])
    const read = await reader(f).read('/a.png', never)
    expect(read).toEqual({ state: 'ok', cut: false, lines: [{ text: '견적 합계 다음', box: [10, 98, 130, 24] }, { text: '둘째 줄', box: [10, 10, 100, 20] }] })
    expect(f.shown).toEqual(['/a.png'])
  })
  it('줄이 없으면 empty, 화면이 못 여는 그림은 그 까닭', async () => {
    expect((await reader(fake([{ lines: [], done: true }])).read('/a.png', never))!.state).toBe('empty')
    expect((await reader(fake([], { state: 'broken' })).read('/a.webp', never))!.state).toBe('broken')
  })
  it('머리글의 화소 수로 열기 전에 거른다', async () => {
    const f = fake([])
    expect((await reader(f, { width: 6000, height: 4001 }).read('/big.png', never))!.state).toBe('big')
    expect((await reader(f, { width: 800, height: 9 }).read('/thin.png', never))!.state).toBe('empty')
    expect(f.shown).toEqual([])
  })
  it('머리글을 실제로 읽는다', async () => {
    const png = Buffer.alloc(33)
    png.writeUInt32BE(0x89504e47, 0)
    png.writeUInt32BE(7000, 16)
    png.writeUInt32BE(7000, 20)
    const file = join(tempDir(), 'big.png')
    writeFileSync(file, png)
    expect((await new PictureReader(async () => fake([]).page).read(file, never))!.state).toBe('big')
  })
  it('도중에 그만두면 null이다', async () => {
    let n = 0
    const f = fake([{ lines: [line('하나')], done: false }, { lines: [line('둘')], done: false }])
    expect(await reader(f).read('/a.png', () => ++n > 2)).toBeNull()
  })
  it('180초가 넘으면 읽은 데까지 남기고 cut', async () => {
    vi.useFakeTimers()
    const f = fake([])
    let n = 0
    // 30초 안에 답하므로 멈춘 창이 아니다
    f.page.step = async () => {
      await vi.advanceTimersByTimeAsync(PIC_LIMIT / 10)
      return { lines: [line(`줄 ${++n}`)], done: false }
    }
    const read = await reader(f).read('/a.png', never)
    expect(read).toMatchObject({ state: 'ok', cut: true })
    expect(read!.lines).toHaveLength(10)
    expect(f.destroyed()).toBe(false)
  })
  it('180초에 한 줄도 없으면 slow', async () => {
    vi.useFakeTimers()
    const f = fake([])
    f.page.step = async () => {
      await vi.advanceTimersByTimeAsync(PIC_LIMIT / 10)
      return { lines: [], done: false }
    }
    expect((await reader(f).read('/a.png', never))!.state).toBe('slow')
    expect(f.destroyed()).toBe(false)
  })
  it('30초 동안 답이 없으면 창을 버리고 읽은 데까지 남긴다. 없으면 slow', async () => {
    vi.useFakeTimers()
    const cases: [(OcrStep | 'hang')[], string][] = [[[{ lines: [line('앞')], done: false }, 'hang'], 'ok'], [['hang'], 'slow']]
    for (const [answers, want] of cases) {
      const f = fake(answers)
      const read = reader(f).read('/a.png', never)
      await vi.advanceTimersByTimeAsync(PIC_HANG + 100)
      expect((await read)!.state).toBe(want)
      expect(f.destroyed()).toBe(true)
    }
  })
  it('창이 죽으면 retry, 창을 열지 못하면 던진다', async () => {
    const f = fake([new Error('gone')])
    expect((await reader(f).read('/a.png', never))!.state).toBe('retry')
    expect(f.destroyed()).toBe(true)
    const broken = new PictureReader(async () => { throw new Error('no window') }, async () => null)
    await expect(broken.read('/a.png', never)).rejects.toThrow('no window')
  })
  it('읽는 중에 닫으면 답을 기다리지 않고 null', async () => {
    const f = fake(['hang'])
    let stop = false
    const r = reader(f)
    const read = r.read('/a.png', () => stop)
    await new Promise((done) => setTimeout(done, 10))
    stop = true
    r.close()
    expect(await read).toBeNull()
  })
  it('60초 쉬면 창을 닫는다', async () => {
    vi.useFakeTimers()
    const f = fake([{ lines: [], done: true }])
    await reader(f).read('/a.png', never)
    await vi.advanceTimersByTimeAsync(CLOSE_AFTER - 1000)
    expect(f.destroyed()).toBe(false)
    await vi.advanceTimersByTimeAsync(1100)
    expect(f.destroyed()).toBe(true)
  })
})

describe('언제 읽는지', () => {
  const at = { hurry: false, battery: false, idleSeconds: 61, room: ROOM_OPEN, open: false }
  it('전원을 꽂고 60초 손대지 않고 메모리가 2GB는 되어야 연다', () => {
    expect(pictureWait(at)).toBeNull()
    expect(pictureWait({ ...at, battery: true })).toBe('battery')
    expect(pictureWait({ ...at, idleSeconds: 59 })).toBe('away')
    expect(pictureWait({ ...at, room: ROOM_OPEN - 1 })).toBe('memory')
  })
  it('떠 있는 창은 1GB까지 읽는다', () => {
    expect(pictureWait({ ...at, open: true, room: ROOM_MIN })).toBeNull()
    expect(pictureWait({ ...at, open: true, room: ROOM_MIN - 1 })).toBe('memory')
  })
  it("'지금 읽기'는 전원과 손을 보지 않는다. 메모리는 1GB가 안 되면 거절한다", () => {
    expect(pictureWait({ ...at, hurry: true, battery: true, idleSeconds: 0, room: ROOM_MIN })).toBeNull()
    expect(pictureWait({ ...at, hurry: true, room: ROOM_MIN - 1 })).toBe('memory')
  })
  it("받아쓰는 동안에는 읽지 않는다. '지금 읽기'를 눌러도 같다", () => {
    expect(pictureWait({ ...at, hearing: true })).toBe('busy')
    expect(pictureWait({ ...at, hearing: true, hurry: true, open: true })).toBe('busy')
  })
  it('남은 메모리는 맥에서 돌려받을 수 있는 것을 더한다', () => {
    const info = { free: 1000, fileBacked: 2000, purgeable: 3000 }
    expect(room(info, 'darwin')).toBe(6000 * 1024)
    expect(room(info, 'win32')).toBe(1000 * 1024)
    expect(room({ free: 5 }, 'darwin')).toBe(5 * 1024)
  })
})

describe('남은 그림을 차례로', () => {
  const queue = (n: number): Waiting[] => Array.from({ length: n }, (_, i) => ({ id: i + 1, ref: `${i}.png`, size: 1, mtime: 1 }))
  const ok: PictureRead = { state: 'ok', lines: [{ text: '글', box: [0, 0, 1, 1] }], cut: false }
  function turn(more: Partial<Parameters<typeof readPictures>[1]> = {}) {
    const saved: number[] = []
    const seen: string[] = []
    return {
      saved,
      seen,
      turn: { read: async (ref: string) => { seen.push(ref); return ok }, save: async (r: unknown[]) => { saved.push(r.length) }, blocked: () => null, yields: () => false, halted: () => false, ...more }
    }
  }
  it('20장마다 모아 적고 끝에 남은 것을 적는다', async () => {
    const t = turn()
    expect(await readPictures(queue(45), t.turn)).toBeNull()
    expect(t.saved).toEqual([20, 20, 5])
  })
  it('손을 대어 그만둔 그림은 적지 않고 까닭을 돌려준다', async () => {
    let touched = false
    const t = turn({
      read: async (ref, stop) => {
        if (ref === '1.png') touched = true
        return stop() ? null : ok
      },
      blocked: () => (touched ? 'away' : null)
    })
    expect(await readPictures(queue(3), t.turn)).toBe('away')
    expect(t.saved).toEqual([1])
  })
  it('문서가 생기면 읽던 것은 마저 읽고 비킨다. 첫 장 뒤에는 떠 있는 창의 기준을 본다', async () => {
    const opened: boolean[] = []
    let n = 0
    const t = turn({ yields: () => n++ >= 2, blocked: (open) => { opened.push(open); return null } })
    expect(await readPictures(queue(5), t.turn)).toBeNull()
    expect(t.seen).toEqual(['0.png', '1.png'])
    expect(t.saved).toEqual([2])
    expect(opened).toEqual([false, true])
  })
  it('서비스가 멈추면 적지 않는다', async () => {
    let stop = false
    const t = turn({ read: async () => { stop = true; return ok }, halted: () => stop })
    await readPictures(queue(3), t.turn)
    expect(t.saved).toEqual([])
  })
  it('창을 열지 못하면 앞에 읽은 것을 적고 던진다', async () => {
    const t = turn({ read: async (ref) => { if (ref === '1.png') throw new Error('no window'); return ok } })
    await expect(readPictures(queue(3), t.turn)).rejects.toThrow('no window')
    expect(t.saved).toEqual([1])
  })
})
