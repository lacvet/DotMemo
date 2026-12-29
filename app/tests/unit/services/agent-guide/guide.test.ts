import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AgentGuide } from '../../../../src/main/services/agent-guide'
import { MARK, skill, untouched } from '../../../../src/main/services/agent-guide/text'
import { importFiles } from '../../../../src/main/services/import-files'
import { openCore, tempDir } from '../helpers'

const make = (home = tempDir(), app = '/Applications/DotMemo.app', env = {}) => {
  const g = new AgentGuide({ home, env, place: { platform: 'darwin', app } })
  const read = (p: string): string => readFileSync(join(home, p), 'utf8')
  return { g, home, read, at: (p: string) => join(home, p) }
}
const [CLAUDE, CODEX, ORDERS] = ['.claude/skills/dotmemo/SKILL.md', '.agents/skills/dotmemo/SKILL.md', '.codex/AGENTS.md']

const OLD = { claude: '.claude/skills/snotion-record/SKILL.md', codex: '.agents/skills/snotion-record/SKILL.md', hand: '.codex/snotion-record.md' }
const COPY = readFileSync(join(import.meta.dirname, 'copied-by-hand.md'), 'utf8')
const put = (path: string, text: string): void => { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, text) }
const MARKED = readFileSync(join(import.meta.dirname, 'written-by-1.3.0.md'), 'utf8')

describe('예전 이름(snotion-record)으로 넣은 안내', () => {
  it('손으로 복사한 것: 새 버전에서 스스로 새 이름으로 바꾸고 예전 것을 치운다. 두 번째는 아무것도 하지 않는다', async () => {
    const { g, read, at } = make()
    put(at(OLD.claude), COPY)
    put(at(OLD.hand), COPY)
    put(at(ORDERS), 'S-Notion에 기록을 남기라고 하면 ~/.codex/snotion-record.md를 읽고 그대로 한다.\n# 내 지시\n')
    expect((await g.state()).map((x) => x.status)).toEqual(['renamed', 'renamed'])
    expect(await g.refresh()).toEqual({ updated: ['claude', 'codex'], failed: [] })
    expect((await g.state()).map((x) => x.status)).toEqual(['ready', 'ready'])
    expect([existsSync(at('.claude/skills/snotion-record')), existsSync(at(OLD.hand))]).toEqual([false, false])
    expect(read(ORDERS)).toContain('# 내 지시')
    expect(read(ORDERS)).not.toContain('snotion-record')
    expect(await g.refresh()).toEqual({ updated: [], failed: [] })
  })
  it('앱이 넣은 것: 다시 넣으면 새 이름만 남고, 옛 표시의 묶음도 하나로 바뀐다. 사용자가 둔 파일은 남긴다', async () => {
    const { g, read, at } = make()
    put(at(OLD.codex), MARKED)
    put(at('.agents/skills/snotion-record/내 메모.txt'), '내 것')
    put(at(ORDERS), '앞\n\n<!-- snotion:start -->\nDotMemo에 기록이나 일정, 할 일을 남기라고 하면 `/옛/자리/SKILL.md`를 읽고 그대로 한다.\n묶음 안에 내가 적은 줄\n<!-- snotion:end -->\n\n뒤\n')
    expect((await g.state())[1]!.status).toBe('renamed')
    await g.install('codex')
    expect([existsSync(at(OLD.codex)), read('.agents/skills/snotion-record/내 메모.txt')]).toEqual([false, '내 것'])
    expect(read(ORDERS)).not.toMatch(/snotion:|snotion-record|옛/)
    expect(read(ORDERS)).toMatch(/^앞\n[\s\S]*뒤\n/)
    expect(read(ORDERS).match(/dotmemo:start/g)).toHaveLength(1)
    expect(read(ORDERS)).toContain('묶음 안에 내가 적은 줄')
    expect(read(ORDERS).indexOf('묶음 안에 내가 적은 줄')).toBeLessThan(read(ORDERS).indexOf('dotmemo:start'))
  })
  it('사용자가 고쳐 쓴 안내는 스스로 바꾸지 않고, 직접 누르면 읽히지 않는 이름으로 남긴다', async () => {
    const { g, read, at } = make()
    put(at(OLD.claude), `${COPY}\n내가 더한 줄\n`)
    expect(await g.refresh()).toEqual({ updated: [], failed: [] })
    expect(existsSync(at(CLAUDE))).toBe(false)
    await g.remove('claude')
    expect(read(OLD.claude)).toContain('내가 더한 줄')
    await g.install('claude')
    expect((await g.state())[0]!.status).toBe('ready')
    expect([existsSync(at(OLD.claude)), read(`${OLD.claude}.bak`).includes('내가 더한 줄')]).toEqual([false, true])
  })
  it('표시 줄을 남긴 채 고쳐 쓴 안내도 묻지 않고 바꾸거나 지우지 않는다. 누르면 옆에 남긴다', async () => {
    const { g, read, at } = make()
    put(at(OLD.claude), MARKED.replace('## 지킬 것', '## 내 규칙\n- 짧게\n\n## 지킬 것'))
    mkdirSync(at('.codex'))
    await g.install('codex')
    writeFileSync(at(CODEX), `${read(CODEX)}내가 더한 줄\n`)
    expect(await g.refresh()).toEqual({ updated: [], failed: [] })
    expect([read(OLD.claude).includes('내 규칙'), read(CODEX).endsWith('내가 더한 줄\n')]).toEqual([true, true])
    await g.install('claude')
    await g.install('codex')
    expect([read(`${OLD.claude}.bak`).includes('내 규칙'), read(`${CODEX}.bak`).endsWith('내가 더한 줄\n')]).toEqual([true, true])
    writeFileSync(at(CODEX), `${read(CODEX)}또 더한 줄\n`)
    await g.remove('codex')
    expect(read(`${CODEX}.bak2`)).toContain('또 더한 줄')
  })
  it('손으로 넣은 Codex 안내를 고쳐 썼으면 그것을 가리키는 줄도 그대로 둔다', async () => {
    const { g, read, at } = make()
    put(at(OLD.hand), `${COPY}\n내 규칙\n`)
    const line = 'S-Notion에 기록을 남기라고 하면 ~/.codex/snotion-record.md를 읽고 그대로 한다.\n'
    put(at(ORDERS), line)
    expect(await g.refresh()).toEqual({ updated: [], failed: [] })
    expect(read(ORDERS)).toBe(line)
  })
  it('앱이 쓴 글은 자리가 어디든 알아보고, 한 글자라도 다르면 고친 것으로 본다', () => {
    const now = skill({ platform: 'win32', app: "C:\\앱\\o'b\\DotMemo.exe" })
    expect([now, MARKED, COPY, MARKED.replace('/Applications/DotMemo.app', '/다른 곳/DotMemo.app')].map(untouched)).toEqual([true, true, true, true])
    expect([now.replace('일정', '약속'), `${now} `, MARKED.replace('일정', '약속'), `${COPY} `, MARK, ''].map(untouched)).toEqual([false, false, false, false, false, false])
  })
  it('넣은 적이 없거나 도구가 없으면 새 버전에서도 아무것도 만들지 않는다', async () => {
    const { g, at } = make()
    mkdirSync(at('.claude'))
    expect(await g.refresh()).toEqual({ updated: [], failed: [] })
    expect(existsSync(at('.claude/skills'))).toBe(false)
  })
  it('같은 안내를 다른 자리의 앱이 넣었으면 그대로 두고, 그 앱이 없어졌으면 바꾼다', async () => {
    const other = join(tempDir(), 'DotMemo.app')
    mkdirSync(other)
    const { home } = make()
    mkdirSync(join(home, '.claude'))
    await make(home, other).g.install('claude')
    expect((await make(home).g.refresh()).updated).toEqual([])
    rmSync(other, { recursive: true })
    expect((await make(home).g.refresh()).updated).toEqual(['claude'])
  })
  it('지시 파일을 읽을 수 없으면 까닭을 알리고 나머지는 바꾼다', async () => {
    const { g, at } = make()
    put(at(OLD.claude), COPY)
    put(at(OLD.codex), MARKED)
    mkdirSync(at('.codex'))
    writeFileSync(at(ORDERS), Buffer.from([0xb3, 0xbb, 0x20, 0xc1]))
    expect(await g.refresh()).toMatchObject({ updated: ['claude'], failed: [{ id: 'codex' }] })
    expect(existsSync(at(OLD.codex))).toBe(true)
  })
})

describe('AI 도구에 안내 넣기', () => {
  it('보기만 해서는 아무것도 만들지 않고, 넣으면 앱의 자리가 적힌다', async () => {
    const { g, home, read, at } = make()
    expect(await g.state()).toEqual([{ id: 'claude', found: false, status: 'none', files: [at(CLAUDE)] }, { id: 'codex', found: false, status: 'none', files: [at(CODEX), at(ORDERS)] }])
    expect(existsSync(join(home, '.claude'))).toBe(false)
    expect((await g.install('claude'))[0]).toMatchObject({ found: true, status: 'ready' })
    expect(read(CLAUDE)).toMatch(/^---\nname: dotmemo\ndescription: /)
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
    expect(read(ORDERS)).toBe(`# 내 지시\n- 짧게 답한다\n\n<!-- dotmemo:start -->\nDotMemo에 기록이나 일정, 할 일을 남기라고 하면 \`${at(CODEX)}\`를 읽고 그대로 한다.\n<!-- dotmemo:end -->\n`)
    expect((await g.state())[1]).toMatchObject({ status: 'ready' })
    writeFileSync(at(ORDERS), `${read(ORDERS)}\n- 나중에 더한 줄\n`)
    expect((await g.remove('codex'))[1]).toMatchObject({ status: 'none' })
    expect(read(ORDERS)).toBe('# 내 지시\n- 짧게 답한다\n\n- 나중에 더한 줄\n')
    expect(existsSync(at('.agents/skills/dotmemo'))).toBe(false)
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
    mkdirSync(at('.claude/skills/dotmemo'), { recursive: true })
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
    expect(read('dot/over.md')).toContain('dotmemo:start')
    expect(lstatSync(at('.codex/AGENTS.override.md')).isSymbolicLink()).toBe(true)
    expect(existsSync(at(ORDERS))).toBe(false)
  })
  it('읽을 수 없는 시각은 버리지 않고 글로 남긴다', async () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'a.md'), '---\ntitle: 회의\nstart: 두시\n---\n글\n')
    const c = await openCore()
    await importFiles(c, [join(dir, 'a.md')], null)
    expect(c.db.get<{ content: string }>("SELECT content FROM entries WHERE title = '회의'")!.content).toContain('start: 두시')
  })
})

it('저장소의 Docs/ai에 둔 본이 앱이 넣는 것과 같다', () => {
  const at = join(import.meta.dirname, '../../../../../Docs/ai/dotmemo/SKILL.md')
  const text = skill({ platform: 'darwin', app: '/Applications/DotMemo.app' })
  if (process.env['WRITE_SKILL']) writeFileSync(at, text)
  expect(readFileSync(at, 'utf8')).toBe(text)
})
