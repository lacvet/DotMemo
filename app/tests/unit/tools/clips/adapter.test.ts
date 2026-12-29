/** 시험에서는 진짜 클립보드와 키체인을 부를 수 없다 */
import { describe, expect, it, vi } from 'vitest'

const touched = vi.hoisted(() => [] as string[])
const mode = vi.hoisted(() => ({ e2e: true, items: [] as { types: string[]; getType(type: string): Promise<Blob> }[] }))
/** 시험 중이면 부르는 것마다 적고 던진다. 아니면 mode.items를 돌려주는 가짜다 */
vi.mock('electron', () => {
  const real = (name: string): never => {
    touched.push(name)
    throw new Error('real')
  }
  return {
    clipboard: {
      read: async () => (mode.e2e && !process.env['SNOTION_REAL_CLIPS'] ? real('clipboard.read') : mode.items),
      has: async (type: string) => (mode.e2e && !process.env['SNOTION_REAL_CLIPS'] ? real('clipboard.has') : type === 'text/plain'),
      write: async () => real('clipboard.write')
    },
    ClipboardItem: class {},
    safeStorage: new Proxy({}, { get: (_t, key) => () => real(`safeStorage.${String(key)}`) }),
    nativeImage: {
      createFromBuffer: () => (mode.e2e ? real('nativeImage') : { resize: (o: { height: number }) => ({ toPNG: () => Buffer.from([o.height]) }) })
    }
  }
})
vi.mock('../../../../src/main/platform/os', () => ({ get isE2E() { return mode.e2e } }))

import { pngSize, realReads, systemClipboard, systemGuard, systemPeek, systemWrite } from '../../../../src/main/tools/clips/adapter'

describe('시험의 잠금', () => {
  it('진짜 클립보드와 키체인은 부르기 전에 거절한다', async () => {
    expect(() => systemClipboard()).toThrow('not used in tests')
    expect(() => systemPeek()).toThrow('not used in tests')
    await expect(systemWrite({ text: 'x' })).rejects.toThrow('not used in tests')
    const guard = systemGuard()
    await expect(guard.available()).rejects.toThrow('not used in tests')
    await expect(guard.wrap('k')).rejects.toThrow('not used in tests')
    await expect(guard.unwrap(Buffer.from('k'))).rejects.toThrow('not used in tests')
    expect(touched).toEqual([])
  })
  it('진짜 클립보드 스위치는 읽기와 알림만 열고, 적기와 열쇠는 그대로 막는다', async () => {
    process.env['SNOTION_REAL_CLIPS'] = '1'
    try {
      expect(realReads()).toBe(true)
      expect(await systemClipboard().formats()).toEqual([])
      expect(await systemPeek()).toBe(true)
      await expect(systemWrite({ text: 'x' })).rejects.toThrow('not used in tests')
      await expect(systemGuard().wrap('k')).rejects.toThrow('not used in tests')
      expect(touched).toEqual([])
    } finally {
      delete process.env['SNOTION_REAL_CLIPS']
    }
  })
  it('PNG의 크기는 풀지 않고 머리에서 읽는다', () => {
    const png = Buffer.alloc(24)
    png.set([0x89, 0x50, 0x4e, 0x47])
    png.writeUInt32BE(1280, 16)
    png.writeUInt32BE(720, 20)
    expect([pngSize(png), pngSize(Buffer.from('jpg'))]).toEqual([{ width: 1280, height: 720 }, null])
  })
})

const png = (width: number, height: number): Buffer => {
  const b = Buffer.alloc(24)
  b.set([0x89, 0x50, 0x4e, 0x47])
  b.writeUInt32BE(width, 16)
  b.writeUInt32BE(height, 20)
  return b
}
describe('진짜 어댑터의 연결(가짜 Electron)', () => {
  const item = (data: Record<string, string | Buffer>, asked: string[]) => ({
    types: Object.keys(data),
    async getType(type: string) {
      asked.push(type)
      return new Blob([new Uint8Array(Buffer.from(data[type]!))])
    }
  })
  it('형식 목록을 받은 때의 것에서, 부른 것만 읽는다', async () => {
    mode.e2e = false
    const asked: string[] = []
    const flag = 'electron application/osclipboard;format="CanIncludeInClipboardHistory"'
    mode.items = [item({ 'text/plain': '글', 'text/html': '<b>글</b>', 'text/uri-list': 'https://a.example', [flag]: Buffer.from([1, 0, 0, 0]) }, asked)]
    const source = systemClipboard()
    expect(await source.formats()).toEqual(['text/plain', 'text/html', 'text/uri-list', flag])
    expect(asked).toEqual([])
    expect([...await source.flag(flag)]).toEqual([1, 0, 0, 0])
    mode.items = []
    expect([await source.text(), await source.html(), await source.uris()]).toEqual(['글', '<b>글</b>', 'https://a.example'])
    await expect(source.image()).rejects.toThrow()
    mode.e2e = true
  })
  it('그림은 작은 그림을 만들고, 한도를 넘으면 풀지 않는다', async () => {
    mode.e2e = false
    const read = async (width: number, height: number) => {
      mode.items = [item({ 'image/png': png(width, height) }, [])]
      const source = systemClipboard()
      await source.formats()
      return source.image()
    }
    expect(await read(1280, 720)).toMatchObject({ width: 1280, height: 720, thumb: new Uint8Array([84]) })
    expect(await read(10_000, 5000)).toMatchObject({ width: 10_000, thumb: new Uint8Array() })
    mode.e2e = true
  })
})
