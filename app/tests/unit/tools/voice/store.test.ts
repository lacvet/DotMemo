/** 녹음 파일을 기록의 첨부로 옮기는 일. 어느 순간에 꺼져도 소리가 한 벌은 남고, 다시 켜면 마무리된다 */
import { existsSync, readdirSync, readFileSync, truncateSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { MediaFiles } from '../../../../src/main/tools/common/media-files'
import { type Step, VoiceStore } from '../../../../src/main/tools/voice/store'
import { copyMedia, type MediaPort } from '../../../../src/renderer/src/features/tools/common/media'
import { voiceName } from '../../../../src/shared/tools/voice'
import { digest } from '../../../../src/shared/voice-lines'
import { openCore } from '../../services/helpers'
import { makeSound } from './sound'

const me = {}
const BODY = '- 가격\n- 확인\n- 확인\n끝'
const ID = '0a1b2c3d-0000-4000-8000-000000000000'
interface Rig { core: Core; files: MediaFiles; store: VoiceStore; entry: string; name: string; part: string; file: number }
const portOf = (files: MediaFiles): MediaPort => ({ get: (f, a, b) => files.read(f, me, a, b), put: (f, at, bytes) => files.write(f, me, at, bytes) })
/** 녹음하는 중 */
async function rig(step?: (s: Step) => void, core?: Core): Promise<Rig> {
  core ??= await openCore()
  const files = new MediaFiles(core.paths.media)
  const store = new VoiceStore(core, files, step)
  const entry = core.entries.create({ title: '회의', content: BODY }).id
  const name = voiceName(ID, new Date(2026, 11, 25, 10))
  const { id: file, part } = await files.create(name, me)
  core.voices.start({ id: ID, entryId: entry, fileName: name, startedAt: 1000 })
  await makeSound(portOf(files), file, 5, true)
  core.voices.grow(ID, 5000, new Uint8Array(50).fill(99))
  core.voices.place(entry, digest(BODY), [], [0, 1, 2].map((line) => ({ voice: ID, at: line * 1000 + 500, kind: 'line', line })))
  return { core, files, store, entry, name, part, file }
}
/** 녹음하는 창이 하는 일: 시각을 넣어 옮겨 적고 이름을 붙인다 */
async function finish({ files, store, name, part }: Rig): Promise<string> {
  await files.closeAll(me)
  const src = await files.open(part, me)
  const to = await files.create(name, me, true)
  await copyMedia(portOf(files), { from: { file: src.id, bytes: src.bytes }, to: to.id, notes: store.tag(ID, 5000)! })
  await files.close(src.id, me)
  return files.finish(to.id, me)
}
const inMedia = (c: Core): string[] => readdirSync(c.paths.media).toSorted()
const attached = (c: Core, entry: string): string[] => c.attachments.list(entry).map((a) => a.fileName)
/** 다시 켠 앱 */
const again = (c: Core): VoiceStore => new VoiceStore(c, new MediaFiles(c.paths.media))
function whole({ core, entry, name }: Pick<Rig, 'core' | 'entry' | 'name'>): void {
  const [v, ...rest] = core.voices.list(entry)
  expect(rest).toEqual([])
  expect(v).toMatchObject({ state: 'done', fileName: name })
  expect(core.attachments.get(core.voices.sound(v!)!)?.fileName).toBe(name)
  expect(attached(core, entry)).toEqual([name])
  expect(inMedia(core)).toEqual([])
  expect(core.voices.marks(entry).map((m) => m.line)).toEqual([0, 1, 2])
  expect(core.entries.require(entry).content).toBe(BODY)
}

describe('첨부로 옮기기', () => {
  it('끝내면 기록의 첨부가 되고, media에는 남지 않는다', async () => {
    const r = await rig()
    const made = await r.store.keep(ID, await finish(r), r.part, 5000)
    expect(made).toEqual({ id: ID, entryId: r.entry, duration: 5000, where: 'note', file: null })
    whole(r)
  })
  it.each(['named', 'done', 'copied', 'flushed', 'attached', 'removed'] as const)('%s에서 꺼져도 소리가 한 벌은 남고, 다시 켜면 마무리된다', async (at) => {
    const r = await rig((s) => { if (s === at) throw new Error('꺼짐') })
    const name = await finish(r)
    await expect(r.store.keep(ID, name, r.part, 5000)).rejects.toThrow('꺼짐')
    const copies = [...inMedia(r.core), ...attached(r.core, r.entry)]
    expect(copies.length).toBeGreaterThan(0)
    const store = again(r.core)
    const { left } = await store.recover()
    expect(left).toEqual([])
    whole(r)
    // 두 번 해도 같다
    expect(await again(r.core).recover()).toEqual({ left: [], settled: [] })
    whole(r)
  })
  it('다 옮겨 적기 전에 꺼졌으면 쓰던 것을 돌려주고, 만들다 만 것은 치운다', async () => {
    const r = await rig()
    await r.files.closeAll(me)
    writeFileSync(join(r.files.dir, `.만드는중-${r.name}`), '반쯤')
    const files = new MediaFiles(r.core.paths.media)
    await files.sweep()
    const store = new VoiceStore(r.core, files)
    expect(await store.recover()).toEqual({ left: [{ raw: r.part, id: ID }], settled: [] })
    const made = await store.keep(ID, await finish({ ...r, files, store }), r.part, 5000)
    expect(made.where).toBe('note')
    whole(r)
  })
  it('지금 녹음하는 것은 건드리지 않는다', async () => {
    const r = await rig()
    expect(await r.store.recover(ID)).toEqual({ left: [], settled: [] })
    expect(inMedia(r.core)).toEqual([r.part])
    await r.files.closeAll(me)
  })
  it('옮겨 적지 못하면 녹음한 그대로 붙인다', async () => {
    const r = await rig()
    await r.files.closeAll(me)
    expect(await r.store.keepRaw(ID, r.part, 4900)).toMatchObject({ where: 'note', duration: 4900 })
    whole(r)
  })
  it('시작하자마자 꺼져 읽을 것이 없으면 치운다', async () => {
    const r = await rig()
    await r.files.closeAll(me)
    r.core.voices.grow(ID, 300, new Uint8Array(3))
    truncateSync(r.files.path(r.part), 700)
    expect(await r.store.keepRaw(ID, r.part, 0)).toBeNull()
    expect(r.core.voices.list(r.entry)).toEqual([])
    expect(inMedia(r.core)).toEqual([])
  })
})

describe('녹음하는 사이에 기록이 사라져도', () => {
  it('휴지통에 있으면 media에 남기고, 되살려 열면 그때 붙인다', async () => {
    const r = await rig()
    r.core.entries.remove([r.entry])
    const made = await r.store.keep(ID, await finish(r), r.part, 5000)
    expect(made).toMatchObject({ where: 'media', file: r.name, id: ID })
    expect(inMedia(r.core)).toEqual([r.name])
    await r.store.fill(r.entry)
    expect(inMedia(r.core)).toEqual([r.name])
    r.core.entries.restore([r.entry])
    await again(r.core).fill(r.entry)
    whole(r)
  })
  it('영구 삭제했거나 맞추기가 지웠으면 소리만 남긴다. 다시 켜도 지우지 않는다', async () => {
    const r = await rig()
    r.core.entries.remove([r.entry])
    r.core.purge([r.entry])
    expect(r.store.tag(ID, 5000)).toBeNull()
    await r.files.closeAll(me)
    const made = (await r.store.keepRaw(null, r.part, 5000))!
    expect(made).toEqual({ id: null, entryId: null, duration: 5000, where: 'media', file: r.name })
    expect(await again(r.core).recover()).toEqual({ left: [], settled: [] })
    expect(inMedia(r.core)).toEqual([r.name])
  })
  it('복사하는 사이에 영구 삭제해도 소리는 media에 남는다', async () => {
    let core: Core | null = null
    let entry = ''
    const r = await rig((s) => { if (s === 'copied') { core!.entries.remove([entry]); core!.purge([entry]) } })
    core = r.core
    entry = r.entry
    const made = await r.store.keep(ID, await finish(r), r.part, 5000)
    expect(made).toMatchObject({ id: null, where: 'media', file: r.name })
    expect(inMedia(r.core)).toEqual([r.name])
    expect(existsSync(join(r.core.paths.attachments, r.entry, r.name))).toBe(false)
  })
})

describe('기록을 열 때', () => {
  it('첨부만 온 녹음은 파일에 적힌 시각으로 채운다. 태그가 없으면 두고 다시 읽지 않는다', async () => {
    const r = await rig()
    await r.store.keep(ID, await finish(r), r.part, 5000)
    const bytes = readFileSync(r.core.attachments.resolvePath(r.name, r.entry)!)
    const other = await openCore()
    const entry = other.entries.create({ content: `위\n${BODY}` }).id
    other.attachments.addBytes(entry, bytes, r.name, 'audio/mp4')
    const store = again(other)
    await store.fill(entry)
    // 되풀이되는 줄은 본문이 같을 때만 안다
    expect(other.voices.marks(entry).map((m) => [m.at, m.line])).toEqual([[500, 1], [1500, null], [2500, null]])
    other.saveContent(entry, other.entries.require(entry).content, BODY)
    expect(other.voices.list(entry)).toHaveLength(1)
    await store.fill(entry)
    expect(other.voices.list(entry)).toHaveLength(1)
    const plain = other.entries.create({ content: '없음' }).id
    other.attachments.addBytes(plain, Buffer.from('소리가 아닌 것'), r.name, 'audio/mp4')
    await store.fill(plain)
    expect(other.voices.list(plain)).toEqual([])
  })
  it('본문이 녹음한 쪽과 같으면 되풀이되는 줄까지 제자리에 붙는다', async () => {
    const r = await rig()
    await r.store.keep(ID, await finish(r), r.part, 5000)
    const other = await openCore()
    const entry = other.entries.create({ content: BODY }).id
    other.attachments.addBytes(entry, readFileSync(r.core.attachments.resolvePath(r.name, r.entry)!), r.name, 'audio/mp4')
    await again(other).fill(entry)
    expect(other.voices.marks(entry).map((m) => m.line)).toEqual([0, 1, 2])
    expect(other.voices.list(entry)[0]!.levels).toEqual(new Uint8Array(50).fill(99))
  })
  it('파일의 태그에는 시각과 숫자만 있다', async () => {
    const r = await rig()
    const tag = r.store.tag(ID, 5000)!
    for (const word of ['회의', '가격', '확인', r.entry, ID]) expect(tag).not.toContain(word)
    expect(tag).toMatch(/^[\x20-\x7e]*$/)
  })
})
