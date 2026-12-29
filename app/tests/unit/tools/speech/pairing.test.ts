/** 녹음과 받아쓴 글의 짝: 지우기, 되돌리기, 합치기, 백업, 내보내기 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { mergeEntries } from '../../../../src/main/repos/merge-entries'
import { Exporter } from '../../../../src/main/services/export/entry-files'
import { keepTranscript, pairOf } from '../../../../src/main/tools/voice/transcript'
import { readTranscript } from '../../../../src/shared/tools/transcript'
import type { Attachment } from '../../../../src/shared/types'
import { service, tempDir } from '../../services/helpers'
import { type Rig, rig, tape, wrap } from '../voice/rig'

const TEXT = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n받아쓴 글\n'
const NAME = 'voice_20261226_140003_ab12cd34.m4a'
const VTT = 'voice_20261226_140003_ab12cd34.vtt'
const list = (r: Rig, id = r.entry): string[] => r.core.attachments.list(id).map((a) => a.fileName).sort()
/** 녹음 하나와 받아쓴 글 */
async function written(): Promise<{ r: Rig; name: string; text: string; id: string }> {
  const r = await rig()
  const made = await tape(r)
  await wrap(r, made.name, made.file)
  const name = list(r)[0]!
  keepTranscript(r.core, r.entry, name, TEXT)
  return { r, name, text: name.replace('.m4a', '.vtt'), id: (await r.shelf.list(r.entry)).voices[0]!.id }
}
const shown = async (r: Rig): Promise<{ sound: boolean; text: boolean }[]> => (await r.shelf.list(r.entry)).voices.map((v) => ({ sound: v.url !== null, text: v.transcript !== null }))
const file = (name: string, id = name): Attachment => ({ id, fileName: name }) as Attachment

describe('짝 짓기', () => {
  it('확장자만 다른 이름이 짝이고, 그것이 없으면 글자가 붙은 것 하나다', () => {
    expect(pairOf([file(VTT), file(VTT.replace('.vtt', '_0f1e2d3c.vtt'))], NAME)!.fileName).toBe(VTT)
    expect(pairOf([file(VTT.replace('.vtt', '_0f1e2d3c.vtt'))], NAME)!.fileName).toContain('_0f1e2d3c')
    expect(pairOf([file(VTT.replace('.vtt', '_1.vtt')), file(VTT.replace('.vtt', '_2.vtt'))], NAME)).toBeNull()
    expect(pairOf([file('voice_20261226_140003_ffffffff.vtt'), file('회의.vtt')], NAME)).toBeNull()
  })
  it('다른 녹음과 이름이 꼭 같은 글은 그 녹음의 것이다', () => {
    const copy = NAME.replace('.m4a', '_1.m4a')
    expect(pairOf([file(NAME), file(copy), file(VTT.replace('.vtt', '_1.vtt'))], NAME)).toBeNull()
  })
})

describe('받아쓴 글 두기', () => {
  it('다시 받아쓰면 앞의 글은 첨부 휴지통에 남고, 같은 글이면 그대로다', async () => {
    const { r, name, text } = await written()
    const first = r.core.attachments.list(r.entry).find((a) => a.fileName === text)!
    expect(keepTranscript(r.core, r.entry, name, TEXT).id).toBe(first.id)
    expect(r.core.attachments.trash()).toEqual([])
    keepTranscript(r.core, r.entry, name, `${TEXT}\n00:00:03.000 --> 00:00:04.000\n새 줄\n`)
    expect(list(r)).toEqual([name, text].sort())
    expect(r.core.attachments.trash()).toHaveLength(1)
  })
})

describe('글을 두지 못할 때', () => {
  it.each([['디스크가 참', 'ENOSPC'], ['파일이 잠김', 'EBUSY']])('%s: 앞의 글을 되돌리고 오류를 올린다', async (_name, code) => {
    const { r, name, text } = await written()
    const stop = vi.spyOn(r.core.attachments, 'addBytes').mockImplementation(() => { throw Object.assign(new Error('못 씀'), { code }) })
    expect(() => keepTranscript(r.core, r.entry, name, `${TEXT}새 글\n`)).toThrow('못 씀')
    stop.mockRestore()
    expect(list(r)).toEqual([name, text].sort())
    expect(r.core.attachments.trash()).toEqual([])
    const at = r.core.attachments.list(r.entry).find((a) => a.fileName === text)!
    expect(readFileSync(r.core.attachments.resolvePath(at.filePath, r.entry)!, 'utf8')).toBe(TEXT)
  })
  it('쓰다 만 첨부 파일은 남지 않는다', async () => {
    const r = await rig()
    const stop = vi.spyOn(r.core.db, 'run').mockImplementation(() => { throw new Error('적지 못함') })
    expect(() => r.core.attachments.addBytes(r.entry, Buffer.from(TEXT), VTT, 'text/vtt')).toThrow('적지 못함')
    stop.mockRestore()
    expect(list(r)).toEqual([])
    expect(r.core.attachments.addBytes(r.entry, Buffer.from(TEXT), VTT, 'text/vtt').fileName).toBe(VTT)
  })
})

describe('소리만 지우기', () => {
  it('글이 남고, 실행 취소하면 소리가 돌아온다', async () => {
    const { r, name, text, id } = await written()
    r.shelf.toss(id)
    expect(list(r)).toEqual([text])
    expect(await shown(r)).toEqual([{ sound: false, text: true }])
    expect(r.core.voices.any(r.entry)).toBe(true)
    r.shelf.untoss(id)
    expect(list(r)).toEqual([name, text].sort())
    expect(await shown(r)).toEqual([{ sound: true, text: true }])
  })
  it('소리와 글을 함께 지우면 띠가 사라지고, 실행 취소하면 둘 다 돌아온다', async () => {
    const { r, name, text, id } = await written()
    r.core.attachments.addBytes(r.entry, Buffer.from(`${TEXT}다른 컴퓨터\n`), text.replace('.vtt', '_0f1e2d3c.vtt'), 'text/vtt')
    r.shelf.toss(id, 'both')
    expect(list(r)).toEqual([])
    expect(await shown(r)).toEqual([])
    expect(r.core.voices.any(r.entry)).toBe(false)
    r.shelf.untoss(id)
    expect(list(r)).toEqual([name, text, text.replace('.vtt', '_0f1e2d3c.vtt')].sort())
  })
  it('소리를 지운 뒤에 글도 지울 수 있다. 소리만 또 지울 수는 없다', async () => {
    const { r, id } = await written()
    r.shelf.toss(id)
    expect(() => r.shelf.toss(id)).toThrow('소리 파일을 찾을 수 없습니다')
    r.shelf.toss(id, 'both')
    expect(list(r)).toEqual([])
  })
  it('두 번 지웠으면 실행 취소도 두 번이다. 나중에 지운 것부터 돌아온다', async () => {
    const { r, name, text, id } = await written()
    r.shelf.toss(id)
    r.shelf.toss(id, 'both')
    r.shelf.untoss(id)
    expect(list(r)).toEqual([text])
    r.shelf.untoss(id)
    expect(list(r)).toEqual([name, text].sort())
    expect(() => r.shelf.untoss(id)).toThrow('되돌릴 녹음이 없습니다')
  })
  it('글이 없으면 지금처럼 띠가 사라진다', async () => {
    const r = await rig()
    const made = await tape(r)
    await wrap(r, made.name, made.file)
    const [v] = (await r.shelf.list(r.entry)).voices
    r.shelf.toss(v!.id)
    expect(await shown(r)).toEqual([])
    expect(r.core.voices.any(r.entry)).toBe(false)
  })
  it('표에 없는 글만 있는 녹음도 지우고 되돌린다', async () => {
    const r = await rig()
    r.core.attachments.addBytes(r.entry, Buffer.from(TEXT), VTT, 'text/vtt')
    const [v] = (await r.shelf.list(r.entry)).voices
    expect(v).toMatchObject({ name: NAME, url: null, startedAt: new Date(2026, 11, 26, 14, 0, 3).getTime() })
    r.shelf.toss(v!.id, 'both')
    expect(list(r)).toEqual([])
    r.shelf.untoss(v!.id)
    expect(list(r)).toEqual([VTT])
  })
})

describe('깨진 글', () => {
  it('읽을 수 없어도 녹음은 그대로 보이고 들린다', async () => {
    const { r, text } = await written()
    const at = r.core.attachments.list(r.entry).find((a) => a.fileName === text)!
    writeFileSync(r.core.attachments.resolvePath(at.filePath, r.entry)!, Buffer.from([0xff, 0x00, 0x13]))
    expect(await shown(r)).toEqual([{ sound: true, text: true }])
    expect(readTranscript('\u0000\u0013')).toEqual({ lines: [], gaps: [] })
  })
})

describe('합치기와 백업', () => {
  it('기록을 합쳐도 녹음마다 제 글이 따라간다', async () => {
    const a = await written()
    const b = a.r.core.entries.create({ title: '다른 회의', content: '둘' }).id
    const other = 'voice_20261227_090000_00ff00ff.m4a'
    a.r.core.attachments.addBytes(b, Buffer.from('소리'), other, 'audio/mp4')
    keepTranscript(a.r.core, b, other, `${TEXT}둘째\n`)
    mergeEntries(a.r.core, [a.r.entry, b])
    const got = a.r.core.attachments.list(a.r.entry)
    for (const name of [a.name, other]) expect(pairOf(got, name)!.fileName).toBe(name.replace('.m4a', '.vtt'))
  })
  it('백업에서 되돌리면 글과 짝이 돌아온다', async () => {
    const { r, name, text } = await written()
    const out = join(tempDir(), '백업.zip')
    await service(r.core).create(out)
    r.core.entries.remove([r.entry])
    r.core.purge([r.entry])
    await service(r.core).restore(out)
    expect(list(r)).toEqual([name, text].sort())
    expect(await shown(r)).toEqual([{ sound: true, text: true }])
  })
})

describe('내보내기', () => {
  const host = { tex: async () => ({ html: '' }), mermaid: async () => null }
  const names = (r: Rig, more: object = {}): string[] =>
    new Exporter(r.core, host as never).zipItems({ entryIds: [r.entry], format: 'md', includeAttachments: true, ...more }).slice(1).map((i) => i.name.split('/').at(-1)!).sort()
  it('받아쓴 글은 녹음과 같이 고를 때만 담는다', async () => {
    const { r, name, text } = await written()
    expect(names(r)).toEqual([])
    expect(names(r, { includeVoices: true })).toEqual([name, text].sort())
  })
  it('소리를 지운 녹음의 글도 빼고, 다른 자막 파일은 담는다', async () => {
    const { r, id, text } = await written()
    r.core.attachments.addBytes(r.entry, Buffer.from(TEXT), '영상 자막.vtt', 'text/vtt')
    r.shelf.toss(id)
    expect(names(r)).toEqual(['영상 자막.vtt'])
    expect(names(r, { includeVoices: true })).toEqual([text, '영상 자막.vtt'].sort())
  })
  it('본문에 링크한 글은 담는다', async () => {
    const { r, text } = await written()
    const ref = r.core.attachments.list(r.entry).find((a) => a.fileName === text)!.ref
    r.core.entries.update(r.entry, { content: `[글](${ref})` })
    expect(names(r)).toEqual([text])
  })
})

describe('화면이 읽는 글', () => {
  it('녹음의 짝을 읽어 주고, 글만 있는 녹음도 같다. 없으면 null이다', async () => {
    const { r, id } = await written()
    expect(r.shelf.text(id)!.lines).toEqual([{ from: 1000, to: 2000, text: '받아쓴 글' }])
    r.shelf.toss(id)
    const [alone] = (await r.shelf.list(r.entry)).voices
    expect(r.shelf.text(alone!.id)!.lines).toHaveLength(1)
    r.shelf.toss(alone!.id, 'both')
    expect(r.shelf.text(id)).toBeNull()
    expect(r.shelf.text('없는 것')).toBeNull()
  })
  it('받아쓴 글만 지우면 소리는 남고, 되돌릴 수 있다', async () => {
    const { r, id } = await written()
    r.shelf.toss(id, 'text')
    expect(await shown(r)).toEqual([{ sound: true, text: false }])
    r.shelf.untoss(id)
    expect(await shown(r)).toEqual([{ sound: true, text: true }])
  })
})
