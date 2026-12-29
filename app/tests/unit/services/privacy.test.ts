/** 내보내기에서 개인정보로 보이는 번호를 찾고 가린다. 번호는 모두 지어낸 것이다(shared/privacy.test.ts의 설명) */
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Exporter, type OutFile } from '../../../src/main/services/export/entry-files'
import { inspectNotes, maskedCore } from '../../../src/main/services/privacy'
import type { ExportRequest } from '../../../src/shared/types'
import { openCore } from './helpers'

const BODY = '신청인 주민번호 900101-1234567\r\n연락처 010-0000-1234\r\n\r\n[명단](attachments/900101-1234567.pdf)\r\n'
async function setup() {
  const c = await openCore()
  const a = c.entries.create({ title: '900101-1234567 신청', entryDate: '2026-12-01', content: BODY })
  const b = c.entries.create({ title: '정산', entryDate: '2026-12-02', content: '카드 4242-4242-4242-4242\n' })
  const out = async (req: Partial<ExportRequest>): Promise<OutFile[]> => {
    const files: OutFile[] = []
    await new Exporter(maskedCore(c, req.mask), {} as never).run({ entryIds: [a.id, b.id], format: 'md', ...req }, async (f) => void files.push(f))
    return files
  }
  return { c, a, b, out }
}

it('기록에서 찾은 것을 가린 모양으로만 돌려준다', async () => {
  const { c, a, b } = await setup()
  const r = inspectNotes(c.db, [a.id, b.id, a.id, '없는 기록'])
  expect(r).toMatchObject({ total: 2, docs: 2, counts: { resident: 2, mobile: 1, card: 1 }, fixed: { resident: 1 } })
  expect(JSON.stringify(r)).not.toMatch(/1234567|0000-1234|4242-4242-4242/)
})

it('고른 종류만 제목, 파일 이름, 본문에서 가리고 원본은 한 글자도 바꾸지 않는다', async () => {
  const { c, a, b, out } = await setup()
  const before = c.db.all('SELECT * FROM entries ORDER BY id')
  const plain = await out({})
  expect(plain[0]!.data).toContain(BODY)
  expect(await out({ mask: [] })).toEqual(plain)

  const [one, two] = await out({ mask: ['resident', 'mobile'], includeFrontMatter: true })
  expect(one!.name).toBe('2026-12-01_900101-XXXXXXX 신청.md')
  expect(one!.data).toContain('title: "900101-XXXXXXX 신청"')
  expect(one!.data).toContain('신청인 주민번호 900101-XXXXXXX\r\n연락처 010-XXXX-1234\r\n\r\n[명단](attachments/900101-1234567.pdf)\r\n')
  expect(two!.data).toBe(plain[1]!.data.toString().replace(/^/, two!.data.toString().split('# 정산')[0]!))
  const text = await out({ mask: ['resident', 'card'], format: 'txt', merge: true })
  expect(text[0]!.data).toContain('900101-XXXXXXX 신청')
  expect(text[0]!.data).toContain('4242-42XX-XXXX-4242')
  expect(text[0]!.data).toContain('010-0000-1234')
  expect(text[0]!.data).not.toContain('1234567')

  expect(c.db.all('SELECT * FROM entries ORDER BY id')).toEqual(before)
  expect([c.entries.require(a.id).content, c.entries.require(b.id).title]).toEqual([BODY, '정산'])
})

it('가려서 내보낼 때도 회의 녹음은 고를 때만 담고, 소리는 한 바이트도 바꾸지 않는다', async () => {
  const { c, a } = await setup()
  const sound = Buffer.from('지어낸 소리 900101-1234567')
  const list = c.attachments.addBytes(a.id, Buffer.from('명단'), '명단.pdf', 'application/pdf')
  const voice = c.attachments.addBytes(a.id, sound, 'voice_20261201_090000_1b9d6bcd.m4a', 'audio/mp4')
  const pack = (o: Partial<ExportRequest>): { names: string[]; text: string; files: string[] } => {
    const [note, ...rest] = new Exporter(maskedCore(c, o.mask), {} as never).zipItems({ entryIds: [a.id], format: 'md', includeAttachments: true, ...o })
    return { names: rest.map((f) => f.name), text: String(note!.data), files: rest.map((f) => f.file!) }
  }
  for (const mask of [undefined, ['resident']] as const) {
    const [off, on] = [pack({ mask: mask && [...mask] }), pack({ mask: mask && [...mask], includeVoices: true })]
    expect(off.names).toEqual([`attachments/${list.ref}`])
    expect(on.names).toEqual([`attachments/${list.ref}`, `attachments/${voice.ref}`])
    expect(on.text).toBe(off.text)
    expect(on.text.includes('주민번호 900101-1234567')).toBe(!mask)
    expect(readFileSync(on.files[1]!)).toEqual(sound)
  }
  // 본문에 링크한 녹음은 링크가 끊기지 않게 담는다
  c.entries.update(a.id, { content: `신청인 900101-1234567 [녹음](${voice.ref})` })
  const linked = pack({ mask: ['resident'] })
  expect(linked.names).toContain(`attachments/${voice.ref}`)
  expect(linked.text).toContain(`신청인 900101-XXXXXXX [녹음](attachments/${voice.ref})`)
})

it('다른 기록에서 끼워 넣은 블록도 가리고, 모르는 종류는 무시한다', async () => {
  const { c, a } = await setup()
  c.entries.create({ title: '원본', entryDate: '2026-12-03', content: '담당 주민번호 900101-1234567\n' })
  const ref = c.blocks.search('담당 주민번호')[0]!
  expect(maskedCore(c, ['resident']).blocks.resolve(ref.blockId)!.content).toBe('담당 주민번호 900101-XXXXXXX')
  expect(c.blocks.resolve(ref.blockId)!.content).toBe('담당 주민번호 900101-1234567')
  for (const none of [undefined, [], ['nothing' as never]]) expect(maskedCore(c, none)).toBe(c)
  // 나머지 기능은 원래 것을 그대로 쓴다
  expect(maskedCore(c, ['card']).entries.get(a.id)).toEqual(c.entries.get(a.id))
})

it('끼워 넣은 블록에만 있는 번호도 찾아 알리고, 가려서 내보낸다', async () => {
  const { c, out } = await setup()
  c.entries.create({ title: '원본', entryDate: '2026-12-03', content: '담당 주민번호 900101-1234567\n' })
  const ref = c.blocks.search('담당 주민번호')[0]!.blockId
  const e = c.entries.create({ title: '참고만', entryDate: '2026-12-04', content: `참고 ((${ref})) ((${ref})) ((abcdef))\n` })
  expect(inspectNotes(c.db, [e.id])).toMatchObject({ total: 1, docs: 1, counts: { resident: 1 }, spots: [{ title: '참고만', masked: '900101-XXXXXXX' }] })
  const text = async (mask: ExportRequest['mask']): Promise<string> => String((await out({ entryIds: [e.id], format: 'txt', mask }))[0]!.data)
  expect(await text(undefined)).toContain('담당 주민번호 900101-1234567 ↗ 원본')
  expect(await text(['resident'])).toContain('담당 주민번호 900101-XXXXXXX ↗ 원본')
  expect(await text(['resident'])).not.toContain('1234567')
})
