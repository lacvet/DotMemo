import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AgentGuide } from '../../../../src/main/services/agent-guide'
import { importFiles } from '../../../../src/main/services/import-files'
import { readSpans, SPAN_SCOPE } from '../../../../src/shared/span'
import { openCore, tempDir } from '../helpers'

const make = (home = tempDir(), app = '/Applications/DotMemo.app', env = {}) => {
  const g = new AgentGuide({ home, env, place: { platform: 'darwin', app } })
  const read = (p: string): string => readFileSync(join(home, p), 'utf8')
  return { g, home, read, at: (p: string) => join(home, p) }
}
const [CLAUDE, CODEX, ORDERS] = ['.claude/skills/snotion-record/SKILL.md', '.agents/skills/snotion-record/SKILL.md', '.codex/AGENTS.md']

describe('AI 도구에 안내 넣기', () => {
  it('보기만 해서는 아무것도 만들지 않고, 넣으면 앱의 자리가 적힌다', async () => {
    const { g, home, read, at } = make()
    expect(await g.state()).toEqual([{ id: 'claude', found: false, status: 'none', files: [at(CLAUDE)] }, { id: 'codex', found: false, status: 'none', files: [at(CODEX), at(ORDERS)] }])
    expect(existsSync(join(home, '.claude'))).toBe(false)
    expect((await g.install('claude'))[0]).toMatchObject({ found: true, status: 'ready' })
    expect(read(CLAUDE)).toMatch(/^---\nname: snotion-record\ndescription: /)
    expect(read(CLAUDE)).toContain('open -g -a "/Applications/DotMemo.app"')
    expect(existsSync(join(home, '.codex'))).toBe(false)
  })
  it('Codex: 있던 지시는 그대로 두고 우리 묶음만 더하고 뺀다', async () => {
    const { g, read, at } = make()
    mkdirSync(at('.codex'))
    const mine = '# 내 지시\n- 짧게 답한다\n'
    writeFileSync(at(ORDERS), mine)
    await g.install('codex')
    await g.install('codex')
    expect(read(ORDERS)).toBe(`# 내 지시\n- 짧게 답한다\n\n<!-- snotion:start -->\nDotMemo에 기록이나 일정, 할 일을 남기라고 하면 \`${at(CODEX)}\`를 읽고 그대로 한다.\n<!-- snotion:end -->\n`)
    expect((await g.state())[1]).toMatchObject({ status: 'ready' })
    writeFileSync(at(ORDERS), `${read(ORDERS)}\n- 나중에 더한 줄\n`)
    expect((await g.remove('codex'))[1]).toMatchObject({ status: 'none' })
    expect(read(ORDERS)).toBe('# 내 지시\n- 짧게 답한다\n\n- 나중에 더한 줄\n')
    expect(existsSync(at('.agents/skills/snotion-record'))).toBe(false)
  })
  it('끝 표시가 지워진 묶음 뒤에 적은 글을 지우지 않는다', async () => {
    const { g, read, at } = make()
    mkdirSync(at('.codex'))
    writeFileSync(at(ORDERS), '<!-- snotion:start -->\n예전 안내\n\n# 내가 적은 지시\n')
    await g.install('codex')
    await g.install('codex')
    expect(read(ORDERS)).toContain('# 내가 적은 지시')
    await g.remove('codex')
    expect(read(ORDERS)).toContain('# 내가 적은 지시')
  })
  it('UTF-8이 아닌 지시 파일은 고치지 않고 알린다', async () => {
    const { g, at } = make()
    mkdirSync(at('.codex'))
    for (const data of [Buffer.from([0xb3, 0xbb, 0x20, 0xc1, 0xf6, 0xbd, 0xc3, 0x0a]), Buffer.from('my rules\n', 'utf16le')]) {
      writeFileSync(at(ORDERS), data)
      await expect(g.install('codex')).rejects.toThrow('UTF-8')
      expect(readFileSync(at(ORDERS)).equals(data)).toBe(true)
      expect(existsSync(at(CODEX))).toBe(false)
      expect((await g.state())[1]!.status).toBe('none')
    }
  })
  it('우리만 쓴 지시 파일은 뺄 때 지우고, 직접 넣은 예전 줄은 새것으로 바꾼다', async () => {
    const { g, read, at } = make()
    mkdirSync(at('.codex'))
    writeFileSync(at(ORDERS), '\nDotMemo에 기록을 남기라고 하면 ~/.codex/snotion-record.md를 읽고 그대로 한다.\n')
    await g.install('codex')
    expect(read(ORDERS).match(/DotMemo에/g)).toHaveLength(1)
    await g.remove('codex')
    expect(existsSync(at(ORDERS))).toBe(false)
  })
  it('같은 이름의 다른 안내는 옆에 남기고, 지울 때도 건드리지 않는다', async () => {
    const { g, read, at } = make()
    mkdirSync(at('.claude/skills/snotion-record'), { recursive: true })
    writeFileSync(at(CLAUDE), '직접 쓴 안내')
    expect((await g.state())[0]).toMatchObject({ status: 'other' })
    await g.remove('claude')
    expect(read(CLAUDE)).toBe('직접 쓴 안내')
    await g.install('claude')
    expect(read(`${CLAUDE}.bak`)).toBe('직접 쓴 안내')
    await g.remove('claude')
    expect([existsSync(at(CLAUDE)), read(`${CLAUDE}.bak`)]).toEqual([false, '직접 쓴 안내'])
  })
  it('앱의 자리가 바뀌면 다시 넣으라고 알린다', async () => {
    const { g, home } = make()
    await g.install('claude')
    expect((await make(home, '/Users/a/Applications/DotMemo.app').g.state())[0]).toMatchObject({ status: 'old' })
  })
  it('AGENTS.override.md를 쓰면 거기에 넣고, 바로 가기는 바로 가기로 남긴다', async () => {
    const { g, read, at } = make()
    mkdirSync(at('.codex'))
    mkdirSync(at('dot'))
    writeFileSync(at('dot/over.md'), '먼저 읽는 지시\n')
    symlinkSync(at('dot/over.md'), at('.codex/AGENTS.override.md'))
    await g.install('codex')
    expect(read('dot/over.md')).toContain('snotion:start')
    expect(lstatSync(at('.codex/AGENTS.override.md')).isSymbolicLink()).toBe(true)
    expect(existsSync(at(ORDERS))).toBe(false)
  })
  it('안내에 적은 보기를 그대로 열면 기록, 시간이 있는 일정, 여러 날 일정이 된다', async () => {
    const { g } = make()
    const dir = tempDir()
    const files = [...g.text().matchAll(/```markdown\n([\s\S]*?)```/g)].map((m, i) => { const p = join(dir, `${i}.md`); writeFileSync(p, m[1]!); return p })
    expect(files).toHaveLength(3)
    const c = await openCore()
    expect(await importFiles(c, files, null)).toMatchObject({ entries: 3, projects: 1, warnings: [] })
    const of = (t: string) => c.entries.require(c.db.get<{ id: string }>('SELECT id FROM entries WHERE title = ?', [t])!.id)
    expect(of('작업 정리 - 로그인 오류 고침')).toMatchObject({ entryDate: '2026-12-27', startTime: null })
    expect(of('작업 정리 - 로그인 오류 고침').content).not.toContain('---')
    expect(of('설비 점검 회의')).toMatchObject({ entryDate: '2026-12-30', startTime: '14:00', endTime: '15:30' })
    expect(readSpans(c.views.list(SPAN_SCOPE))).toMatchObject([{ title: '부산 출장', from: '2027-01-04', to: '2027-01-06' }])
    expect(of('부산 출장').content).toBe('- 묵는 곳과 만날 사람\n')
  })
  it('읽을 수 없는 시각은 버리지 않고 글로 남긴다', async () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'a.md'), '---\ntitle: 회의\nstart: 두시\n---\n글\n')
    const c = await openCore()
    await importFiles(c, [join(dir, 'a.md')], null)
    expect(c.db.get<{ content: string }>("SELECT content FROM entries WHERE title = '회의'")!.content).toContain('start: 두시')
  })
})
