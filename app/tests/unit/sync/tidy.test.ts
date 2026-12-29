/** 폴더에서 더는 쓰지 않는 첨부 파일을 치우는 것 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openCore } from '../services/helpers'
import { attach, days, edited, fileIn, inSlot, later, link, type Pc, save, settle, slot, team, view, waiting } from './team'

describe('폴더의 예전 첨부 파일 치우기', () => {
  it('고치기 전의 파일은 30일 뒤에 지우고, 쓰는 파일은 남긴다', async () => {
    const { pcs: [a, b], entry } = await edited(['a', 'b'])
    expect(inSlot(a!, '처음', '고침')).toEqual([true, true])
    await days(29, a!, b!)
    expect(inSlot(a!, '처음', '고침')).toEqual([true, true])
    await days(3, a!, b!)
    expect(inSlot(a!, '처음', '고침')).toEqual([false, true])
    expect(view(b!, entry)).toEqual(['표.xlsx=고침'])
    // 새로 잇는 컴퓨터도 다 받는다
    const c = await link('c', await openCore(), a!.folder.root)
    await c.sync()
    expect([view(c, entry), waiting(c)]).toEqual([['표.xlsx=고침'], 0])
  })
  it('날마다 고쳐도 폴더에는 한 달 치만 쌓인다', async () => {
    const { pcs: [a, b], entry } = await edited(['a', 'b'])
    const count = (): number => readdirSync(join(a!.folder.root, 'devices', a!.folder.device, 'files'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length
    const sizes: number[] = []
    for (let i = 0; i < 90; i++) {
      save(fileIn(a!, entry), `판 ${i}`)
      await days(1, a!, b!)
      if (i % 30 === 29) sizes.push(count())
    }
    expect(Math.max(...sizes)).toBeLessThanOrEqual(34)
    expect(sizes[2]).toBe(sizes[1])
    expect(view(b!, entry)).toEqual(['표.xlsx=판 89'])
  })
  it('다른 컴퓨터의 첨부가 이 자리의 파일을 쓰면 지우지 않는다', async () => {
    const [a, b] = await team(['a', 'b'])
    const entry = a!.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
    attach(a!, entry, '처음')
    await settle(a!, b!)
    const other = b!.core.entries.create({ title: '다른 기록' }).id
    attach(b!, other, '처음')
    save(fileIn(a!, entry), '고침')
    await settle(b!, a!)
    // b는 a의 첨부에 있는 파일을 올리지 않았다
    expect([inSlot(a!, '처음'), inSlot(b!, '처음')]).toEqual([[true], [false]])
    await days(40, a!, b!)
    expect(inSlot(a!, '처음')).toEqual([true])
    const c = await link('c', await openCore(), a!.folder.root)
    await c.sync()
    expect([view(c, entry), view(c, other), waiting(c)]).toEqual([['표.xlsx=고침'], ['표.xlsx=처음'], 0])
    // b도 그 첨부를 떼면 그때부터 30일을 센다
    b!.core.attachments.remove(b!.core.attachments.list(other)[0]!.id)
    await days(29, b!, a!, c)
    expect(inSlot(a!, '처음')).toEqual([true])
    await days(4, b!, a!, c)
    expect(inSlot(a!, '처음')).toEqual([false])
  })
  it('폴더에 있어도 아무도 쓰지 않는 파일이면 믿지 않고 따로 올린다', async () => {
    const { pcs: [a, b] } = await edited(['a', 'b'])
    const other = b!.core.entries.create({ title: '다른 기록' }).id
    attach(b!, other, '처음')
    await b!.sync()
    expect([inSlot(a!, '처음'), inSlot(b!, '처음')]).toEqual([[true], [true]])
  })
  it('다시 쓰게 된 파일은 날을 처음부터 센다', async () => {
    const { pcs: [a, b], entry } = await edited(['a', 'b'])
    await days(20, a!, b!)
    const again = attach(a!, entry, '처음', '덤.xlsx')
    await a!.sync()
    a!.core.attachments.remove(again)
    await days(20, a!, b!)
    expect(inSlot(a!, '처음')).toEqual([true])
    await days(13, a!, b!)
    expect(inSlot(a!, '처음')).toEqual([false])
  })
  it('목록을 읽지 못하는 컴퓨터가 있거나 예전 버전이 있으면 지우지 않는다', async () => {
    const { pcs: [a, b] } = await edited(['a', 'b'])
    const items = join(b!.folder.root, 'devices', b!.folder.device, 'items')
    b!.core.entries.create({ title: 'b의 기록' })
    await settle(b!, a!)
    const [name] = readdirSync(items)
    renameSync(join(items, name!), join(items, 'away'))
    await days(40, a!)
    expect(inSlot(a!, '처음')).toEqual([true])
    renameSync(join(items, 'away'), join(items, name!))
    // 자리만 있고 목록이 아직 없는 컴퓨터
    const half = join(a!.folder.root, 'devices', '0123456789ab')
    mkdirSync(half)
    await days(40, a!, b!)
    expect(inSlot(a!, '처음')).toEqual([true])
    rmSync(half, { recursive: true })
    const head = join(b!.folder.root, 'devices', b!.folder.device, 'head.json')
    const now = readFileSync(head, 'utf8')
    writeFileSync(head, JSON.stringify({ ...JSON.parse(now), knows: 2 }))
    await days(40, a!)
    expect(inSlot(a!, '처음')).toEqual([true])
    writeFileSync(head, now)
    await days(2, a!)
    expect(inSlot(a!, '처음')).toEqual([false])
  })
  it('지우는 동안 다른 컴퓨터가 그 파일을 쓰기 시작했으면, 그 컴퓨터가 하루 안에 다시 올린다', async () => {
    const [a, b, c] = await team(['a', 'b', 'c'])
    const entry = a!.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
    attach(a!, entry, '처음')
    await settle(a!, b!, c!)
    const mine = join(b!.folder.root, 'devices', b!.folder.device)
    const [stale, fresh] = [`${b!.folder.root}-stale`, `${b!.folder.root}-fresh`]
    cpSync(mine, stale, { recursive: true })
    const other = b!.core.entries.create({ title: '다른 기록' }).id
    attach(b!, other, '처음')
    await b!.sync()
    expect(inSlot(b!, '처음')).toEqual([false])
    // a의 폴더에는 b가 올린 것이 한 달 넘게 오지 않았다
    renameSync(mine, fresh)
    renameSync(stale, mine)
    save(fileIn(a!, entry), '고침')
    await days(34, a!)
    expect(inSlot(a!, '처음')).toEqual([false])
    rmSync(mine, { recursive: true })
    renameSync(fresh, mine)
    await c!.sync()
    expect(waiting(c!)).toBe(1)
    await days(2, b!)
    await settle(a!, b!, c!)
    expect([view(a!, other), view(c!, other), waiting(a!), waiting(c!)]).toEqual([['표.xlsx=처음'], ['표.xlsx=처음'], 0, 0])
  })
  it('오래 꺼 두었다 켜면 폴더가 새로 도착할 때까지 한 시간을 기다린다', async () => {
    const { pcs: [a, b] } = await edited(['a', 'b'])
    await days(2, a!, b!)
    later(60)
    await a!.sync()
    later(0.02)
    await a!.sync()
    expect(inSlot(a!, '처음')).toEqual([true])
    later(0.03)
    await a!.sync()
    expect(inSlot(a!, '처음')).toEqual([false])
  })
  it('지우는 도중에 꺼져도 다음 날 마저 지우고, 올리다 남은 조각도 치운다', async () => {
    const { pcs: [a, b], entry } = await edited(['a', 'b'])
    for (const t of ['둘째', '셋째', '넷째']) {
      save(fileIn(a!, entry), t)
      await settle(a!, b!)
    }
    writeFileSync(`${slot(a!, '처음')}.tmp`, '올리다 꺼짐')
    await days(29, a!, b!)
    expect(existsSync(`${slot(a!, '처음')}.tmp`)).toBe(false)
    later(2)
    a!.stop = () => inSlot(a!, '처음', '고침', '둘째', '셋째').includes(false)
    await expect(a!.sync()).rejects.toThrow()
    a!.stop = () => false
    expect(inSlot(a!, '처음', '고침', '둘째', '셋째').filter((x) => !x)).toHaveLength(1)
    await days(2, a!, b!)
    expect(inSlot(a!, '처음', '고침', '둘째', '셋째', '넷째')).toEqual([false, false, false, false, true])
    expect([view(b!, entry), waiting(b!)]).toEqual([['표.xlsx=넷째'], 0])
  })
  it('예전 파일을 가진 채 오래 꺼져 있던 컴퓨터도 고친 것까지 그대로 맞춘다', async () => {
    const pcs = await team(['a', 'b', 'c'])
    const [a, b, c] = pcs as [Pc, Pc, Pc]
    const entry = a.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
    attach(a, entry, '처음')
    await settle(...pcs)
    for (let i = 0; i < 3; i++) {
      save(fileIn(a, entry), `a의 ${i}`)
      await settle(a, b)
    }
    save(fileIn(c, entry), 'c가 꺼지기 전에 고침')
    await days(50, a, b)
    expect(inSlot(a, '처음', 'a의 0', 'a의 1', 'a의 2')).toEqual([false, false, false, true])
    await settle(c, a, b)
    for (const p of pcs) expect([view(p, entry), waiting(p)]).toEqual([['표 (충돌 사본).xlsx=c가 꺼지기 전에 고침', '표.xlsx=a의 2'], 0])
  })
  it('폴더의 예전 파일이 없어도, 예전 백업으로 다시 이은 컴퓨터가 지운 첨부를 되살리지 않는다', async () => {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const entry = a.core.entries.create({ title: '회의' }).id
    const id = attach(a, entry, '처음')
    await settle(a, b, c)
    a.core.attachments.remove(id)
    await settle(a, b)
    // 지웠다는 말을 b가 이어받으면 무엇을 지웠는지는 남지 않는다
    expect(await b.release(a)).toBeNull()
    await days(40, b)
    rmSync(join(c.folder.root, 'devices', c.folder.device), { recursive: true })
    const again = await link('c', c.core, c.folder.root)
    await settle(again, b)
    expect([view(again, entry), view(b, entry)]).toEqual([[], []])
  })
})
