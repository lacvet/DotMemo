/** 다른 앱의 자료를 통째로 가져와 기록, 링크, 첨부, 할 일이 이어지는지 본다 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { NotesIn } from '../../../../src/main/services/notes-in'
import { openCore, PNG, tempDir } from '../helpers'
import { folder, tar, zip } from './make'

const ID = (n: number): string => n.toString(16).padStart(32, '0')
async function bring(paths: string[], project: string | null = 'folders', core?: Core) {
  const c = core ?? (await openCore())
  const box = new NotesIn(c, () => {})
  const found = await box.inspect(paths)
  const report = await box.run(paths, project)
  const of = (title: string) => {
    const id = c.db.get<{ id: string }>('SELECT id FROM entries WHERE title = ? AND deleted_at IS NULL', [title])?.id
    if (!id) throw new Error(`없음: ${title}`)
    const e = c.entries.require(id)
    return { ...e, tagNames: e.tags.map((t) => t.name).sort(), project: e.projectId ? c.projects.get(e.projectId)?.name : null, files: c.db.all<{ file_name: string }>('SELECT file_name FROM attachments WHERE entry_id = ?', [id]).map((r) => r.file_name) }
  }
  return { c, found, report, of }
}

describe('Obsidian', () => {
  const vault = {
    '.obsidian/app.json': '{}',
    '업무/주간 회의.md': '---\ntags:\n  - 회의\naliases: [주간]\ncreated: 2026-04-13\n---\n# 주간 회의\n\n![[그림.png|300]] 와 ![[자료/표.pdf]]\n다음은 [[배포 계획#순서|순서]]와 [[없는 글]] #배포/검수 를 본다\n\n- [ ] 도면 받기 📅 2026-04-20\n- [x] 끝난 일 📅 2026-04-01\n\n```\n[[배포 계획]] #코드\n```\n',
    '업무/배포 계획.md': '---\ntags: [배포]\ndate: 2026-04-14\n---\n[회의로](주간%20회의.md)\n\n| 이름 | 글 |\n| --- | --- |\n| 가 | [회의로](주간%20회의.md) |\n',
    '일지/2026-04-12.md': '오늘 한 일\n', '첨부/그림.png': PNG, '자료/표.pdf': 'pdf', '남는.canvas': '{}'
  }
  it('폴더는 프로젝트, 파일 이름은 제목이 되고 링크와 그림과 기한이 이어진다', async () => {
    const { found, report, of } = await bring([folder(vault)])
    expect(found).toEqual({ app: 'obsidian', notes: 3, folders: ['업무', '일지'] })
    expect(report).toMatchObject({ entries: 3, projects: 1, attachments: 2, skipped: 0, stopped: false })
    expect(report.warnings).toEqual(['기록에서 쓰지 않는 파일 1개는 가져오지 않았습니다. 원본 폴더에 그대로 있습니다.'])
    const a = of('주간 회의')
    expect(a).toMatchObject({ entryDate: '2026-04-13', project: '업무', tagNames: ['배포/검수', '회의'] })
    expect(a.files.sort()).toEqual(['그림.png', '표.pdf'])
    expect(a.content).toMatch(/!\[그림\.png\|300\]\([^)]*%EA|!\[그림\.png\|300\]\([^)]+\)/)
    expect(a.content).toContain('[[배포 계획#순서|순서]]와 [[없는 글]]')
    expect(a.content).toContain('- [ ] 도면 받기 >2026-04-20')
    expect(a.content).toContain('- [x] 끝난 일 📅 2026-04-01')
    expect(a.content).toContain('```\n[[배포 계획]] #코드\n```')
    // 자리가 없는 속성(aliases)이 있으면 맨 위의 묶음을 그대로 남긴다
    expect(a.content.startsWith('---\ntags:')).toBe(true)
    const b = of('배포 계획')
    expect(b.content).toBe('[[주간 회의|회의로]]\n\n| 이름 | 글 |\n| --- | --- |\n| 가 | [[주간 회의]] |\n')
    expect(of('2026-04-12')).toMatchObject({ entryDate: '2026-04-12', project: null })
  })
  it('다시 가져오면 하나도 늘지 않고, 원본은 그대로다', async () => {
    const at = folder(vault)
    const { c } = await bring([at])
    const again = await bring([at], 'folders', c)
    expect(again.report).toMatchObject({ entries: 0, skipped: 3 })
    expect(readFileSync(join(at, '업무/배포 계획.md'), 'utf8')).toBe(vault['업무/배포 계획.md'])
  })
  it('날짜가 없는 글은 고친 날로 넣고, 파일의 시각이 바뀌어도 같은 글이면 건너뛴다', async () => {
    const at = folder({ '.obsidian/a': '', '메모.md': '글' })
    const { utimesSync } = await import('node:fs')
    utimesSync(join(at, '메모.md'), new Date(2026, 0, 5, 12), new Date(2026, 0, 5, 12))
    const { c, of } = await bring([at])
    expect(of('메모').entryDate).toBe('2026-01-05')
    utimesSync(join(at, '메모.md'), new Date(2026, 0, 3, 12), new Date(2026, 0, 3, 12))
    expect((await bring([at], null, c)).report).toMatchObject({ entries: 0, skipped: 1 })
  })
  it('정한 프로젝트나 미분류로도 넣는다', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: '모음' })
    const { of } = await bring([folder(vault)], p.id, c)
    expect([of('주간 회의').project, of('2026-04-12').project]).toEqual(['모음', '모음'])
    expect((await bring([folder(vault)], null)).of('주간 회의').project).toBeNull()
  })
})

describe('Notion', () => {
  const files = {
    [`고객 포털 ${ID(1)}.md`]: `# 고객 포털\n\n[할 일 표](${encodeURI(`고객 포털 ${ID(1)}/할 일 ${ID(2)}.csv`)})\n\n<aside>\n💡 먼저 읽기\n</aside>\n\n![그림](${encodeURI(`고객 포털 ${ID(1)}/image.png`)})\n`,
    [`고객 포털 ${ID(1)}/할 일 ${ID(2)}.csv`]: '이름,상태\n도면 받기,끝\n',
    [`고객 포털 ${ID(1)}/할 일 ${ID(2)}_all.csv`]: '이름,상태\n도면 받기,끝\n발주,아직\n',
    [`고객 포털 ${ID(1)}/할 일/도면 받기 ${ID(3)}.md`]: '# 도면 받기\n\n날짜: 2026년 4월 13일 오후 3:00\n태그: 설계, 급함\n상태: 끝\n\n본문 글\n',
    [`고객 포털 ${ID(1)}/image.png`]: PNG
  }
  it('번호를 떼고, 표와 하위 페이지를 잇고, 날짜와 태그를 읽는다', async () => {
    const { found, report, of } = await bring([await zip(files as never)])
    expect(found).toEqual({ app: 'notion', notes: 3, folders: ['고객 포털'] })
    expect(report).toMatchObject({ entries: 3, projects: 1, attachments: 1, skipped: 0, warnings: [] })
    expect(of('고객 포털')).toMatchObject({ project: '고객 포털' })
    expect(of('고객 포털').content).toContain('[[할 일|할 일 표]]')
    expect(of('고객 포털').content).toContain('> [!note]\n> 💡 먼저 읽기')
    expect(of('고객 포털').files).toEqual(['image.png'])
    expect(of('할 일').content).toBe('| 이름 | 상태 |\n| --- | --- |\n| [[도면 받기]] | 끝 |\n| 발주 | 아직 |')
    expect(of('도면 받기')).toMatchObject({ entryDate: '2026-04-13', tagNames: ['급함', '설계'] })
    expect(of('도면 받기').content).toBe('- **날짜**: 2026년 4월 13일 오후 3:00\n- **태그**: 설계, 급함\n- **상태**: 끝\n\n본문 글\n')
  })
  it('ZIP 안의 ZIP도 연다', async () => {
    const inner = readFileSync(await zip(files as never))
    const { found, report } = await bring([await zip({ [`${ID(9)}-Part-1.zip`]: inner } as never)])
    expect(found).toMatchObject({ app: 'notion', notes: 3 })
    expect(report).toMatchObject({ entries: 3, attachments: 1 })
  })
  it('HTML로 내보낸 것도 읽는다', async () => {
    const { of } = await bring([folder({ [`회의 ${ID(4)}.html`]: `<html><head><title>회의</title><style>a{}</style></head><body><article><h1 class="page-title">회의</h1><p>굵은 <strong>글 </strong>과 <a href="${encodeURI(`표 ${ID(5)}.html`)}">표</a></p><ul><li>하나<ul><li>둘</li></ul></li></ul></article></body></html>`, [`표 ${ID(5)}.html`]: '<title>표</title><table><tr><th>가</th></tr><tr><td>1<br>2</td></tr></table>' })])
    expect(of('회의').content).toBe('굵은 **글** 과 [[표]]\n\n- 하나\n  - 둘')
    expect(of('표').content).toContain('| 1<br>2 |')
  })
})

describe('Logseq', () => {
  const uuid = '646c1b4d-9cf2-4c8c-bb05-7f336e027ea1'
  it('일지의 날짜, 할 일, 블록을 가리킨 글을 옮긴다', async () => {
    const { found, of } = await bring([folder({
      'logseq/config.edn': '{}', 'assets/사진.png': PNG,
      'journals/2026_04_13.md': `- TODO 도면 받기\n  SCHEDULED: <2026-04-15 Wed>\n  DEADLINE: <2026-04-20 Mon>\n  :LOGBOOK:\n  CLOCK: [2026-04-13 Mon 09:00:00]\n  :END:\n- DONE 발주\n- ((${uuid})) 를 본다\n- [[Apr 14th, 2026]] 에 이어서 #[[고객 포털]]\n- ![사진](../assets/사진.png)\n`,
      'pages/설비___프레스.md': `title:: 설비/프레스\ntags:: 설비, 점검\ntype:: 기계\n\n- 압력은 5다\n  id:: ${uuid}\n  collapsed:: true\n\t- 하위\n`
    })])
    expect(found).toEqual({ app: 'logseq', notes: 2, folders: [] })
    const day = of('2026-04-13')
    expect(day).toMatchObject({ entryDate: '2026-04-13', tagNames: ['고객 포털'], files: ['사진.png'] })
    expect(day.content).toContain('- [ ] 도면 받기 >2026-04-20\n- [x] 발주\n- 압력은 5다 를 본다\n- [[2026-04-14]] 에 이어서')
    expect(day.content).not.toMatch(/CLOCK|SCHEDULED/)
    expect(of('설비/프레스')).toMatchObject({ tagNames: ['설비', '점검'], content: 'type: 기계\n\n\n- 압력은 5다\n\t- 하위\n' })
  })
})

describe('Joplin', () => {
  const [note, other, book, res, tag] = [ID(11), ID(12), ID(13), ID(14), ID(15)]
  it('JEX: 수첩, 태그, 첨부의 이름, 글끼리의 링크', async () => {
    const { found, report, of } = await bring([tar({
      [`${book}.md`]: `설비\n\nid: ${book}\nparent_id: \ntype_: 2`,
      [`${note}.md`]: `점검\n\n![](:/${res})\n\n[다음](:/${other})\n\nid: ${note}\nparent_id: ${book}\nuser_created_time: 2026-04-13T03:00:00.000Z\nuser_updated_time: 2026-04-14T03:00:00.000Z\nis_todo: 0\nmarkup_language: 1\ntype_: 1`,
      [`${other}.md`]: `부품 사기\n\nid: ${other}\nparent_id: ${book}\nuser_created_time: 2026-04-13T03:00:00.000Z\nis_todo: 1\ntodo_due: 1776740400000\ntodo_completed: 0\ntype_: 1`,
      [`${res}.md`]: `사진.png\n\nid: ${res}\nmime: image/png\ntype_: 4`, [`${tag}.md`]: `점검\n\nid: ${tag}\ntype_: 5`,
      [`${ID(16)}.md`]: `id: ${ID(16)}\nnote_id: ${note}\ntag_id: ${tag}\ntype_: 6`, [`resources/${res}.png`]: PNG
    } as never)])
    expect(found).toEqual({ app: 'joplin', notes: 2, folders: ['설비'] })
    expect(report).toMatchObject({ entries: 2, attachments: 1, warnings: [] })
    { const { entryDate, project, tagNames, files } = of('점검'); expect({ entryDate, project, tagNames, files }).toEqual({ entryDate: '2026-04-13', project: '설비', tagNames: ['점검'], files: ['사진.png'] }) }
    expect(of('점검').content).toContain('[[부품 사기|다음]]')
    expect(of('부품 사기').content).toMatch(/^- \[ \] 부품 사기 >2026-04-2[01]\n$/)
  })
  it('Markdown + Front Matter: 할 일과 _resources', async () => {
    const { found, of } = await bring([folder({
      '설비/점검.md': '---\ntitle: 점검\nupdated: 2026-04-14 03:00:00Z\ncreated: 2026-04-13 03:00:00Z\ncompleted?: no\ndue: 2026-04-20 03:00:00Z\ntags:\n  - 설비\n---\n\n![사진](../_resources/a.png)\n', '_resources/a.png': PNG
    })])
    expect(found).toMatchObject({ app: 'joplin', notes: 1 })
    expect(of('점검')).toMatchObject({ entryDate: '2026-04-13', project: '설비', files: ['a.png'] })
    expect(of('점검').content).toMatch(/^- \[ \] 점검 >2026-04-20\n\n!\[사진\]\(/)
  })
})

describe('Evernote', () => {
  const md5 = createHash('md5').update(PNG).digest('hex')
  const enex = (name = '업무.enex', notes = 1): string => {
    const at = join(tempDir(), name)
    const one = (i: number): string => `<note><title>점검 &amp; 회의${i || ''}</title><created>20260413T030000Z</created><updated>20260414T030000Z</updated><tag>설비</tag><note-attributes><source-url>https://example.com/a?b=1&amp;c=2</source-url></note-attributes><content><![CDATA[<?xml version="1.0"?><!DOCTYPE en-note SYSTEM "http://xml.evernote.com/pub/enml2.dtd"><en-note><div>첫 줄</div><div><br/></div><div><en-todo checked="true"/>끝낸 일</div><ul style="--en-todo:true"><li style="--en-checked:false"><div>할 일</div></li></ul><div><b>굵게</b> <en-media type="image/png" hash="${md5}"/></div><table><tr><td><div>가</div></td><td>나|다</td></tr></table></en-note>]]></content><task><title>부품 사기</title><taskStatus>open</taskStatus><dueDate>20260420T030000Z</dueDate></task><resource><data encoding="base64">\n${PNG.toString('base64')}\n</data><mime>image/png</mime><resource-attributes><file-name>사진.png</file-name></resource-attributes></resource><resource><data encoding="base64">YWJj</data><mime>text/plain</mime><resource-attributes><file-name>따로.txt</file-name></resource-attributes></resource></note>`
    writeFileSync(at, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE en-export SYSTEM "http://xml.evernote.com/pub/evernote-export4.dtd">\n<en-export>${Array.from({ length: notes }, (_, i) => one(i)).join('')}</en-export>`)
    return at
  }
  it('본문, 할 일, 표, 첨부를 옮기고 수첩은 프로젝트가 된다', async () => {
    const { found, report, of } = await bring([enex()])
    expect(found).toEqual({ app: 'evernote', notes: 1, folders: ['업무'] })
    expect(report).toMatchObject({ entries: 1, attachments: 2, warnings: [] })
    const e = of('점검 & 회의')
    expect(e).toMatchObject({ entryDate: '2026-04-13', project: '업무', tagNames: ['설비'], updatedAt: '2026-04-14T03:00:00.000Z' })
    expect(e.files.sort()).toEqual(['따로.txt', '사진.png'])
    expect(e.content).toContain('첫 줄\n\n- [x] 끝낸 일\n')
    expect(e.content).toContain('- [ ] 할 일')
    expect(e.content).toMatch(/\*\*굵게\*\* !\[사진\.png\]\(/)
    expect(e.content).toContain('나\\|다')
    expect(e.content).toContain('- [ ] 부품 사기 >2026-04-20')
    expect(e.content).toContain('<https://example.com/a?b=1&c=2>')
  })
  it('도중에 멈추면 거기까지 남고, 다시 하면 이어진다', async () => {
    const at = enex('많은.enex', 40)
    const c = await openCore()
    const box = new NotesIn(c, (n) => { if (n >= 25) box.cancel() })
    const r = await box.run([at], 'folders')
    expect(r.stopped).toBe(true)
    expect(r.entries).toBeGreaterThan(5)
    expect(r.entries).toBeLessThan(20)
    const next = await new NotesIn(c, () => {}).run([at], 'folders')
    expect(next).toMatchObject({ entries: 40 - r.entries, skipped: r.entries, stopped: false })
  })
  it('깨진 파일은 읽은 데까지 넣고 까닭을 알린다', async () => {
    const at = enex('깨진.enex', 3)
    writeFileSync(at, readFileSync(at).subarray(0, -900))
    const { report } = await bring([at])
    expect(report.entries).toBe(2)
  })
})

describe('그 밖의 폴더', () => {
  it('Markdown 폴더는 첫 제목이 제목이 되고, 글이 없으면 가져오지 않는다', async () => {
    const { found, of } = await bring([folder({ 'a.md': '# 점검표\n\n글\n', 'b/c.markdown': '글만' })])
    expect(found).toEqual({ app: 'markdown', notes: 2, folders: ['b'] })
    expect(of('점검표').content).toBe('글\n')
    expect(of('c').project).toBe('b')
    const c = await openCore()
    expect(await new NotesIn(c, () => {}).inspect([folder({ 'a.png': PNG })])).toBeNull()
    await expect(new NotesIn(c, () => {}).run([folder({ 'a.png': PNG })], null)).rejects.toThrow('가져올 글을 찾지 못했습니다.')
  })
  it('바로 가기로 폴더 밖을 읽지 않고, ../로 밖을 가리켜도 붙이지 않는다', async () => {
    const out = folder({ 'secret.txt': '밖' }, '밖')
    const at = folder({ 'a.md': `[밖](../밖/secret.txt) ![[secret.txt]]` })
    const { symlinkSync } = await import('node:fs')
    symlinkSync(join(out, 'secret.txt'), join(at, 'secret.txt'))
    const { of } = await bring([at])
    expect(of('a').files).toEqual([])
  })
})
