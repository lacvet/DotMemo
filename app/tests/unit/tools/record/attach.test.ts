/** 녹화 붙이기. 이미 있는 글은 한 글자도 바뀌지 않고, 녹화 파일은 옮긴 것을 확인한 뒤에만 치운다 */
import { existsSync, mkdirSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { describe, expect, it, vi } from 'vitest'
import { attach, insertion, mention, usesOf } from '../../../../src/main/tools/common/video-attach'
import { canOpenVideo, recordName, trimmedName } from '../../../../src/main/tools/record/names'
import type { ToolDef } from '../../../../src/shared/tools/registry'
import { MediaFiles } from '../../../../src/main/tools/common/media-files'
import { LINK_OVER } from '../../../../src/shared/tools/record'
import type { Core } from '../../../../src/main/core'
import { openCore } from '../../services/helpers'
import { readFileLink } from '../../../../src/shared/file-link'
import type { Attachment } from '../../../../src/shared/types'
import { same } from '../../../../src/shared/i18n'

const now = new Date(2026, 11, 25, 9, 5, 7)
const DAY = '2026-12-25'
const NAME = 'record_20261225_090507.mp4'

async function ready(bytes = 1000): Promise<{ c: Core; files: MediaFiles; path: string }> {
  const c = await openCore()
  mkdirSync(c.paths.media, { recursive: true })
  const path = join(c.paths.media, NAME)
  writeFileSync(path, 'x')
  truncateSync(path, bytes)
  return { c, files: new MediaFiles(c.paths.media), path }
}

/** 본문을 마크다운으로 읽어 링크를 찾는다 */
function linksOf(content: string): { text: string; href: string }[] {
  const out: { text: string; href: string }[] = []
  const walk = (n: { type: string; url?: string; value?: string; children?: object[] }): void => {
    if (n.type === 'link') out.push({ text: (n.children as { value: string }[]).map((x) => x.value).join(''), href: n.url! })
    for (const c of n.children ?? []) walk(c as typeof n)
  }
  walk(fromMarkdown(content))
  return out
}

describe('녹화 붙이기', () => {
  it('작으면 첨부로 옮기고 오늘 일지 끝에 적는다', async () => {
    const { c, files, path } = await ready()
    const r = await attach(c, files, NAME, { type: 'journal' }, '화면 녹화', now)
    const e = c.entries.journal(DAY)!
    expect(r).toEqual({ linked: false, place: { id: e.id, title: e.title } })
    expect(e.content.endsWith(`> ⚡ 09:05\n\n[${NAME}](${e.id}/${NAME})`)).toBe(true)
    expect(statSync(join(c.paths.attachments, e.id, NAME)).size).toBe(1000)
    expect(existsSync(path)).toBe(false)
  })
  it('크면 제자리에 두고 링크를 적는다. 어느 기록이 쓰는지 찾는다', async () => {
    const { c, files, path } = await ready(LINK_OVER + 1)
    const old = '첫 줄\r\n\r\n끝  \r\n'
    const e = c.entries.create({ title: '보고', content: old })
    const r = await attach(c, files, NAME, { type: 'entry', id: e.id }, '화면 녹화', now)
    expect(r.linked).toBe(true)
    const after = c.entries.require(e.id).content
    expect(after.startsWith(old)).toBe(true)
    expect(after.slice(old.length)).toMatch(new RegExp(`^\\r\\n\\[${NAME}\\]\\(file:///.+/media/${NAME}\\)$`))
    expect(existsSync(path)).toBe(true)
    expect(c.attachments.list(e.id)).toEqual([])
    expect(usesOf(c, [NAME, 'record_1.mp4'])).toEqual(new Map([[NAME, [{ id: e.id, title: '보고' }]], ['record_1.mp4', []]]))
  })
  it('본문에 넣을 때는 첨부나 링크만 만들고 글은 건드리지 않는다', async () => {
    const small = await ready()
    const e = small.c.entries.create({ title: '보고', content: '앞' })
    expect(await insertion(small.c, small.files, NAME, e.id)).toMatchObject({ fileName: NAME, fileSize: 1000 })
    expect(small.c.entries.require(e.id).content).toBe('앞')
    const large = await ready(LINK_OVER + 1)
    const f = large.c.entries.create({ title: '보고', content: '앞' })
    expect(await insertion(large.c, large.files, NAME, f.id)).toEqual({ link: large.path })
  })
  it('이름에 빈칸, 괄호, 대괄호, 한글이 있어도 링크로 읽히고, 쓰는 기록을 찾는다', async () => {
    const odd = '주간 보고 (2차) [최종] 100% #1.mp4'
    const small = await ready()
    writeFileSync(join(small.c.paths.media, odd), 'x')
    const a = small.c.entries.create({ title: '작은 것', content: '앞' })
    await attach(small.c, small.files, odd, { type: 'entry', id: a.id }, '화면 녹화', now)
    const [made] = small.c.attachments.list(a.id)
    const { content } = small.c.entries.require(a.id)
    expect(linksOf(content)).toEqual([{ text: made!.fileName.replace(/[[\]]/g, ' '), href: made!.ref }])
    // 첨부를 쓰는 곳을 찾는 쪽도 같은 자리로 읽는다
    expect(existsSync(small.c.attachments.resolvePath(made!.filePath, made!.entryId)!)).toBe(true)
    const large = await ready()
    writeFileSync(join(large.c.paths.media, odd), 'x')
    truncateSync(join(large.c.paths.media, odd), LINK_OVER + 1)
    const b = large.c.entries.create({ title: '큰 것', content: '앞' })
    await attach(large.c, large.files, odd, { type: 'entry', id: b.id }, '화면 녹화', now)
    const [link] = linksOf(large.c.entries.require(b.id).content)
    expect(link!.text).toBe(odd.normalize('NFC'))
    expect(readFileLink(link!.href)!.path).toBe(join(large.c.paths.media, odd))
    expect(usesOf(large.c, [odd]).get(odd)).toEqual([{ id: b.id, title: '큰 것' }])
  })
  it('넣으려던 본문이 없어졌으면 만든 것을 그 기록의 끝에 적는다', async () => {
    const small = await ready()
    const a = small.c.entries.create({ title: '보고', content: '앞' })
    const got = (await insertion(small.c, small.files, NAME, a.id)) as Attachment
    await mention(small.c, small.files, got.id, a.id)
    expect(small.c.entries.require(a.id).content).toBe(`앞\n\n[${NAME}](${a.id}/${NAME})`)
    await expect(mention(small.c, small.files, got.id, small.c.entries.create({ title: '다른 것', content: '' }).id)).rejects.toThrow('첨부를 찾지 못했습니다')
    const large = await ready(LINK_OVER + 1)
    const b = large.c.entries.create({ title: '보고', content: '앞' })
    const { link } = (await insertion(large.c, large.files, NAME, b.id)) as { link: string }
    await mention(large.c, large.files, link, b.id)
    expect(large.c.entries.require(b.id).content).toMatch(/^앞\n\n\[record_.+\]\(file:\/\/\/.+\/media\/record_.+\)$/)
    // 녹화 폴더 밖의 파일은 적지 않는다
    await expect(mention(large.c, large.files, '/etc/hosts', b.id)).rejects.toThrow()
  })
  it('다 옮기지 못했으면 녹화를 지우지 않는다', async () => {
    const { c, files, path } = await ready()
    const e = c.entries.create({ title: '보고', content: '앞' })
    const add = c.attachments.addFiles.bind(c.attachments)
    vi.spyOn(c.attachments, 'addFiles').mockImplementation(async (...a) => (await add(...a)).map((x) => ({ ...x, fileSize: 999 })))
    await expect(attach(c, files, NAME, { type: 'entry', id: e.id }, '화면 녹화', now)).rejects.toThrow('녹화 파일은 그대로 있습니다')
    expect([existsSync(path), c.entries.require(e.id).content]).toEqual([true, '앞'])
  })
  it('복사한 것을 디스크에 내리지 못했으면 붙이되 녹화도 남긴다', async () => {
    const { c, files, path } = await ready()
    const e = c.entries.create({ title: '보고', content: '앞' })
    vi.spyOn(c.attachments, 'resolvePath').mockReturnValue(join(c.paths.attachments, '없는 파일.mp4'))
    expect(await attach(c, files, NAME, { type: 'entry', id: e.id }, '화면 녹화', now)).toMatchObject({ linked: false })
    expect([existsSync(path), c.attachments.list(e.id).length]).toEqual([true, 1])
  })
  it('글을 적지 못했으면 첨부를 거두고 녹화를 남긴다', async () => {
    const { c, files, path } = await ready()
    const e = c.entries.create({ title: '보고', content: '앞' })
    vi.spyOn(c.entries, 'update').mockImplementation(() => { throw new Error('디스크가 가득 찼습니다.') })
    await expect(attach(c, files, NAME, { type: 'entry', id: e.id }, '화면 녹화', now)).rejects.toThrow('디스크가 가득')
    expect([existsSync(path), c.attachments.list(e.id).length]).toEqual([true, 0])
  })
  it('영상을 받는 도구가 있고 회사가 끄지 않았을 때만 편집으로 넘긴다', () => {
    const tool = (extensions: string[]): ToolDef => ({
      id: 'video', name: same(''), note: same(''), policy: 'recording', api: {}, commands: [], globalKeys: [], settings: {},
      alone: { command: 'video', saves: 'videos', opens: { name: same('영상'), extensions } }
    })
    expect(canOpenVideo([], () => false)).toBe(false)
    expect(canOpenVideo([tool(['png'])], () => false)).toBe(false)
    expect(canOpenVideo([tool(['mov', 'mp4'])], () => false)).toBe(true)
    expect(canOpenVideo([tool(['mov', 'mp4'])], (what) => what === 'recording')).toBe(false)
  })
  it('이름은 찍은 때로 짓고, 자른 것은 _cut을 한 번만 붙인다', () => {
    expect(recordName(now)).toBe(NAME)
    expect([NAME, 'a_cut.mp4', 'a_cut (1).mp4', 'a (2).mp4'].map(trimmedName))
      .toEqual(['record_20261225_090507_cut.mp4', 'a_cut.mp4', 'a_cut.mp4', 'a_cut.mp4'])
  })
})
