/** 창에서 하는 일: 지우기, 남기기, 고정, 다시 넣기. 가짜 클립보드에만 적는다 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard, type FakeData } from '../../../../src/main/tools/clips/fake'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'
import { CLIPS_SEP, HIDE_MS } from '../../../../src/shared/tools/clips'

let dir = ''
let clock = 0
let settings: Map<string, string>
let clipboard: FakeClipboard
let changed: () => void
let done: (number | 'close')[]
let told = 0
let off = false
let usable = true
let locked = false

const guard: KeyGuard = {
  available: async () => usable,
  wrap: async (plain) => Buffer.from(`w:${[...plain].reverse().join('')}`),
  unwrap: async (data) => ({ value: [...data.toString().slice(2)].reverse().join(''), rewrap: false })
}

function service(): ClipsService {
  return new ClipsService({
    host: {
      isLocked: () => locked,
      isQuitting: () => false,
      isOff: () => off,
      holdKey: () => null,
      letKey: () => {},
      core: {
        settings: {
          get: (k, fallback) => settings.get(k) ?? fallback,
          setMany: (v) => { for (const [k, x] of Object.entries(v)) settings.set(k, x) }
        }
      }
    },
    dir: () => dir, source: () => clipboard, write: (out) => clipboard.write(out), guard, now: () => clock, delay: 300, startDelay: 0,
    records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac: false, openPaste: () => {}, showKeys: () => {}, showCompany: () => {}, policyRead: async () => {}, company: () => null, windows: async () => null,
    notices: { again: () => {}, async start(on) { changed = on }, stop: () => {} },
    panel: { open: () => {}, close: () => void done.push('close'), tell: () => void told++, stay: () => {}, said: (n) => void done.push(n) }
  })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  dir = join(mkdtempSync(join(tmpdir(), 'clips-a-')), 'Clips')
  clock = Date.UTC(2026, 11, 26, 3)
  settings = new Map()
  clipboard = new FakeClipboard()
  changed = () => {}
  done = []
  told = 0
  off = false
  usable = true
  locked = false
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

async function notice(s: ClipsService): Promise<void> {
  changed()
  await vi.advanceTimersByTimeAsync(300)
  await s.idle()
}
async function copy(s: ClipsService, data: FakeData | string): Promise<void> {
  clock += 1000
  clipboard.set(typeof data === 'string' ? { text: data } : data)
  await notice(s)
}
async function on(...texts: string[]): Promise<ClipsService> {
  const s = service()
  await s.enable('7')
  for (const t of texts) await copy(s, t)
  return s
}
const texts = (s: ClipsService): string[] => s.store.list().map((c) => c.text)
const idOf = (s: ClipsService, text: string): string => s.store.list().find((c) => c.text === text)!.id
const files = (): string => (existsSync(dir) ? readdirSync(dir).sort().join() : '')

describe('지우기', () => {
  it('고른 것만 지운다. 숨긴 것도 지운다', async () => {
    const s = await on('하나', '둘', 'Summer74#', '셋')
    await s.remove([idOf(s, '둘'), s.hidden[0]!.id])
    expect([texts(s), s.hidden]).toEqual([['셋', '하나'], []])
    expect(texts(await restarted())).toEqual(['셋', '하나'])
  })
  it('최근 10분, 1시간은 그때부터 복사한 것만 지운다. 고정한 것과 그 앞의 것은 남는다', async () => {
    const s = await on('두 시간 전')
    clock += 70 * 60_000
    await copy(s, '50분 전')
    await copy(s, '고정할 것')
    await s.pin(idOf(s, '고정할 것'), true)
    clock += 45 * 60_000
    await copy(s, '5분 전')
    await copy(s, 'Summer74#')
    clock += 5 * 60_000
    await s.removeRecent(10)
    expect([texts(s).sort(), s.hidden]).toEqual([['50분 전', '고정할 것', '두 시간 전'], []])
    await s.removeRecent(60)
    expect(texts(s).sort()).toEqual(['고정할 것', '두 시간 전'])
    expect(texts(await restarted()).sort()).toEqual(['고정할 것', '두 시간 전'])
  })
  it('10, 60이 아닌 값은 아무것도 지우지 않는다', async () => {
    const s = await on('남을 것')
    await s.removeRecent(100_000 as 10)
    expect(texts(s)).toEqual(['남을 것'])
  })
  it('모두 지우면 고정한 것과 숨긴 것까지 없고, 켠 채로 이어 모은다', async () => {
    const s = await on('하나', '고정', 'Summer74#')
    await s.pin(idOf(s, '고정'), true)
    await s.removeAll()
    expect([texts(s), s.hidden, (await s.state()).on]).toEqual([[], [], true])
    expect(files().split(',').filter((n) => n.endsWith('.clips'))).toEqual([])
    await copy(s, '그 뒤')
    expect(texts(await restarted())).toEqual(['그 뒤'])
  })
  it('열지 못한 동안에도 모두 지우면 새로 시작해 파일에 남긴다', async () => {
    const first = await on('전의 것')
    const real = guard.unwrap
    guard.unwrap = async () => { throw new Error('refused') }
    const s = service()
    await s.resume()
    expect((await s.state()).shut).toBe(true)
    guard.unwrap = real
    await s.removeAll()
    expect([(await s.state()).shut, (await s.state()).files, texts(s)]).toEqual([false, true, []])
    await copy(s, '새 것')
    expect(texts(await restarted())).toEqual(['새 것'])
    await first.idle()
  })
  it('잠겼거나 꺼져 있으면 지우지 않는다', async () => {
    const s = await on('남을 것')
    const id = idOf(s, '남을 것')
    locked = true
    await s.lock()
    await s.removeAll()
    await s.remove([id])
    await s.removeRecent(60)
    locked = false
    await s.unlock()
    expect(texts(s)).toEqual(['남을 것'])
    const quiet = service()
    await quiet.removeAll()
    expect(existsSync(join(dir, 'on'))).toBe(true)
    expect(texts(await restarted())).toEqual(['남을 것'])
  })
})

async function restarted(): Promise<ClipsService> {
  const s = service()
  await s.resume()
  await s.idle()
  return s
}

describe('고정', () => {
  it('이름을 붙여 고정하고 푼다. 50개가 차면 까닭을 알린다', async () => {
    const s = await on('계좌')
    await s.pin(idOf(s, '계좌'), true, '  입금  ')
    expect(s.store.list()[0]).toMatchObject({ pinned: true, name: '입금' })
    await s.pin(idOf(s, '계좌'), false)
    expect(s.store.list()[0]!.pinned).toBeUndefined()
    for (let i = 0; i < 50; i++) await s.store.add({ kind: 'text', text: `고정 ${i}` }).then((c) => s.store.pin(c!.id, true))
    await expect(s.pin(idOf(s, '계좌'), true)).rejects.toThrow('50')
  })
})

describe('남기기', () => {
  it('숨긴 것을 남기면 복사한 때 그대로 파일에 적는다. 10분이 지난 것은 남기지 못한다', async () => {
    const s = await on('앞의 것', 'Summer74#')
    const at = s.hidden[0]!.at
    await copy(s, '뒤의 것')
    await s.keep(s.hidden[0]!.id)
    expect([texts(s), s.hidden]).toEqual([['뒤의 것', 'Summer74#', '앞의 것'], []])
    expect(s.store.list()[1]!.at).toBe(at)
    await copy(s, 'Winter81#')
    const id = s.hidden[0]!.id
    clock += HIDE_MS
    await s.keep(id)
    expect(texts(s)).not.toContain('Winter81#')
    expect(texts(await restarted())).toEqual(['뒤의 것', 'Summer74#', '앞의 것'])
  })
  it('숨긴 것은 10분이 지나면 저절로 메모리에서 없어지고 창에 알린다', async () => {
    const s = await on('Summer74#')
    const before = told
    clock += HIDE_MS
    await vi.advanceTimersByTimeAsync(HIDE_MS)
    await s.idle()
    expect([s.hidden, told > before]).toEqual([[], true])
  })
  it('지우는 타이머가 조금 일찍 와도 다시 걸어서 때가 되면 없앤다', async () => {
    const s = await on('Summer74#')
    clock += HIDE_MS - 1
    await vi.advanceTimersByTimeAsync(HIDE_MS)
    expect(s.hidden).toHaveLength(1)
    clock += 1
    await vi.advanceTimersByTimeAsync(1)
    expect(s.hidden).toEqual([])
  })
  it('다시 시도와 비우기가 실패하면 까닭을 알리고 창을 새로 그리게 한다', async () => {
    const s = await on('앞의 것')
    for (const [name, work] of [['retry', () => s.retry()], ['reset', () => s.reset()]] as const) {
      vi.spyOn(s.store, name).mockRejectedValueOnce(Object.assign(new Error('full'), { code: 'ENOSPC' }))
      const before = told
      await expect(work()).rejects.toThrow('지금 모은 것은 그대로 있습니다')
      expect(told).toBeGreaterThan(before)
    }
  })
  it('목록과 전체 보기 어디에도 숨긴 글이 없고, 복사할 수 없다', async () => {
    const s = await on('Summer74#')
    const list = await s.list('', 'all')
    expect([list.rows[0]!.kind, list.rows[0]!.length]).toEqual(['hidden', 9])
    expect(JSON.stringify([list, await s.detail(list.rows[0]!.id), await s.state()])).not.toContain('Summer74')
    await expect(s.copy([list.rows[0]!.id], 'rich')).rejects.toThrow()
    expect([clipboard.written, done]).toEqual([[], []])
  })
})

describe('다시 넣기', () => {
  it('서식까지 또는 글만 넣고 창을 닫는다. 넣은 것은 다시 모으지 않는다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, { text: '보고서 초안', html: '<b>보고서 초안</b>' })
    await copy(s, '다른 것')
    const id = idOf(s, '보고서 초안')
    await s.copy([id], 'rich')
    await notice(s)
    expect([clipboard.written, done]).toEqual([[{ text: '보고서 초안', html: '<b>보고서 초안</b>' }], ['close', 1]])
    expect(texts(s)).toEqual(['다른 것', '보고서 초안'])
    await s.copy([id], 'plain')
    await notice(s)
    expect(clipboard.written[1]).toEqual({ text: '보고서 초안' })
    expect([texts(s), s.hidden]).toEqual([['다른 것', '보고서 초안'], []])
    // 그 뒤에 다른 앱에서 복사한 것은 모은다
    await copy(s, '새로 복사한 것')
    expect(texts(s)[0]).toBe('새로 복사한 것')
  })
  it('윈도우처럼 줄 끝이 바뀌어 읽혀도 내가 넣은 것이다. 남긴 비밀번호를 다시 넣어도 숨긴 줄이 생기지 않는다', async () => {
    const s = await on('첫 줄\n둘째 줄', 'Summer74#')
    await s.keep(s.hidden[0]!.id)
    await s.copy([idOf(s, '첫 줄\n둘째 줄')], 'plain')
    clipboard.set({ text: '첫 줄\r\n둘째 줄' })
    await notice(s)
    await s.copy([idOf(s, 'Summer74#')], 'rich')
    await notice(s)
    expect([texts(s), s.hidden]).toEqual([['Summer74#', '첫 줄\n둘째 줄'], []])
  })
  it('다음 한 번 빼기는 내가 넣은 것에 쓰지 않는다', async () => {
    const s = await on('넣을 것')
    s.pause('once')
    await s.copy([idOf(s, '넣을 것')], 'rich')
    await notice(s)
    expect((await s.state()).once).toBe(true)
    await copy(s, '빼는 것')
    await copy(s, '모으는 것')
    expect(texts(s)).toEqual(['모으는 것', '넣을 것'])
  })
  it('여러 개는 고른 차례로 사이에 넣어 합치고, 그 사이 것을 기억한다. 그림은 빠진다', async () => {
    const s = await on('가', '나')
    await copy(s, { picture: { png: new Uint8Array([1]), thumb: new Uint8Array([2]), width: 3, height: 4 } })
    const image = s.store.list()[0]!.id
    await s.copy([idOf(s, '가'), image, idOf(s, '나')], 'rich', 'comma')
    await notice(s)
    expect(clipboard.written).toEqual([{ text: '가, 나' }])
    expect([settings.get(CLIPS_SEP), (await s.state()).sep, done]).toEqual(['comma', 'comma', ['close', 2]])
    expect(texts(s)).toEqual(['', '나', '가'])
    await expect(s.copy([image, image], 'rich', 'line')).rejects.toThrow()
  })
  it('그림은 그림으로 넣고 다시 모으지 않는다. 글만은 안 된다', async () => {
    const s = service()
    await s.enable('7')
    const picture = { png: new Uint8Array([9, 9]), thumb: new Uint8Array([2]), width: 3, height: 4 }
    await copy(s, { picture })
    const id = s.store.list()[0]!.id
    await s.copy([id], 'rich')
    // 운영체제가 PNG를 다시 만들어 바이트가 달라질 수 있다
    clipboard.set({ picture: { ...picture, png: new Uint8Array([8]) } })
    await notice(s)
    expect([clipboard.written, s.store.list().length]).toEqual([[{ png: new Uint8Array([9, 9]) }], 1])
    await expect(s.copy([id], 'plain')).rejects.toThrow()
    expect(await s.thumb(id)).toBe(`data:image/png;base64,${Buffer.from([2]).toString('base64')}`)
  })
  it('표는 Markdown 표로도 넣는다', async () => {
    const s = await on('품명\t수량\n패널\t3')
    await s.copy([s.store.list()[0]!.id], 'markdown')
    expect(clipboard.written).toEqual([{ text: '| 품명 | 수량 |\n| --- | --- |\n| 패널 | 3 |' }])
    expect((await s.detail(s.store.list()[0]!.id))!.table).toEqual([['품명', '수량'], ['패널', '3']])
  })
  it('적지 못하면 창을 닫지 않고 까닭을 던진다', async () => {
    const s = await on('넣을 것')
    clipboard.write = async () => { throw new Error('denied') }
    await expect(s.copy([idOf(s, '넣을 것')], 'rich')).rejects.toThrow()
    expect(done).toEqual([])
  })
  it('없는 것, 잠긴 동안에는 넣지 않는다', async () => {
    const s = await on('넣을 것')
    const id = idOf(s, '넣을 것')
    await expect(s.copy(['없음'], 'rich')).rejects.toThrow()
    await expect(s.copy([], 'rich')).rejects.toThrow()
    locked = true
    await s.lock()
    await expect(s.copy([id], 'rich')).rejects.toThrow()
    expect(clipboard.written).toEqual([])
  })
})

describe('상태', () => {
  it('너무 큰 것을 넘기면 알리고, 닫거나 다음 것을 남기면 지운다. 회사가 캡처를 끄면 그림을 모으지 않는다고 알린다', async () => {
    const s = await on()
    await copy(s, 'ㄱ'.repeat(100_001))
    expect((await s.state()).big).toBe(true)
    s.dismiss()
    expect((await s.state()).big).toBe(false)
    await copy(s, 'ㄴ'.repeat(100_001))
    await copy(s, '보통 글')
    expect([(await s.state()).big, (await s.state()).pictures]).toEqual([false, true])
    off = true
    expect((await s.state()).pictures).toBe(false)
    expect(readFileSync(join(dir, 'on'), 'utf8')).not.toBe('')
  })
})

describe('보내기', () => {
  it('비밀번호로 보여 숨긴 것은 남기기 전에는 보낼 수 없다', async () => {
    const s = service()
    await s.enable('7')
    await copy(s, 'Zebra!Pass74#')
    const { id } = s.hidden[0]!
    await expect(s.send([id], { type: 'journal' })).rejects.toThrow('복사할 수 없는 것입니다.')
    await expect(s.snip(id, '줄임')).rejects.toThrow('복사할 수 없는 것입니다.')
  })
})
