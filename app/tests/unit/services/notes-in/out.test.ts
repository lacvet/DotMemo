/** 다른 앱의 모양으로 내보낸 글을 보고, 그것을 다시 가져와 잃은 것이 없는지 본다 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { OutApp } from '../../../../src/shared/notes-out'
import { Exporter } from '../../../../src/main/services/export/entry-files'
import { NotesIn } from '../../../../src/main/services/notes-in'
import { appFiles, enexFile } from '../../../../src/main/services/notes-out'
import { openCore, PNG, tempDir } from '../helpers'

const host = { pdf: async () => Buffer.alloc(0), png: async () => [], mermaid: async () => null, toPng: async () => null } as never
async function made() {
  const c = await openCore()
  const p = c.projects.create({ name: '고객 포털' })
  const plan = c.entries.create({ title: '배포: 계획', content: '순서\n', entryDate: '2026-04-14', projectId: p.id })
  const note = c.entries.create({ title: '회의', entryDate: '2026-04-13', projectId: p.id, tags: ['설비 점검', '회의'], content: '' })
  const file = join(tempDir(), '사진 (1).png')
  writeFileSync(file, PNG)
  const [a] = await c.attachments.addFiles(note.id, [file])
  c.entries.update(note.id, { content: `![그림](${a!.ref}#snotion-width=300)\n\n[[배포: 계획|계획]]과 [[2026-04-12]], [[없는 글]] ==강조==\n\n- [ ] 도면 받기 >2026-04-20\n- [x] 끝\n\n> 💡 **TIP**\n> \n> 먼저 읽기\n\n\`\`\`\n- [ ] 코드 >2026-01-01 [[회의]]\n\`\`\`\n` })
  const day = c.entries.create({ title: '2026년 4월 12일', content: '한 일\n', entryDate: '2026-04-12' })
  return { c, ids: [plan.id, note.id, day.id] }
}
async function save(app: OutApp): Promise<{ root: string; read: (p: string) => string; names: string[] }> {
  const { c, ids } = await made()
  const root = tempDir()
  const names: string[] = []
  const x = new Exporter(c, host)
  const req = { entryIds: ids, format: 'md' as const, app }
  if (app === 'evernote') {
    names.push('a.enex')
    await enexFile(join(root, 'a.enex'), c, x, req, () => {})
  } else for await (const f of appFiles(c, x, req, () => {})) {
    names.push(f.name)
    mkdirSync(dirname(join(root, f.name)), { recursive: true })
    writeFileSync(join(root, f.name), f.data ?? readFileSync(f.file!))
  }
  return { root, names, read: (p) => readFileSync(join(root, p), 'utf8') }
}
async function back(root: string, paths = [root]) {
  const c = await openCore()
  const r = await new NotesIn(c, () => {}).run(paths, 'folders')
  const all = c.db.all<{ title: string; content: string; entry_date: string; project: string | null; n: number }>('SELECT e.title, e.content, e.entry_date, p.name AS project, (SELECT COUNT(*) FROM attachments a WHERE a.entry_id = e.id) AS n FROM entries e LEFT JOIN projects p ON p.id = e.project_id ORDER BY e.entry_date')
  return { r, all, of: (t: string) => all.find((x) => x.title === t)! }
}

describe('다른 앱으로 내보내기', () => {
  it('Obsidian: 파일 이름의 링크, 📅 기한, 콜아웃, 별칭', async () => {
    const { root, read, names } = await save('obsidian')
    expect(names.slice(0, 3)).toEqual(['고객 포털/배포_ 계획.md', '고객 포털/회의.md', '일지/2026-04-12.md'])
    const t = read('고객 포털/회의.md')
    expect(t).toMatch(/^---\ntags:\n {2}- "설비_점검"\n {2}- "회의"\ndate: 2026-04-13\n/)
    expect(t).toMatch(/!\[그림\|300\]\(\.\.\/attachments\/[^)]+\.png\)/)
    expect(t).toContain('[[배포_ 계획|계획]]과 [[2026-04-12]], [[없는 글]] ==강조==')
    expect(t).toContain('- [ ] 도면 받기 📅 2026-04-20\n- [x] 끝')
    expect(t).toContain('> [!tip]\n> \n> 먼저 읽기')
    expect(t).toContain('```\n- [ ] 코드 >2026-01-01 [[회의]]\n```')
    expect(read('고객 포털/배포_ 계획.md')).toContain('aliases:\n  - "배포: 계획"')
    const { r, of } = await back(root)
    expect(r).toMatchObject({ entries: 3, attachments: 1 })
    expect(of('회의')).toMatchObject({ entry_date: '2026-04-13', project: '고객 포털', n: 1 })
    expect(of('회의').content).toContain('- [ ] 도면 받기 >2026-04-20')
  })
  it('Joplin: 머리글, 상대 경로 링크, _resources', async () => {
    const { root, read, names } = await save('joplin')
    expect(names).toContain('미분류/2026년 4월 12일.md')
    const t = read('고객 포털/회의.md')
    expect(t).toMatch(/^---\ntitle: "회의"\nupdated: \d{4}-\d\d-\d\d \d\d:\d\d:\d\dZ\ncreated: /)
    expect(t).toContain('[계획](%EB%B0%B0%ED%8F%AC_%20%EA%B3%84%ED%9A%8D.md)')
    expect(t).toContain('없는 글')
    expect(t).not.toContain('[[없는')
    const { r, of } = await back(root)
    expect(r).toMatchObject({ entries: 3, attachments: 1 })
    expect(of('회의').content).toContain('|계획]]')
  })
  it('Logseq: 일지와 페이지, TODO와 DEADLINE', async () => {
    const { root, read, names } = await save('logseq')
    expect(names.slice(0, 3)).toEqual(['pages/배포_ 계획.md', 'pages/회의.md', 'journals/2026_04_12.md'])
    const t = read('pages/회의.md')
    expect(t).toMatch(/^title:: 회의\ntags:: \[\[설비 점검\]\], \[\[회의\]\]\nproject:: \[\[고객 포털\]\]\ndate:: 2026-04-13\n\n/)
    expect(t).toContain('- TODO 도면 받기\n  DEADLINE: <2026-04-20 Mon>\n- DONE 끝')
    expect(t).toContain('[계획]([[배포: 계획]])')
    const { r, of } = await back(root)
    expect(r).toMatchObject({ entries: 3, attachments: 1 })
    expect(of('회의').content).toContain('- [ ] 도면 받기 >2026-04-20\n- [x] 끝')
    expect(of('2026-04-12').entry_date).toBe('2026-04-12')
  })
  it('Notion: 제목과 사실 한 줄, 머리글 없음', async () => {
    const { read } = await save('notion')
    const t = read('고객 포털/회의.md')
    expect(t.startsWith('# 회의\n\n2026-04-13 · 고객 포털 · #설비_점검 #회의\n\n')).toBe(true)
    expect(t).toContain('**강조**')
    expect(t).toContain('- [ ] 도면 받기 (~2026-04-20)')
  })
  it('Evernote: 정해진 태그와 차례만 쓰고, 다시 가져오면 글과 그림이 돌아온다', async () => {
    const { root, read } = await save('evernote')
    const t = read('a.enex')
    expect(t.match(/<note>(?:(?!<note>)[\s\S])*?<title>회의<\/title><content>[\s\S]*?<\/content><created>\d{8}T\d{6}Z<\/created><updated>[^<]+<\/updated><tag>설비 점검<\/tag><tag>회의<\/tag><tag>고객 포털<\/tag><resource>/)).not.toBeNull()
    expect(t).not.toMatch(/ class=| id="/)
    expect(t.match(/<resource>/g)).toHaveLength(1)
    const { r, of } = await back(root, [join(root, 'a.enex')])
    expect(r).toMatchObject({ entries: 3, attachments: 1 })
    expect(of('회의').content).toContain('- [x] 끝')
    expect(of('회의').content).toMatch(/!\[[^\]]*\]\(/)
  })
})
