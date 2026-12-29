/** 받아쓴 글이 있는 녹음을 두 컴퓨터가 맞춘다(계획 7절). 자료 형식과 합치는 규칙은 바꾸지 않는다 */
import { readdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { keepTranscript } from '../../../../src/main/tools/voice/transcript'
import { home, type Pc, settle, team } from '../../sync/team'
import { checkout, has } from '../../services/old'
import { openCore, tempDir } from '../../services/helpers'
import { BODY, type Rig, rig, tape, wrap } from '../voice/rig'

const TEXT = (who: string): string => `WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n${who}이 받아쓴 글\n`
/** 기록에 붙은 파일의 이름과 내용. 파일이 없으면 null */
const files = ({ core }: { core: Core }, entry: string): Record<string, string | null> => Object.fromEntries(core.attachments.list(entry).map((a) => {
  const f = core.attachments.resolvePath(a.filePath, a.entryId)
  return [a.fileName, f && readFileSync(f, 'utf8')]
}))

async function pair(): Promise<{ a: Pc; b: Pc; ra: Rig; rb: Rig; id: string }> {
  const [a, b] = await team(['a', 'b']) as [Pc, Pc]
  const ra = await rig(a.core)
  const rb = await rig(b.core)
  return { a, b, ra, rb, id: ra.entry }
}
/** a가 녹음해 둘이 맞춘다. 녹음의 첨부 이름을 준다 */
async function taped(p: { a: Pc; b: Pc; ra: Rig; id: string }): Promise<string> {
  const made = await tape(p.ra)
  await wrap(p.ra, made.name, made.file)
  await settle(p.a, p.b)
  return p.a.core.attachments.list(p.id)[0]!.fileName
}
const names = (core: Core, id: string): string[] => core.attachments.list(id).map((a) => a.fileName).sort()
const shown = async (r: Rig, id: string): Promise<{ name: string; sound: boolean; text: string | null }[]> => (await r.shelf.list(id)).voices.map((v) => ({
  name: v.name, sound: v.url !== null, text: v.transcript && r.core.attachments.get(v.transcript)!.fileName
}))

describe('두 컴퓨터', () => {
  it('따로 받아쓰면 각자 제 글이 짝이고, 받은 글은 곁에 남아 아무것도 잃지 않는다', async () => {
    const p = await pair()
    const name = await taped(p)
    const text = name.replace('.m4a', '.vtt')
    keepTranscript(p.a.core, p.id, name, TEXT('a'))
    keepTranscript(p.b.core, p.id, name, TEXT('b'))
    await settle(p.a, p.b)
    for (const [pc, r, mine, theirs] of [[p.a, p.ra, 'a', 'b'], [p.b, p.rb, 'b', 'a']] as const) {
      const got = files(pc, p.id)
      expect(got[text]).toBe(TEXT(mine))
      expect(Object.values(got)).toContain(TEXT(theirs))
      expect((await shown(r, p.id)).map((v) => [v.sound, v.text])).toEqual([[true, text]])
    }
  })
  it('같은 글을 받아쓰면 한 벌만 남거나 두 벌이어도 내용이 같다', async () => {
    const p = await pair()
    const name = await taped(p)
    keepTranscript(p.a.core, p.id, name, TEXT('둘'))
    keepTranscript(p.b.core, p.id, name, TEXT('둘'))
    await settle(p.a, p.b)
    for (const pc of [p.a, p.b]) for (const [f, x] of Object.entries(files(pc, p.id))) if (f.endsWith('.vtt')) expect(x).toBe(TEXT('둘'))
  })
  it('글만 온 녹음은 소리 없는 녹음으로 보인다', async () => {
    const p = await pair()
    const name = await taped(p)
    await p.ra.shelf.list(p.id)
    keepTranscript(p.a.core, p.id, name, TEXT('a'))
    p.a.core.attachments.remove(p.a.core.attachments.list(p.id).find((x) => x.fileName === name)!.id)
    await settle(p.a, p.b)
    expect(names(p.b.core, p.id)).toEqual([name.replace('.m4a', '.vtt')])
    expect(p.b.core.voices.any(p.id)).toBe(true)
    expect(await shown(p.rb, p.id)).toEqual([{ name, sound: false, text: name.replace('.m4a', '.vtt') }])
  })
  it('글이 소리 파일보다 먼저 와도 글과 함께 보이고, 파일이 오면 들린다', async () => {
    const p = await pair()
    const made = await tape(p.ra)
    await wrap(p.ra, made.name, made.file)
    const name = p.a.core.attachments.list(p.id)[0]!.fileName
    keepTranscript(p.a.core, p.id, name, TEXT('a'))
    await p.a.sync()
    // 소리 파일만 아직 폴더에 오지 않았다
    const sound = home(p.a, 'files')
    const file = readdirSync(sound, { recursive: true, encoding: 'utf8' }).map((f) => join(sound, f)).filter((f) => statSync(f).isFile() && !readFileSync(f, 'utf8').startsWith('WEBVTT'))
    expect(file).toHaveLength(1)
    const away = join(tempDir(), '늦음')
    renameSync(file[0]!, away)
    await settle(p.b)
    const before = await shown(p.rb, p.id)
    // 글이 먼저 오면 소리 없는 녹음으로 보인다
    expect(before).toEqual([{ name, sound: false, text: name.replace('.m4a', '.vtt') }])
    renameSync(away, file[0]!)
    await settle(p.b)
    expect(await shown(p.rb, p.id)).toEqual([{ name, sound: true, text: name.replace('.m4a', '.vtt') }])
  })
})

/** 5.26.0(받아쓰기를 모르는 앱)과 폴더 하나를 함께 쓴다 */
const OLD = '725d0318'
async function oldPc(name: string, shared: string): Promise<{ core: Core; sync(): Promise<unknown> }> {
  const dir = checkout(OLD)
  const at = <T>(path: string): Promise<T> => import(/* @vite-ignore */ join(dir, 'src/main', path)) as Promise<T>
  const { Core } = await at<typeof import('../../../../src/main/core')>('core.ts')
  const { DataPaths } = await at<typeof import('../../../../src/main/db/paths')>('db/paths.ts')
  const { SyncStore } = await at<typeof import('../../../../src/main/services/sync/store')>('services/sync/store.ts')
  const { SyncFolder } = await at<typeof import('../../../../src/main/services/sync/folder')>('services/sync/folder.ts')
  const { SyncEngine } = await at<typeof import('../../../../src/main/services/sync/engine')>('services/sync/engine.ts')
  const core = await Core.open(new DataPaths('', tempDir()), { userName: '시험' })
  const store = new SyncStore(core)
  store.setup('t')
  const folder = new SyncFolder(shared, '01d000000001')
  const mark = await folder.create()
  // 앱처럼 맞출 때마다 새 엔진을 만든다
  return { core, sync: () => new SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {} }).run(mark) }
}

describe.skipIf(!has(OLD))('한쪽이 5.26.0', () => {
  it('글은 보통 첨부로 가고, 그 컴퓨터가 고쳐 보내도 짝과 녹음이 남는다', async () => {
    const [a] = await team(['새']) as [Pc]
    const old = await oldPc('예전', a.folder.root)
    const ra = await rig(a.core)
    const made = await tape(ra)
    await wrap(ra, made.name, made.file)
    const name = a.core.attachments.list(ra.entry)[0]!.fileName
    const text = name.replace('.m4a', '.vtt')
    keepTranscript(a.core, ra.entry, name, TEXT('a'))
    for (let i = 0; i < 3; i++) {
      await a.sync()
      await old.sync()
    }
    expect(names(old.core, ra.entry)).toEqual([name, text].sort())
    old.core.saveContent(ra.entry, BODY, `${BODY}\n예전 앱에서 고침`)
    for (let i = 0; i < 3; i++) {
      await old.sync()
      await a.sync()
    }
    expect(a.core.entries.require(ra.entry).content).toContain('예전 앱에서 고침')
    expect(files(a, ra.entry)[text]).toBe(TEXT('a'))
    expect((await shown(ra, ra.entry)).map((v) => [v.sound, v.text])).toEqual([[true, text]])
  }, 120_000)
})
