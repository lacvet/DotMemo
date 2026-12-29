/** 회의 녹음, 화면 녹화, 영상 내보내기가 시작되면 받아쓰기에 알린다. 알리면 엔진이 바로 꺼진다(job.test) */
import { EventEmitter } from 'node:events'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserWindow } from 'electron'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { capturing } from '../../../../src/main/tools/common/busy'
import { tempDir } from '../../services/helpers'
import { rig, tape, told, wrap } from '../voice/rig'

vi.mock('electron', () => ({ shell: { trashItem: vi.fn(async () => {}) } }))
const { MediaFiles } = await import('../../../../src/main/tools/common/media-files')
const { RecordService } = await import('../../../../src/main/tools/record/service')
const { Outs } = await import('../../../../src/main/tools/video/outs')

afterEach(() => expect(capturing.now()).toBeNull())

/** 부르는 것을 모두 받아 주는 창 */
function win(): BrowserWindow {
  const e = new EventEmitter()
  let gone = false
  const destroy = (): void => { if (!gone) { gone = true; e.emit('closed') } }
  const own: Record<string, unknown> = {
    webContents: { on: () => {}, send: () => {} }, isDestroyed: () => gone, getBounds: () => ({ x: 0, y: 0, width: 10, height: 10 }), destroy, close: destroy,
    on: (...a: Parameters<EventEmitter['on']>) => e.on(...a), once: (...a: Parameters<EventEmitter['once']>) => e.once(...a)
  }
  return new Proxy(own, { get: (t, k) => t[k as string] ?? (() => {}) }) as unknown as BrowserWindow
}

describe('회의 녹음', () => {
  it('막대를 띄우는 순간부터 끝맺을 때까지다. 안내만 띄운 동안은 아니다', async () => {
    const r = await rig()
    await r.service.start(r.entry, r.asker)
    expect(capturing.now()).toBe('voice')
    r.service.tell(told('ask'))
    expect(capturing.now()).toBeNull()
    r.service.cancel()
    const made = await tape(r)
    for (const phase of ['live', 'paused', 'finishing'] as const) {
      r.service.tell(told(phase))
      expect(capturing.now()).toBe('voice')
    }
    await wrap(r, made.name, made.file)
    r.service.close()
    expect(capturing.now()).toBeNull()
  })
  it('마이크를 열지 못하면 놓고, 창이 죽어도 놓는다', async () => {
    const r = await rig()
    r.settings.setMany({ v5_tool_voice_told: 'true' })
    await r.service.start(r.entry, r.asker)
    r.service.tell(told('trouble', '마이크 없음'))
    expect(capturing.now()).toBeNull()
    r.service.cancel()
    await r.service.start(r.entry, r.asker)
    r.dock().crash()
    r.dock().emit('closed')
    await vi.waitFor(() => expect(capturing.now()).toBeNull())
  })
})

describe('화면 녹화', () => {
  const monitor = { id: '0', bounds: { x: 0, y: 0, width: 900, height: 600 }, workArea: { x: 0, y: 0, width: 900, height: 600 }, width: 900, height: 600 }
  const service = (dir: string) => {
    const host = {
      core: { settings: { get: () => undefined, setMany: () => {} } }, isLocked: () => false, isOff: () => false, isQuitting: () => false, isMoving: () => false, onLock: () => {}, onQuit: () => {},
      openWindow: win, hideWindows: () => null, showMain: () => {}, received: () => ({ files: [], work: null, pictures: [] }), keepWork: () => {}, dropWork: () => {}, openFile: () => false
    }
    const eye = { granted: () => true, monitors: () => [monitor], cursor: () => ({ x: 1, y: 1 }), soundOk: false, unseen: true }
    return new RecordService(host as never, eye as never, new MediaFiles(dir), { quiet: true, loopback: false, room: () => 1e12 })
  }
  it('세는 때부터 마무리까지다. 고르는 동안과 끝 화면은 아니다', async () => {
    const s = service(tempDir())
    await s.start('again', 'alone')
    expect(capturing.now()).toBeNull()
    for (const phase of ['count', 'live', 'paused', 'finishing'] as const) {
      s.tell(phase)
      expect(capturing.now()).toBe('screen')
    }
    s.tell('done')
    expect(capturing.now()).toBeNull()
    s.tell('live')
    s.close()
    expect(capturing.now()).toBeNull()
  })
})

describe('영상을 만드는 중', () => {
  it('새 영상 파일을 쓰는 동안이다. 녹음(.m4a)과 읽기는 아니다', async () => {
    const files = new MediaFiles(tempDir())
    const owner = {}
    const sound = await files.create('voice_1.m4a', owner)
    expect(capturing.now()).toBeNull()
    const video = await files.create('record_1.mp4', owner, true)
    expect(capturing.now()).toBe('video')
    await files.write(video.id, owner, 0, new Uint8Array(8))
    await files.finish(video.id, owner)
    expect(capturing.now()).toBeNull()
    await files.closeAll(owner)
    expect(sound.id).toBeGreaterThan(0)
    const dropped = await files.create('record_2.mp4', owner, true)
    await files.close(dropped.id, owner)
    expect(capturing.now()).toBeNull()
  })
  it('밖에 저장하는 것은 만드는 동안이고, 그만두면 놓는다', async () => {
    const dir = tempDir()
    const outs = new Outs({ add: async () => {}, drop: async () => {} } as never)
    const save = (name: string) => async (writing: (part: string) => Promise<void>) => {
      const part = join(dir, `${name}.part`)
      writeFileSync(part, '')
      await writing(part)
      return part
    }
    const made = (await outs.toHost(save('a')))!
    expect(capturing.now()).toBe('video')
    await outs.write(made, 0, new Uint8Array(8))
    await outs.keep(made, 8)
    expect(capturing.now()).toBeNull()
    const stopped = (await outs.toHost(save('b')))!
    await outs.stop(stopped)
    expect(capturing.now()).toBeNull()
  })
})
