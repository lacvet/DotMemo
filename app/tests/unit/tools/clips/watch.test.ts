/**
 * 맥의 알림은 이 프로세스가 클립보드의 형식을 들여다본 뒤에 한 번만 온다(Chromium의 pasteboard_changed_observation).
 * 그렇게 구는 가짜 클립보드로, 숨은 창과 흐름을 함께 돌려 계속 모으는지 본다
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeClipboard } from '../../../../src/main/tools/clips/fake'
import { ClipsService } from '../../../../src/main/tools/clips/service'
import { hiddenWindow, type Notices } from '../../../../src/main/tools/clips/watch'

/** 창, 세션, 전원 알림의 흉내. 숨은 창이 말하는 것을 시험이 대신 낸다 */
const shell = vi.hoisted(() => {
  type Fn = (...x: unknown[]) => void
  const emitter = () => {
    const heard = new Map<string, Set<Fn>>()
    return {
      on: (name: string, fn: Fn) => { heard.set(name, (heard.get(name) ?? new Set()).add(fn)) },
      off: (name: string, fn: Fn) => { heard.get(name)?.delete(fn) },
      emit: (name: string, ...x: unknown[]) => { for (const fn of heard.get(name) ?? []) fn(...x) }
    }
  }
  const power = emitter()
  const windows: { gone: boolean; web: ReturnType<typeof emitter> }[] = []
  class BrowserWindow {
    gone = false
    private readonly events = emitter()
    readonly web = emitter()
    readonly webContents = { ...this.web, setWindowOpenHandler: () => {}, debugger: { attach: () => {}, sendCommand: async () => {} } }
    on = this.events.on
    constructor() { windows.push(this) }
    loadURL = async (): Promise<void> => {}
    isDestroyed = (): boolean => this.gone
    destroy = (): void => { this.gone = true }
  }
  return { power, windows, BrowserWindow }
})
vi.mock('electron', () => ({
  BrowserWindow: shell.BrowserWindow, powerMonitor: shell.power,
  session: { fromPartition: () => ({ setPermissionRequestHandler: () => {}, setPermissionCheckHandler: () => {}, on: () => {} }) }
}))
vi.mock('../../../../src/main/net-guard/session', () => ({ guardSession: () => {} }))

let dir: string
let clipboard: FakeClipboard
let notices: Notices
beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'clips-w-')), 'Clips')
  clipboard = new FakeClipboard()
  notices = hiddenWindow({ url: 'x://clips-watch.html', test: true, peek: () => clipboard.peek() })
})
afterEach(() => {
  notices.stop()
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

/** 지금 듣는 숨은 창이 '바뀌었다'고 말한다 */
const say = (): void => shell.windows.findLast((w) => !w.gone)?.web.emit('console-message', { message: 'changed' })
/** 다른 앱이 복사한다. 알림은 들여다본 뒤에만 온다 */
const put = (text: string): void => {
  clipboard.set({ text })
  if (clipboard.notifies()) say()
}

async function turnedOn(): Promise<{ service: ClipsService; copy: (text: string) => Promise<void>; kept: () => string[] }> {
  const settings = new Map<string, string>()
  const service = new ClipsService({
    host: {
      isLocked: () => false, isQuitting: () => false, isOff: () => false, holdKey: () => null, letKey: () => {},
      core: { settings: { get: (k, f) => settings.get(k) ?? f, setMany: (v) => { for (const [k, y] of Object.entries(v)) settings.set(k, y) } } }
    },
    dir: () => dir, source: () => clipboard, write: (o) => clipboard.write(o), now: () => Date.now(), delay: 0, startDelay: 0,
    guard: { available: async () => true, wrap: async (p) => Buffer.from(p), unwrap: async (d) => ({ value: d.toString(), rewrap: false }) },
    records: { core: () => ({ snippets: { all: () => ({}) } }) as never, flush: async () => null }, mac: true,
    openPaste: () => {}, showKeys: () => {}, showCompany: () => {}, policyRead: async () => {}, company: () => null, windows: async () => null,
    notices, panel: { open: () => {}, close: () => {}, tell: () => {}, stay: () => {}, said: () => {} }
  })
  await service.enable('7')
  const copy = async (text: string): Promise<void> => {
    put(text)
    await new Promise((done) => setTimeout(done, 5))
    await service.idle()
  }
  return { service, copy, kept: () => service.store.list().map((c) => c.text).reverse() }
}

describe('맥의 알림', () => {
  it('켠 직후의 첫 복사부터, 잇달아 모은다', async () => {
    const { copy, kept } = await turnedOn()
    await copy('하나')
    await copy('둘')
    await copy('셋')
    expect(kept()).toEqual(['하나', '둘', '셋'])
  })
  it('멈췄다가 다시 모은다', async () => {
    const { service, copy, kept } = await turnedOn()
    service.pause('10')
    await copy('멈춘 동안')
    await copy('멈춘 동안 둘')
    service.pause('none')
    await copy('다시')
    expect(kept()).toEqual(['다시'])
  })
  it('다음 하나만 뺀 뒤에도 모은다', async () => {
    const { service, copy, kept } = await turnedOn()
    service.pause('once')
    await copy('빼는 것')
    await copy('그다음')
    expect(kept()).toEqual(['그다음'])
  })
  it('잠갔다 푼 뒤에도 모은다', async () => {
    const { service, copy, kept } = await turnedOn()
    await copy('앞')
    await service.lock()
    await copy('잠긴 동안')
    await service.unlock()
    await copy('뒤')
    expect(kept()).toEqual(['앞', '뒤'])
  })
  it('말없이 끊긴 것은 잠자기에서 깨거나 다시 들으라 하면 돌아온다', async () => {
    const { copy, kept } = await turnedOn()
    clipboard.notifies()
    await copy('놓친 것')
    shell.power.emit('resume')
    await copy('깬 뒤')
    clipboard.notifies()
    notices.again()
    await copy('다시 들은 뒤')
    expect(kept()).toEqual(['깬 뒤', '다시 들은 뒤'])
  })
  it('들여다보는 것이 실패해도 알림은 이어진다', async () => {
    for (const fail of [(): void => { throw new Error('no') }, async (): Promise<void> => { throw new Error('no') }]) {
      const changed = vi.fn()
      const w = hiddenWindow({ url: 'x://clips-watch.html', test: true, peek: fail })
      await w.start(changed, () => {})
      say()
      say()
      expect(changed).toHaveBeenCalledTimes(2)
      w.stop()
    }
  })
  it('비운 뒤 늦게 채우는 복사로 끊겨도, 채운 뒤에 다시 듣는다', async () => {
    vi.useFakeTimers()
    try {
      for (const fill of [5, 200, 1200]) {
        const heard = vi.fn()
        const w = hiddenWindow({ url: 'x://clips-watch.html', test: true, peek: () => clipboard.peek() })
        await w.start(heard, () => {})
        put('비움')
        // 채우면 들여다본 것이 헛일이 된다. 이때는 알림이 오지 않는다
        await vi.advanceTimersByTimeAsync(fill)
        clipboard.notifies()
        await vi.advanceTimersByTimeAsync(1600)
        put('다음')
        expect(heard, `${fill}ms 뒤에 채움`).toHaveBeenCalledTimes(2)
        w.stop()
      }
    } finally {
      vi.useRealTimers()
    }
  })
  it('까닭 없이 끊겨도 10초 안에 돌아오고, 그만 들으면 멈춘다', async () => {
    vi.useFakeTimers()
    try {
      const heard = vi.fn(), peek = vi.fn(() => clipboard.peek())
      const w = hiddenWindow({ url: 'x://clips-watch.html', test: true, peek })
      await w.start(heard, () => {})
      clipboard.notifies()
      put('놓침')
      expect(heard).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(10_000)
      put('돌아옴')
      expect(heard).toHaveBeenCalledTimes(1)
      w.stop()
      const n = peek.mock.calls.length
      await vi.advanceTimersByTimeAsync(60_000)
      expect(peek).toHaveBeenCalledTimes(n)
    } finally {
      vi.useRealTimers()
    }
  })
  it('듣지 않는 동안에는 클립보드에 손대지 않는다', async () => {
    const peek = vi.fn()
    const w = hiddenWindow({ url: 'x://clips-watch.html', test: true, peek })
    w.again()
    await w.start(() => {}, () => {})
    expect(peek).toHaveBeenCalledTimes(1)
    w.stop()
    w.again()
    shell.power.emit('resume')
    expect(peek).toHaveBeenCalledTimes(1)
  })
})
