/** 받아쓰기 파일(모델) 고르기, 확인, 지우기(계획 5절). 작은 가짜 파일로 한다 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { type ModelDisk, ModelStore, realDisk, SpeechSetup, usesPretend } from '../../../../src/main/tools/common/speech/model'
import { mergeRules, type PolicySource } from '../../../../src/shared/company'
import { SPEECH_MODEL } from '../../../../src/shared/tools/speech'
import { tempDir } from '../../services/helpers'

const BYTES = Buffer.alloc(300_000, 7)
const SPEC = { file: 'm.gguf', size: BYTES.length, sha256: createHash('sha256').update(BYTES).digest('hex') }
const give = (bytes: Buffer): string => {
  const p = join(tempDir(), 'picked.gguf')
  writeFileSync(p, bytes)
  return p
}
const make = (disk: Partial<ModelDisk> = {}): { store: ModelStore; dir: string } => {
  const dir = join(tempDir(), 'Speech')
  return { store: new ModelStore(() => dir, SPEC, { ...realDisk, ...disk }), dir }
}
const inside = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir) : [])

describe('고르기', () => {
  it('맞는 파일은 제 이름으로 둔다', async () => {
    const { store, dir } = make()
    expect(await store.ready()).toBe(false)
    expect(inside(dir)).toEqual([])
    expect(await store.install(give(BYTES))).toBeNull()
    expect(await store.ready()).toBe(true)
    expect(inside(dir)).toEqual(['m.gguf'])
    expect(readFileSync(store.path).equals(BYTES)).toBe(true)
    expect(store.copied).toBeNull()
  })
  it('크기가 다르면 복사하지 않는다', async () => {
    const { store, dir } = make({ sink: async () => { throw new Error('복사하면 안 된다') } })
    expect(await store.install(give(BYTES.subarray(1)))).toBe('size')
    expect(inside(dir)).toEqual([])
  })
  it('해시가 다르면 남기지 않고, 앞에 둔 파일은 그대로다', async () => {
    const { store, dir } = make()
    await store.install(give(BYTES))
    expect(await store.install(give(Buffer.alloc(BYTES.length, 8)))).toBe('hash')
    expect(inside(dir)).toEqual(['m.gguf'])
    expect(readFileSync(store.path).equals(BYTES)).toBe(true)
  })
  it('없는 파일과 읽지 못하는 것은 읽지 못했다고 한다', async () => {
    const { store, dir } = make()
    expect(await store.install(join(tempDir(), '없음.gguf'))).toBe('read')
    const folder = join(tempDir(), 'dir.gguf')
    mkdirSync(folder)
    expect(await store.install(folder)).toBe('size')
    expect(inside(dir)).toEqual([])
  })
  it('남은 자리가 모자라면 시작하지 않는다', async () => {
    const { store, dir } = make({ free: async () => SPEC.size - 1 })
    expect(await store.install(give(BYTES))).toBe('space')
    expect(inside(dir)).toEqual([])
  })
  it('쓰다가 디스크가 차면 조각을 지운다', async () => {
    const { store, dir } = make({
      sink: async (path) => {
        const real = await realDisk.sink(path)
        return { ...real, write: async () => { throw Object.assign(new Error('full'), { code: 'ENOSPC' }) } }
      }
    })
    expect(await store.install(give(BYTES))).toBe('space')
    expect(inside(dir)).toEqual([])
  })
  it('복사 도중에 꺼지면 다음에 볼 때 조각을 지운다', async () => {
    const { store, dir } = make()
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${store.path}.part`, BYTES.subarray(0, 1000))
    expect(await store.ready()).toBe(false)
    expect(inside(dir)).toEqual([])
  })
  it('복사하는 동안 얼마나 했는지 알리고, 그만두면 아무것도 남지 않는다. 그동안 다시 고른 것은 받지 않는다', async () => {
    const seen: (number | null)[] = []
    let stop = false
    const { store, dir } = make({
      sink: async (path) => {
        const real = await realDisk.sink(path)
        return {
          ...real,
          write: async (bytes) => {
            await real.write(bytes)
            expect(await store.ready()).toBe(false)
            expect(await store.install(give(BYTES))).toBeNull()
            seen.push(store.copied)
            if (stop) store.cancel()
          }
        }
      }
    })
    await store.install(give(BYTES))
    expect(seen.length).toBeGreaterThan(1)
    expect(seen).toEqual([...seen].sort((a, b) => a! - b!))
    stop = true
    await store.remove()
    seen.length = 0
    expect(await store.install(give(BYTES))).toBeNull()
    expect(seen).toHaveLength(1)
    expect(inside(dir)).toEqual([])
    expect(store.copied).toBeNull()
  })
  it('파일을 바꾸거나 지우기 전에 열고 있는 쪽이 놓는다(윈도우는 열린 파일을 바꾸지 못한다)', async () => {
    const dir = join(tempDir(), 'Speech')
    const seen: string[][] = []
    const store = new ModelStore(() => dir, SPEC, realDisk, async () => void seen.push(inside(dir)))
    await store.install(give(BYTES))
    await store.remove()
    expect(seen).toEqual([['m.gguf.part'], ['m.gguf']])
    seen.length = 0
    await store.install(give(Buffer.alloc(BYTES.length, 8)))
    expect(seen).toEqual([])
  })
  it('남은 조각은 부른 그 자리에서 지운다. 바로 뒤에 시작한 복사의 조각을 지우지 않게', async () => {
    const { store, dir } = make()
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${store.path}.part`, 'x')
    const looked = store.ready()
    expect(inside(dir)).toEqual([])
    expect(await store.install(give(BYTES))).toBeNull()
    await looked
    expect(await store.ready()).toBe(true)
  })
  it('지우면 없어지고, 없는 것을 지워도 된다', async () => {
    const { store, dir } = make()
    await store.remove()
    await store.install(give(BYTES))
    await store.remove()
    expect(inside(dir)).toEqual([])
    expect(await store.ready()).toBe(false)
  })
  it('크기가 달라진 파일은 없는 것으로 본다', async () => {
    const { store } = make()
    await store.install(give(BYTES))
    writeFileSync(store.path, 'x')
    expect(await store.ready()).toBe(false)
  })
})

describe('정책과 함께', () => {
  const setup = (sources: PolicySource[], source = give(BYTES)) => {
    const { store, dir } = make()
    let asked = 0
    let read = false
    const rules = mergeRules(sources, { on: false, hosts: [] })
    const host = { policyRead: async () => void (read = true), isOff: (what: string) => !read || rules.off.includes(what as never) }
    return { dir, asked: () => asked, api: new SpeechSetup(host, store, async () => (asked++, source)) }
  }
  const file = (policy: PolicySource['policy']): PolicySource => ({ path: 'p', policy, error: policy ? null : '읽지 못함', unknown: [] })

  it('정책을 다 읽은 뒤에 답하고, 고른 파일을 둔다', async () => {
    const { api } = setup([])
    expect(await api.model()).toEqual({ off: false, ready: false, size: SPEC.size, copied: null, fail: null })
    expect(await api.pickModel(null)).toMatchObject({ ready: true, fail: null })
    expect(await api.removeModel()).toMatchObject({ ready: false })
  })
  it('고르지 않고 닫으면 그대로다. 받지 못한 까닭은 다음에 고를 때까지 남는다', async () => {
    const { api } = setup([], give(Buffer.from('x')))
    expect(await api.pickModel(null)).toMatchObject({ ready: false, fail: 'size' })
    expect(await api.model()).toMatchObject({ fail: 'size' })
    const none = setup([], null as never)
    expect(await none.api.pickModel(null)).toMatchObject({ ready: false, fail: null })
  })
  it('받지 못한 까닭에 고른 파일의 크기나 남은 자리를 함께 알린다', async () => {
    const { api } = setup([], give(Buffer.from('xyz')))
    expect(await api.pickModel(null)).toMatchObject({ fail: 'size', got: 3 })
    const tight = new SpeechSetup({ policyRead: async () => {}, isOff: () => false }, make({ free: async () => 7 }).store, async () => give(BYTES))
    expect(await tight.pickModel(null)).toMatchObject({ fail: 'space', got: 7 })
  })
  it.each([
    ['transcribe를 끔', file({ version: 1, transcribe: 'off' })],
    ['녹음을 끔', file({ version: 1, voice: 'off' })],
    ['마이크를 끔', file({ version: 1, microphone: 'off' })],
    ['정책을 읽지 못함', file(null)]
  ])('%s: 고르는 창을 열지 않는다', async (_name, source) => {
    const { api, asked, dir } = setup([source])
    expect(await api.model()).toMatchObject({ off: true, ready: false })
    expect(await api.pickModel(null)).toMatchObject({ off: true, ready: false })
    expect(asked()).toBe(0)
    expect(inside(dir)).toEqual([])
  })
  it('정해진 파일의 크기와 해시', () => {
    expect([SPEECH_MODEL.size, SPEECH_MODEL.sha256.slice(0, 8)]).toEqual([504_498_240, '190d17c4'])
  })
})

describe('시험용 가짜 받아쓰기', () => {
  it('설치한 앱에서는 시험 표시를 켜고 열어도 쓰지 않는다', () => {
    expect(usesPretend({ packaged: true, e2e: true, mode: undefined })).toBe(false)
    expect(usesPretend({ packaged: false, e2e: false, mode: undefined })).toBe(false)
    expect(usesPretend({ packaged: false, e2e: true, mode: 'real' })).toBe(false)
    expect(usesPretend({ packaged: false, e2e: true, mode: undefined })).toBe(true)
  })
})
