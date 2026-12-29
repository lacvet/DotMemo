import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { AgentGuide } from '../../../src/main/services/agent-guide'
import { prompt } from '../../../src/main/services/ai/prompts'
import { guessFor } from '../../../src/main/services/order-fit'
import { openDocument, orderText, readOrder } from '../../../src/main/services/order-file'
import { openCore, tempDir } from './helpers'

const put = async (c: Core, text: string, name = '2026-12-29.md') => {
  const p = join(tempDir(), name)
  writeFileSync(p, text)
  const r = await openDocument(c, p).catch(() => null)
  return { r, e: r?.id ? c.entries.require(r.id) : null, text: readFileSync(`${p}.result.txt`, 'utf8'), path: p }
}
const note = (head: string, body = '글\n'): string => `---\ndotmemo: note\n${head}\n---\n${body}`
const projectOf = (c: Core, id: string | null | undefined) => c.projects.list().find((p) => p.id === id)?.name
const allow = (c: Core): void => c.settings.setMany({ v5_ai_agent_edit: 'true' })

describe('제목', () => {
  it.each([
    ['앞에 빈 줄', `\n\n${note('title: 로그인 고침')}`], ['BOM', `\uFEFF${note('title: 로그인 고침')}`],
    ['코드로 감쌈', `\`\`\`markdown\n${note('title: 로그인 고침')}\`\`\`\n`], ['접은 제목', note('title: >\n  로그인\n  고침')], ['윈도우 줄바꿈', note('title: 로그인 고침').replace(/\n/g, '\r\n')]
  ])('머리글을 조금 다르게 적어도 제목이 날짜가 되지 않는다: %s', async (_why, text) => {
    const { e, text: told } = await put(await openCore(), text)
    expect(told).toMatch(/^OK\n/)
    expect(e!.title).toBe('로그인 고침')
    expect(e!.content.trim()).toBe('글')
  })
  it('읽지 못하는 머리글은 보통 글로 가져오지 않고 알린다', async () => {
    const c = await openCore()
    const { r, text } = await put(c, note('title: 로그인 고침\n이상한 줄'))
    expect(r).toBeNull()
    expect(text).toContain('머리글을 읽을 수 없습니다')
    expect(c.entries.list({})).toHaveLength(0)
  })
  it('날짜만 적은 제목은 받지 않는다. 찾을 때는 받는다', () => {
    for (const t of ['2026-12-29', '2026년 12월 29일', '2026.12.29 (화)']) expect(() => readOrder(note(`title: ${t}`))).toThrow('날짜만 적었습니다')
    expect(readOrder('---\ndotmemo: find\ntitle: 2026-12-29\n---\n')!.title).toBe('2026-12-29')
    expect(readOrder(note('title: 2026-12-29 점검'))!.title).toBe('2026-12-29 점검')
  })
  it('앱에 시키지 않은 글은 건드리지 않는다', () => {
    for (const t of ['# 글\ndotmemo: note\n', '---\ntitle: a\n---\ndotmemo: note\n', '```\ncode\n```\n']) expect(orderText(t)).toBeNull()
  })
  it('같은 날 같은 제목이 있으면 알린다', async () => {
    const c = await openCore()
    await put(c, note('title: 점검 보고\ndate: 2026-12-29', '하나\n'))
    expect((await put(c, note('title: 점검보고\ndate: 2026-12-29', '둘\n'))).text).toContain('같은 제목의 기록이 이미 있습니다')
  })
})

describe('프로젝트', () => {
  it('조금 다르게 적어도 있는 프로젝트에 넣는다', async () => {
    const c = await openCore()
    c.projects.create({ name: '고객 포털' })
    const { e, text } = await put(c, note('title: 로그인\nproject: 고객포탈'))
    expect(projectOf(c, e!.projectId)).toBe('고객 포털')
    expect(text).toContain('‘고객포탈’을(를) 있는 프로젝트 ‘고객 포털’')
    expect(c.projects.list()).toHaveLength(1)
  })
  it('없으면 만들지 않고 알린다. 이름은 허락한 뒤에만 알려 준다', async () => {
    const c = await openCore()
    c.projects.create({ name: '비밀 과제' })
    const no = await put(c, note('title: 로그인\nproject: 물류'))
    expect(no.r).toBeNull()
    expect(no.text).toContain('‘물류’ 프로젝트가 없습니다')
    expect(no.text).not.toContain('비밀')
    allow(c)
    expect((await put(c, note('title: 로그인\nproject: 물류'))).text).toContain('있는 프로젝트: 비밀 과제')
    expect(c.entries.list({})).toHaveLength(0)
    const yes = await put(c, note('title: 로그인\nproject: 물류\nnewproject: yes'))
    expect(projectOf(c, yes.e!.projectId)).toBe('물류')
  })
  it('프로젝트가 하나도 없으면 전처럼 만든다', async () => {
    const c = await openCore()
    expect(projectOf(c, (await put(c, note('title: 로그인\nproject: 물류'))).e!.projectId)).toBe('물류')
  })
  it('고칠 때도 같다', async () => {
    const c = await openCore()
    allow(c)
    c.projects.create({ name: '고객 포털' })
    const id = c.entries.create({ title: '로그인', content: '' }).id
    expect((await put(c, `---\ndotmemo: edit\nid: ${id}\nproject: 물류\n---\n`)).text).toContain('있는 프로젝트: 고객 포털')
    await put(c, `---\ndotmemo: edit\nid: ${id}\nproject: 고객포털\n---\n`)
    expect(projectOf(c, c.entries.require(id).projectId)).toBe('고객 포털')
  })
})

describe('태그와 연관된 기록', () => {
  const seed = async (): Promise<Core> => {
    const c = await openCore()
    const p = c.projects.create({ name: '설비' }).id
    c.entries.create({ title: '2호기 압력 초과 원인', content: '밸브', tags: ['업무/점검', '압력'], projectId: p })
    c.entries.create({ title: '식당 메뉴', content: '', tags: ['생활'] })
    c.entries.create({ title: '주간 계획', content: '', tags: ['계획'] })
    c.entries.create({ title: '사내 교육', content: '', tags: ['교육'] })
    return c
  }
  it('태그를 적지 않으면 이미 쓰는 태그에서 고르고, 새 태그를 만들지 않는다', async () => {
    const c = await seed()
    const { e, text } = await put(c, note('title: 2호기 점검 결과\nproject: 설비', '압력을 쟀다. 압력이 높다. 압력을 다시 잰다.\n'))
    expect(e!.tags.map((t) => t.name).sort()).toEqual(['압력', '업무/점검'])
    expect(text).toContain('있는 태그를 붙였습니다')
    expect(c.tags.list()).toHaveLength(5)
  })
  it('적은 태그는 있는 것에 맞추고 더하지 않는다', async () => {
    const c = await seed()
    const { e, text } = await put(c, note('title: 2호기 점검 결과\ntags: [점검, 물류]'))
    expect(e!.tags.map((t) => t.name).sort()).toEqual(['물류', '업무/점검'])
    expect(text).toContain('새 태그가 생겼습니다: #물류')
  })
  it('보내지 않을 태그는 스스로 붙이거나 추천하지 않는다', async () => {
    const c = await seed()
    c.settings.setMany({ v5_ai_skip_tags: '압력' })
    const { e } = await put(c, note('title: 압력 점검', '압력 압력 압력\n'))
    expect(e!.tags.map((t) => t.name)).toEqual(['업무/점검'])
    expect(guessFor(c, e!.id, false)).not.toContain('압력')
  })
  it('연관된 기록을 끝에 잇고, 상관없는 것과 보내지 않을 기록은 잇지 않는다', async () => {
    const c = await seed()
    const text = note('title: 2호기 압력 다시 잼\nproject: 설비\ntags: [압력, 점검]', '정상이다.\n')
    const a = await put(c, text)
    expect(c.entries.require(a.e!.id).content).toBe('정상이다.\n\n이어진 기록: [[2호기 압력 초과 원인]]\n')
    expect(c.links.forEntry(a.e!.id).outgoing.map((l) => l.title)).toEqual(['2호기 압력 초과 원인'])
    // 허락 전에는 AI에게 다른 기록의 제목을 알리지 않는다
    expect(a.text).toContain('연관된 기록 1건')
    expect(a.text).not.toContain('초과 원인')
    // 같은 파일을 다시 열어도 늘지 않는다
    expect((await openDocument(c, a.path)).isNew).toBe(false)
    for (const off of [{ v5_ai_links: 'false', v5_ai_skip_tags: '' }, { v5_ai_links: 'true', v5_ai_skip_tags: '압력' }]) {
      const d = await seed()
      d.settings.setMany(off)
      expect((await put(d, text)).e!.content).toBe('정상이다.\n')
    }
  })
  it('조금 다르게 적은 제목으로도 찾고, 비슷한 것이라고 알린다', async () => {
    const c = await seed()
    allow(c)
    const { text } = await put(c, '---\ndotmemo: find\ntitle: 압력 2호기 원인\n---\n')
    expect(text).toContain('title: 2호기 압력 초과 원인')
    expect(text).toContain('비슷한 것을 찾았습니다')
    expect((await put(c, '---\ndotmemo: find\ntitle: 압력 2호기 원인\nuntil: 2020-01-01\n---\n')).text).toMatch(/^ERROR/)
  })
})

describe('말투', () => {
  it('고른 말투와 다른 문장을 AI에게 알린다', async () => {
    const c = await openCore()
    c.settings.setMany({ v5_ai_tone: 'formal' })
    expect((await put(c, note('title: 점검', '점검했습니다. 압력이 높다.\n'))).text).toContain('1개 있습니다: “압력이 높다.”')
    expect((await put(c, note('title: 점검 둘', '점검했습니다.\n'))).text).not.toContain('말투')
  })
  it('안내와 모델에게 시키는 말에 들어간다', () => {
    const guide = (tone: 'keep' | 'brief'): string => new AgentGuide({ home: '/none', env: {}, place: { platform: 'darwin', app: '/A.app' }, tone: () => tone }).text()
    expect(guide('brief')).toContain('**개조식**')
    expect(guide('keep')).not.toContain('개조식')
    const say = (job: 'polish' | 'tasks' | 'summary', tone: 'keep' | 'formal'): string => prompt(job, [{ title: '', text: '글' }], { say: '', today: '2026-12-29', tone }).system
    expect(say('polish', 'formal')).toContain('-습니다')
    expect(say('polish', 'keep')).toContain('Keep the meaning, the tone')
    expect(say('tasks', 'formal')).not.toContain('Tone')
    expect(say('summary', 'keep')).not.toContain('Tone')
  })
})
