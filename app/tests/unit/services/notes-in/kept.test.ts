/** 가져오거나 내보낼 때 말없이 잃는 것이 없는지 본다. 검토에서 찾은 것들이다 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { Exporter } from '../../../../src/main/services/export/entry-files'
import { NotesIn } from '../../../../src/main/services/notes-in'
import { fromLogseq } from '../../../../src/main/services/notes-in/logseq'
import { appFiles } from '../../../../src/main/services/notes-out'
import { openCore, PNG, tempDir } from '../helpers'
import { folder, zip } from './make'

async function bring(paths: string[], project: string | null = 'folders') {
  const c = await openCore()
  const box = new NotesIn(c, () => {})
  const report = await box.run(paths, project)
  return { c, report, all: c.db.all<{ id: string; title: string; content: string; project: string | null; day: string; n: number }>(`SELECT e.id, e.title, e.content, e.entry_date AS day, p.name AS project,
    (SELECT COUNT(*) FROM attachments a WHERE a.entry_id = e.id) AS n FROM entries e LEFT JOIN projects p ON p.id = e.project_id WHERE e.deleted_at IS NULL ORDER BY e.title, e.created_at`) }
}
const enex = (notes: { title: string; body?: string; file?: Buffer }[], name = '업무.enex'): string => {
  const at = join(tempDir(), name)
  const one = ({ title, body = '', file }: (typeof notes)[number]): string => {
    const md5 = file && createHash('md5').update(file).digest('hex')
    return `<note><title>${title}</title><created>20260413T010000Z</created><content><![CDATA[<en-note>${body}${file ? `<en-media type="image/png" hash="${md5}"/>` : ''}</en-note>]]></content>${
      file ? `<resource><data encoding="base64">${file.toString('base64')}</data><mime>image/png</mime><resource-attributes><file-name>image.png</file-name></resource-attributes></resource>` : ''}</note>`
  }
  writeFileSync(at, `<?xml version="1.0" encoding="UTF-8"?><en-export>${notes.map(one).join('')}</en-export>`)
  return at
}

it('제목과 날짜와 글이 같아도 붙인 그림이 다르면 둘 다 가져온다', async () => {
  const { all, report } = await bring([enex([{ title: '사진', file: PNG }, { title: '사진', file: Buffer.concat([PNG, Buffer.from('다름')]) }, { title: '사진', file: PNG }])])
  expect(all.map((e) => e.n)).toEqual([1, 1])
  expect(report).toMatchObject({ entries: 2, attachments: 2, skipped: 1 })
  expect(report.ids.sort()).toEqual(all.map((e) => e.id).sort())
})
it('할 일에 딸린 할 일을 잃지 않는다', async () => {
  const { all } = await bring([enex([{ title: '준비', body: '<ul><li><div><en-todo checked="true"/>준비</div><ul><li><div><en-todo/>도면</div></li><li><div><en-todo/>견적</div></li></ul></li></ul>' }])])
  expect(all[0]!.content).toMatch(/- \[x\] 준비\n\s+- \[ \] 도면\n\s+- \[ \] 견적/)
})
it('상한 파일 하나 때문에 기록과 다른 첨부를 놓치지 않는다', async () => {
  const at = await zip({ '메모.md': '# 메모\n![](a.png)\n![](b.png)\n', 'a.png': Buffer.from('상할 그림의 자료입니다'.repeat(20)), 'b.png': PNG })
  const data = readFileSync(at)
  // a.png의 압축한 자료만 바꾼다. 이름 뒤에서 바로 시작한다
  const from = data.indexOf('a.png') + 5
  for (let i = from + 4; i < from + 12; i++) data[i] = data[i]! ^ 0xff
  writeFileSync(at, data)
  const { all, report } = await bring([at])
  expect(report).toMatchObject({ entries: 1, attachments: 1, skipped: 0, ids: [all[0]!.id] })
  expect(all[0]).toMatchObject({ n: 1 })
  expect(all[0]!.content).toMatch(/^!\[\]\(a\.png\)\n!\[\]\([^)]+\/b\.png\)/)
  expect(report.warnings.join('\n')).toContain('파일을 읽지 못해 붙이지 않았습니다')
})
it('고른 파일을 모두 읽고, 읽지 못한 것은 알린다', async () => {
  const { all, report } = await bring([await zip({ '가/하나.md': '# 하나\n글\n' }, '가.zip'), await zip({ '나/둘.md': '# 둘\n글\n' }, '나.zip'), enex([{ title: '셋', body: '글' }]), await zip({ '그림.png': PNG }, '빈.zip')])
  expect(all.map((e) => [e.title, e.project])).toEqual([['둘', null], ['셋', '업무'], ['하나', null]])
  expect(report.warnings).toEqual(['빈.zip: 가져올 글을 찾지 못했습니다.'])
})
it('나누어 내보낸 Notion 자료는 서로 가리키는 링크가 이어진다', async () => {
  const [a, b] = ['0123456789abcdef0123456789abcdef', 'fedcba9876543210fedcba9876543210']
  const { all } = await bring([await zip({ [`가 ${a}.md`]: `# 가\n\n[나로](나%20${b}.md)\n` }, 'x-Part-1.zip'), await zip({ [`나 ${b}.md`]: '# 나\n\n글\n' }, 'x-Part-2.zip')])
  expect(all.find((e) => e.title === '가')!.content).toContain('[[나|나로]]')
})
it('머리글의 프로젝트를 쓰고, 읽지 못한 값은 글로 남긴다', async () => {
  const { all } = await bring([folder({
    'a.md': '---\nproject: 알파 과제\ndate: 2026-04-13\n---\n글\n', 'b.md': '---\ndue: 2026-12-30\n---\n글\n', 'c.md': '---\ndate: 다음 주\n---\n글\n', 'd.md': '---\ndate: 2026-04-13T09:00:00\n---\n글\n'
  })], null)
  expect(all[0]).toMatchObject({ title: 'a', project: '알파 과제', content: '글\n', day: '2026-04-13' })
  expect(all[1]!.content).toContain('due: 2026-12-30')
  expect(all[2]!.content).toContain('date: 다음 주')
  expect(all[3]).toMatchObject({ content: '글\n', day: '2026-04-13' })
})
it('Logseq: 끝이 없는 시간 기록 뒤의 글을 버리지 않고, ::가 든 글을 고치지 않는다', async () => {
  const none = new Map<string, string>()
  expect(fromLogseq('- TODO 가\n  :LOGBOOK:\n  CLOCK: [2026-04-13]\n- 나\n- 다', none)).toBe('- [ ] 가\n  :LOGBOOK:\n  CLOCK: [2026-04-13]\n- 나\n- 다')
  expect(fromLogseq('- TODO 가\n  :LOGBOOK:\n  CLOCK: [2026-04-13]\n  :END:\n- 나', none)).toBe('- [ ] 가\n- 나')
  const { all } = await bring([folder({ 'logseq/config.edn': '', 'pages/메모.md': '- C++의 std::vector 정리\n- 둘\n', 'pages/속성.md': 'type:: 책\ntags:: 읽기\n\n- 글\n' })])
  expect(all.find((e) => e.title === '메모')!.content).toContain('- C++의 std::vector 정리')
  expect(all.find((e) => e.title === '속성')!.content).toContain('type: 책')
})
it.each(['obsidian', 'joplin', 'notion', 'logseq'] as const)('%s: 본문에 적지 않은 첨부도 링크로 남는다', async (app) => {
  const c = await openCore()
  const e = c.entries.create({ title: '회의', content: '글\n', entryDate: '2026-04-13' })
  const file = join(tempDir(), '표 1.xlsx')
  writeFileSync(file, 'x')
  await c.attachments.addFiles(e.id, [file])
  const out: { name: string; data?: string }[] = []
  const x = new Exporter(c, { pdf: async () => Buffer.alloc(0), png: async () => [], mermaid: async () => null, toPng: async () => null } as never)
  for await (const f of appFiles(c, x, { entryIds: [e.id], format: 'md', app }, () => {})) out.push(f as never)
  const at = out.find((f) => f.name.endsWith('.xlsx'))!.name
  const link = /\]\(([^)]+)\)/.exec(String(out[0]!.data))![1]!
  expect(decodeURI(link).endsWith(at.split('/').at(-1)!)).toBe(true)
})
