import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { mergeEntries } from '../../../src/main/repos/merge-entries'
import { applyReplace, previewReplace } from '../../../src/main/repos/replace'
import { Exporter } from '../../../src/main/services/export/entry-files'
import { type FileHost, FileLinks } from '../../../src/main/services/file-link'
import { importFiles } from '../../../src/main/services/import-files'

vi.mock('electron', () => ({ app: { on: () => {} } }))
/** 문서를 가져올 때 있는지 확인한 경로 */
const asked: string[] = []
vi.mock('node:fs/promises', async (load) => {
  const real = await load<typeof import('node:fs/promises')>()
  return { ...real, realpath: (p: string) => { asked.push(p); return real.realpath(p) } }
})

/** 있는 파일을 정해 둔 가짜 컴퓨터. 부른 순서를 log에 남긴다 */
function pc(win: boolean, files: Record<string, { mode?: number; dir?: boolean; real?: string; wait?: Promise<void>; code?: string }>, media?: (name: string) => string) {
  const log: string[] = []
  const saved = { servers: '' }
  const host: FileHost = {
    win,
    async stat(p) {
      log.push(`stat ${p}`)
      const f = files[p]
      await f?.wait
      if (!f || f.code) throw Object.assign(new Error('x'), { code: f?.code ?? 'ENOENT' })
      return { mode: f.mode ?? 0o644, isDirectory: () => !!f.dir }
    },
    async realpath(p) { return files[p]?.real ?? p },
    async open(p) { log.push(`open ${p}`); return '' },
    show(p) { log.push(`show ${p}`) }
  }
  const links = new FileLinks(() => host, { read: () => saved.servers, write: (v) => void (saved.servers = v) }, 40, media)
  return { links, log, saved, acts: () => log.filter((l) => !l.startsWith('stat')) }
}

describe('파일 링크 열기', () => {
  it('문서는 열고, 실행될 수 있는 파일은 폴더에서 보인다', async () => {
    const names = ['a.exe', 'b.lnk', 'c.bat', 'd.xlsm', 'e.docm', 'calc', 'f.exe.', 'g.xll', 'h.url']
    const c = pc(true, Object.fromEntries([...names, '견적서.xlsx'].map((n) => [`C:\\업무\\${n}`, {}])))
    expect(await c.links.open('file:///C:/업무/견적서.xlsx')).toEqual({ status: 'opened' })
    for (const n of names) expect(await c.links.open(`file:///C:/업무/${n}`), n).toEqual({ status: 'shown' })
    expect(c.acts()).toEqual(['open C:\\업무\\견적서.xlsx', ...names.map((n) => `show C:\\업무\\${n}`)])
  })
  it('이름은 문서여도 이어진 원본이 실행 파일이면 열지 않는다', async () => {
    const c = pc(false, { '/Users/kim/a.pdf': { real: '/Users/kim/a.command' }, '/Users/kim/b': { dir: true }, '/Users/kim/c.app': { dir: true }, '/Users/kim/d.foo': { mode: 0o755 }, '/Volumes/공유/e.xlsx': { mode: 0o700 } })
    const s = async (p: string): Promise<string> => (await c.links.open(`file://${p}`)).status
    expect([await s('/Users/kim/a.pdf'), await s('/Users/kim/b'), await s('/Users/kim/c.app'), await s('/Users/kim/d.foo'), await s('/Volumes/공유/e.xlsx')]).toEqual(['shown', 'opened', 'shown', 'shown', 'opened'])
  })
  it('데이터 폴더를 옮겼거나 다른 컴퓨터에서 적은 녹화는 지금 폴더에서 찾는다', async () => {
    const name = 'record_20261225_101112.mp4'
    const mac = pc(false, { [`/Users/kim/새 폴더/media/${name}`]: {}, '/Users/kim/옛 폴더/media/회의.mp4': {} }, (n) => `/Users/kim/새 폴더/media/${n}`)
    expect(await mac.links.open(`file:///Users/kim/옛%20폴더/media/${name}`)).toEqual({ status: 'opened' })
    expect(await mac.links.open(`file:///D:/DotMemo/media/${name}`)).toEqual({ status: 'opened' })
    // 공유 폴더에 있던 것도 서버에 접속하지 않고 연다
    expect(await mac.links.open(`file://nas/share/media/${name}`, { reveal: true })).toEqual({ status: 'shown' })
    expect(mac.acts()).toEqual([`open /Users/kim/새 폴더/media/${name}`, `open /Users/kim/새 폴더/media/${name}`, `show /Users/kim/새 폴더/media/${name}`])
    // 지금 폴더에도 없으면 적힌 자리를 그대로 본다. 앱이 녹화하지 않은 이름은 바꾸지 않는다
    expect(await mac.links.open('file:///Users/kim/옛 폴더/media/record_20261225_101113.mp4')).toEqual({ status: 'missing' })
    expect(await mac.links.open('file:///Users/kim/옛 폴더/media/회의.mp4')).toEqual({ status: 'opened' })
    const win = pc(true, { [`E:\\업무\\media\\${name}`]: {} }, (n) => `E:\\업무\\media\\${n}`)
    expect(await win.links.open(`file:///C:/옛/media/${name}`)).toEqual({ status: 'opened' })
    expect(win.acts()).toEqual([`open E:\\업무\\media\\${name}`])
  })
  it('윈도우 폴더는 끝에 \\를 붙여 연다', async () => {
    const c = pc(true, { 'C:\\업무\\calc': { dir: true } })
    await c.links.open('C:\\업무\\calc')
    expect(c.acts()).toEqual(['open C:\\업무\\calc\\'])
  })
  it('처음 여는 서버는 접속하기 전에 묻고, 허락한 서버만 기억한다', async () => {
    const c = pc(true, { '\\\\NAS\\share\\a.xlsx': {} })
    expect(await c.links.open('file://NAS/share/a.xlsx')).toEqual({ status: 'ask', server: 'nas' })
    expect(await c.links.open('file://NAS/share/a.xlsx', { reveal: true })).toEqual({ status: 'ask', server: 'nas' })
    expect(await c.links.open('file://NAS/share/a.xlsx', { allow: 'other' })).toEqual({ status: 'ask', server: 'nas' })
    expect(c.log).toEqual([])
    expect(await c.links.open('file://NAS/share/a.xlsx', { allow: 'nas' })).toEqual({ status: 'opened' })
    expect(c.saved.servers).toBe('["nas"]')
    expect(await c.links.open('\\\\nas\\share\\없음.xlsx')).toEqual({ status: 'missing' })
    expect((await c.links.open('file://nas2/share/a.xlsx')).status).toBe('ask')
    c.saved.servers = '{깨진 값'
    expect((await c.links.open('file://NAS/share/a.xlsx')).status).toBe('ask')
  })
  it('다른 운영체제의 경로와 읽을 수 없는 주소는 확인하지 않는다', async () => {
    const win = pc(true, {})
    const mac = pc(false, {})
    for (const r of ['file:///Users/kim/a.txt', 'file:', 'https://a.b/c', 'file:////./pipe/x']) expect(await win.links.open(r), r).toEqual({ status: 'elsewhere' })
    for (const r of ['file:///C:/a.txt', 'file://server/share/a.txt']) expect(await mac.links.open(r, { allow: 'server' }), r).toEqual({ status: 'elsewhere' })
    expect([...win.log, ...mac.log, mac.saved.servers]).toEqual([''])
  })
  it('답하지 않는 서버는 기다리다 끝내고, 여러 번 눌러도 한 번만 묻는다', async () => {
    let done = (): void => {}
    const wait = new Promise<void>((r) => { done = r })
    const c = pc(true, { '\\\\old\\share\\a.xlsx': { wait }, '\\\\gone\\share\\a.xlsx': { code: 'UNKNOWN' }, 'C:\\a.txt': {} })
    const allow = 'old'
    const got = await Promise.all([c.links.open('file://old/share/a.xlsx', { allow }), c.links.open('file://old/share/a.xlsx'), c.links.open('file://old/share/b.xlsx'), c.links.open('C:\\a.txt')])
    expect(got.map((r) => r.status)).toEqual(['slow', 'slow', 'slow', 'opened'])
    done()
    await new Promise((r) => setTimeout(r, 5))
    expect(c.log.filter((l) => l.includes('old'))).toEqual(['stat \\\\old\\share\\a.xlsx'])
    expect(await c.links.open('file://gone/share/a.xlsx', { allow: 'gone' })).toEqual({ status: 'slow' })
    expect(await c.links.open('file://old/share/a.xlsx')).toEqual({ status: 'opened' })
  })
})

describe('파일 링크를 지킨다', () => {
  let dir: string
  let core: Core
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'snotion-link-'))
    core = await Core.open(new DataPaths('', join(dir, 'data')))
    writeFileSync(join(dir, '견적서.xlsx'), 'copy')
  })
  afterAll(() => {
    core.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const LINKS = '[견적서.xlsx](file:///C:/업무/견적서.xlsx) [공유](file://server/share/견적서.xlsx) [맥](file:///Users/kim/견적서.xlsx)'

  it('이름이 같은 첨부가 있어도 내보내기가 주소를 바꾸지 않는다', async () => {
    const e = core.entries.create({ title: '링크', content: '' })
    const [a] = await core.attachments.addFiles(e.id, [join(dir, '견적서.xlsx')])
    const now = core.entries.update(e.id, { content: `${LINKS}\n\n[첨부](${a!.ref})` })
    const files = new Map<string, string>()
    const md = new Exporter(core, {} as never).source(now, { frontMatter: false, attachments: { up: '', files } })
    expect(md).toContain(LINKS)
    expect(md).toContain(`[첨부](attachments/${a!.ref})`)
  })
  it('기록을 합쳐도, 찾아 바꿔도 주소가 그대로다', async () => {
    const a = core.entries.create({ title: '합칠 곳', content: '' })
    const b = core.entries.create({ title: '합칠 것', content: LINKS })
    await core.attachments.addFiles(b.id, [join(dir, '견적서.xlsx')])
    mergeEntries(core, [a.id, b.id])
    expect(core.entries.require(a.id).content).toContain(LINKS)
    const q = { find: '견적서', replace: '제안서', matchCase: false, wholeWord: false, titles: false, projectId: null }
    await applyReplace(core, q, (await previewReplace(core, q)).counts.map(([id]) => id))
    const after = core.entries.require(a.id).content
    expect(after).toContain('](file:///C:/업무/견적서.xlsx)')
    expect(after).toContain('](file://server/share/견적서.xlsx)')
  })
  it('문서를 가져올 때 링크는 그대로 두고, 공유 폴더에 접속하지 않는다', async () => {
    const from = join(dir, 'md')
    mkdirSync(from)
    writeFileSync(join(from, 'a.txt'), '옆 파일')
    const text = `# 가져올 글\n\n${LINKS}\n\n[옆](a.txt) ![그림](\\\\server\\share\\a.png) ![그림](file://server/share/b.png)\n`
    writeFileSync(join(from, '글.md'), text)
    asked.length = 0
    const r = await importFiles(core, [join(from, '글.md')], null)
    const e = core.entries.list({}).find((x) => x.title === '가져올 글')!
    expect(core.entries.require(e.id).content).toContain(LINKS)
    expect(core.attachments.list(e.id).map((x) => x.fileName)).toEqual(['a.txt'])
    expect(asked.filter((p) => /server/.test(p))).toEqual([])
    expect(r.warnings.filter((w) => w.includes('견적서'))).toEqual([])
  })
})
