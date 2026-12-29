/** 올리다 멈췄거나 고장 나서 돌아오지 않는 컴퓨터를 빼는 것 */
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openCore, tempDir } from '../services/helpers'
import { attach, batches, cutOff, days, devices, edited, fileIn, fresh, home, inSlot, later, link, type Loss, type Pc, save, settle, slot, team, view, waiting } from './team'

const titles = (p: Pc): string[] => p.core.entries.list({}).map((x) => x.title).sort()
const write = (p: Pc, n: number, title = '가져온'): void => p.core.db.tx(() => { for (let i = 0; i < n; i++) p.core.entries.create({ title: `${title} ${i}` }) })
/** 버릴 것을 확인하고 뺀다 */
async function agree(a: Pc, b: Pc): Promise<Loss['loss']> {
  const { loss } = (await a.release(b)) as Loss
  expect(devices(a)).toContain(b.folder.device)
  expect(await a.release(b, loss.keys)).toEqual(loss.batches || loss.more ? { stopped: true } : null)
  expect(devices(a)).not.toContain(b.folder.device)
  return loss
}

describe('올리다 멈춘 컴퓨터', () => {
  it('목록을 적기 전에 꺼졌어도 폴더에 온 묶음은 받아서 넘겨받고, 돌아오면 나머지도 온다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    b.core.entries.create({ title: '옛 기록' })
    await settle(a, b)
    write(b, 1200)
    await cutOff(b, 2)
    expect(await a.release(b)).toEqual({ stopped: true })
    expect([existsSync(home(b)), titles(a).length]).toEqual([false, 1001])
    expect(titles(await fresh(a)).length).toBe(1001)
    await settle(b, a)
    expect(titles(a).length).toBe(1201)
  })
  it('목록만 늦게 오면, 와 있는 묶음과 첨부를 받은 뒤에 뺀다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = b.core.entries.create({ title: '회의' }).id
    b.core.entries.create({ title: '고치지 않은 기록' })
    await settle(a, b)
    const head = readFileSync(home(b, 'head.json'))
    b.core.entries.update(e, { content: '마지막 날 쓴 회의록' })
    attach(b, e, '계약서')
    await b.sync()
    writeFileSync(home(b, 'head.json'), head)
    await days(3, a)
    expect(await a.release(b)).toEqual({ stopped: true })
    for (const p of [a, await fresh(a)]) expect([p.core.entries.get(e)?.content, view(p, e), waiting(p)]).toEqual(['마지막 날 쓴 회의록', ['표.xlsx=계약서'], 0])
  })
  it('첫 맞추기를 끝내지 못해 목록이 아예 없어도 받아서 뺀다. 빈 자리는 그냥 뺀다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    await a.sync()
    const e = b.core.entries.create({ title: '회의', content: '회사에서' }).id
    attach(b, e, '계약서')
    write(b, 600)
    await cutOff(b, 1)
    expect((await a.sync()).unnamed).toEqual([b.folder.device])
    // 묶음 하나는 500개이고 첨부가 먼저 실린다
    expect(await a.release(b)).toEqual({ stopped: true })
    expect([titles(a).length, devices(a)]).toEqual([499, [a.folder.device]])
    expect(titles(await fresh(a)).length).toBe(499)
    await settle(b, a)
    expect([titles(a).length, view(a, e), a.core.entries.get(e)?.content]).toEqual([601, ['표.xlsx=계약서'], '회사에서'])
    const empty = join(a.folder.root, 'devices', '0123456789ab')
    mkdirSync(join(empty, 'items'), { recursive: true })
    expect(await a.release('0123456789ab')).toBeNull()
    expect(existsSync(empty)).toBe(false)
  })
  it('받은 뒤 넘겨받기 전에 꺼지고 그 자리가 손으로 지워져도, 받은 것은 이 컴퓨터가 이어서 알린다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    await a.sync()
    const e = b.core.entries.create({ title: '회의' }).id
    write(b, 600)
    await cutOff(b, 1)
    const n = batches(a).length
    a.stop = () => titles(a).length >= 500 && batches(a).length === n
    await expect(a.release(b)).rejects.toThrow()
    a.stop = () => false
    rmSync(home(b), { recursive: true })
    await a.sync()
    expect(titles(await fresh(a)).length).toBe(titles(a).length)
    await settle(b, a)
    expect(a.core.entries.get(e)?.title).toBe('회의')
  })
  it('고친 첨부의 앞부분(예전 것을 지우라는 말)만 왔으면 예전 첨부를 지우지 않는다', async () => {
    const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as { pcs: [Pc, Pc]; entry: string }
    save(fileIn(b, entry), 'b가 고침')
    await cutOff(b, 1)
    // 고친 첨부가 많으면 지우라는 말은 앞의 묶음에, 새 첨부는 뒤의 묶음에 실린다
    const seq = Number(batches(b).at(-1)!.slice(0, 8))
    const wires = (await b.folder.readBatch(b.folder.device, seq))!.filter((w) => w.kind !== 'attachment' || !w.fields)
    expect(wires.map((w) => w.kind)).toContain('attachment')
    await b.folder.writeBatch(seq, wires)
    expect(await a.release(b)).toEqual({ stopped: true })
    expect([view(a, entry), waiting(a)]).toEqual([['표.xlsx=고침'], 0])
    expect(view(await fresh(a), entry)).toEqual(['표.xlsx=고침'])
    await settle(b, a)
    for (const p of [a, b]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=b가 고침'], 0])
  })
  it('묶음이 빠졌거나 읽히지 않으면 몇 개인지 알리고, 확인하면 나머지를 받아서 뺀다. 돌아오면 다 온다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    b.core.entries.create({ title: '옛 기록' })
    await settle(a, b)
    write(b, 1700)
    await cutOff(b, 3)
    const [one, , three] = batches(b).slice(-3) as [string, string, string]
    rmSync(home(b, 'items', one))
    writeFileSync(home(b, 'items', three), readFileSync(home(b, 'items', three)).subarray(0, 50))
    // 앞의 것은 번호만 비어 있어 있었는지 알 수 없다
    expect(await agree(a, b)).toMatchObject({ batches: 1, more: true })
    expect(titles(a).length).toBe(501)
    await settle(b, a)
    expect(titles(a).length).toBe(1701)
  })
  it('목록에 있는 묶음 하나가 끝내 오지 않아도, 그 뒤의 묶음까지 받아서 뺀다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    await settle(a, b)
    const { entry } = { entry: b.core.entries.create({ title: '빠질 기록' }).id }
    await b.sync()
    rmSync(home(b, 'items', batches(b).at(-1)!))
    b.core.entries.create({ title: '뒤에 쓴 기록' })
    // b는 자기 묶음이 없어진 것을 알면 다시 올린다. 그러기 전의 목록을 만든다
    const lost = b.folder.ownBatches
    b.folder.ownBatches = async () => new Set([...(await lost.call(b.folder)), 1, 2, 3])
    await b.sync()
    b.folder.ownBatches = lost
    await a.sync()
    expect(titles(a)).toEqual([])
    expect((await agree(a, b)).batches).toBe(1)
    expect(titles(a)).toEqual(['뒤에 쓴 기록'])
    await settle(b, a)
    expect(a.core.entries.get(entry)?.title).toBe('빠질 기록')
  })
  it('목록에 없는 묶음의 첨부가 이 컴퓨터의 자리에 있는 파일을 쓰면, 30일이 지나도 치우지 않고 뺄 때 넘겨받는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = a.core.entries.create({ title: '회의' }).id
    attach(a, e, '처음')
    await settle(a, b)
    // 폴더에 이미 있는 파일이라 올리지 않는다
    const last = b.core.entries.create({ title: '마지막 날' }).id
    attach(b, last, '처음', '사본.xlsx')
    await cutOff(b, 1)
    expect(inSlot(b, '처음')).toEqual([false])
    save(fileIn(a, e), '고침')
    await days(40, a)
    expect(inSlot(a, '처음', '고침')).toEqual([true, true])
    expect(await a.release(b)).toEqual({ stopped: true })
    expect(view(a, last)).toEqual(['사본.xlsx=처음'])
    expect(view(await fresh(a), last)).toEqual(['사본.xlsx=처음'])
  })
})

describe('고장 나서 돌아오지 않는 컴퓨터', () => {
  /** c가 첨부를 알린 뒤 파일이 도착하기 전에 고장 났다 */
  async function dead(): Promise<{ a: Pc; b: Pc; c: Pc; entry: string }> {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const entry = c.core.entries.create({ title: 'c의 기록' }).id
    await settle(a, b, c)
    attach(c, entry, '큰 파일')
    c.core.entries.update(entry, { content: '함께 쓴 글' })
    await c.sync()
    rmSync(slot(c, '큰 파일'))
    await settle(a, b)
    expect([waiting(a), waiting(b)]).toEqual([1, 1])
    return { a, b, c, entry }
  }
  it('멀쩡한 컴퓨터를 빼는 데는 걸리지 않고, 고장 난 컴퓨터는 버릴 것을 확인하고 뺀다', async () => {
    const { a, b, c, entry } = await dead()
    expect(await a.release(b)).toBeNull()
    expect(await agree(a, c)).toMatchObject({ files: ['표.xlsx (c의 기록)'], batches: 0 })
    expect((await a.sync()).waiting).toBe(false)
    expect([waiting(a), a.core.entries.get(entry)?.content, view(a, entry)]).toEqual([0, '함께 쓴 글', []])
    const d = await fresh(a)
    expect([waiting(d), d.core.entries.get(entry)?.content]).toEqual([0, '함께 쓴 글'])
    // 고쳐서 돌아왔다
    await settle(c, a, d)
    for (const p of [a, c, d]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=큰 파일'], 0])
  })
  it('확인한 뒤에 버릴 것이 늘었으면 다시 묻는다', async () => {
    const { a, c, entry } = await dead()
    const { loss } = (await a.release(c)) as Loss
    attach(c, entry, '또 큰 파일', '둘째.xlsx')
    await c.sync()
    rmSync(slot(c, '또 큰 파일'))
    rmSync(slot(c, '큰 파일'), { force: true })
    expect(((await a.release(c, loss.keys)) as Loss).loss.files).toEqual(['둘째.xlsx (c의 기록)', '표.xlsx (c의 기록)'])
    expect(devices(a)).toContain(c.folder.device)
  })
  it('폴더를 손으로 지우면 기다리던 첨부를 정리하고, 돌아오면 다시 받는다', async () => {
    const { a, b, c, entry } = await dead()
    rmSync(home(c), { recursive: true })
    await settle(a, b)
    expect([waiting(a), waiting(b), (await a.sync()).waiting]).toEqual([0, 0, false])
    await settle(c, a, b)
    for (const p of [a, b, c]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=큰 파일'], 0])
  })
  it('기다리던 첨부를 다른 컴퓨터도 알리고 있으면 버리지 않고 그 컴퓨터의 것을 기다린다', async () => {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const entry = c.core.entries.create({ title: 'c의 기록' }).id
    await settle(a, b, c)
    attach(c, entry, '큰 파일')
    await c.sync()
    await b.sync()
    // a에는 파일이 아직 오지 않았다. 그사이 b가 c를 뺐고, b의 묶음만 먼저 왔다
    renameSync(slot(c, '큰 파일'), `${slot(c, '큰 파일')}.away`)
    await a.sync()
    renameSync(`${slot(c, '큰 파일')}.away`, slot(c, '큰 파일'))
    const kept = `${tempDir()}/c`
    cpSync(home(c), kept, { recursive: true })
    expect(await b.release(c)).toBeNull()
    renameSync(slot(b, '큰 파일'), `${slot(b, '큰 파일')}.away`)
    cpSync(kept, home(c), { recursive: true })
    rmSync(slot(c, '큰 파일'))
    await a.sync()
    // 이제 c의 자리가 없어진 것도 왔다
    rmSync(home(c), { recursive: true })
    await a.sync()
    expect(waiting(a)).toBe(1)
    renameSync(`${slot(b, '큰 파일')}.away`, slot(b, '큰 파일'))
    await a.sync()
    expect([view(a, entry), waiting(a)]).toEqual([['표.xlsx=큰 파일'], 0])
  })
  it('고친 첨부의 파일이 오지 않으면 그것만 버리고 예전 첨부를 남긴다', async () => {
    const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as { pcs: [Pc, Pc]; entry: string }
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    rmSync(slot(b, 'b가 고침'))
    expect(await agree(a, b)).toMatchObject({ files: ['표.xlsx (회의)'], batches: 0 })
    expect([view(a, entry), waiting(a)]).toEqual([['표.xlsx=고침'], 0])
    expect(view(await fresh(a), entry)).toEqual(['표.xlsx=고침'])
    await settle(b, a)
    expect(view(a, entry).map((x) => x.split('=')[1])).toContain('b가 고침')
    expect(waiting(a)).toBe(0)
  })
  it('셋째 컴퓨터의 묶음이 깨져 있어도 빼고, 그 컴퓨터가 쓸지 모르는 파일은 남긴다', async () => {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const e = b.core.entries.create({ title: 'b의 기록' }).id
    const id = attach(b, e, 'b의 파일')
    await settle(b, a, c)
    // c는 b의 자리에 있는 파일을 믿고 올리지 않았다. b와 a에서는 그 첨부를 지웠다
    const other = c.core.entries.create({ title: 'c의 기록' }).id
    attach(c, other, 'b의 파일')
    await c.sync()
    const last = home(c, 'items', batches(c).at(-1)!)
    const whole = readFileSync(last)
    writeFileSync(last, whole.subarray(0, 10))
    b.core.attachments.remove(id)
    await settle(b, a)
    expect(await a.release(b)).toBeNull()
    expect(inSlot(a, 'b의 파일')).toEqual([true])
    writeFileSync(last, whole)
    const d = await fresh(a)
    expect([view(d, other), waiting(d)]).toEqual([['표.xlsx=b의 파일'], 0])
  })
  it('적힌 자리가 올바르지 않아 받을 수 없는 첨부도 이름을 알리고 뺄 수 있다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const entry = b.core.entries.create({ title: '예전 기록' }).id
    const id = attach(b, entry, '예전 파일')
    const to = join(b.core.paths.attachments, '표.xlsx')
    renameSync(fileIn(b, entry), to)
    b.core.db.run('UPDATE attachments SET file_path = ? WHERE id = ?', [to, id])
    await settle(b, a)
    expect(await agree(a, b)).toMatchObject({ files: [], stuck: ['표.xlsx (예전 기록)'], batches: 0 })
  })
})

describe('파일이 이 컴퓨터에만 없는 첨부', () => {
  it('받은 자리를 그대로 알려, 새로 잇는 컴퓨터가 파일까지 받는다', async () => {
    for (const leave of [false, true]) {
      const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
      const e = b.core.entries.create({ title: 'b의 기록' }).id
      attach(b, e, 'b의 파일')
      await settle(b, a)
      rmSync(fileIn(a, e))
      await days(1, a, b)
      if (leave) expect(await a.release(b)).toBeNull()
      later(1)
      await a.sync()
      const d = await fresh(a)
      expect([view(d, e), waiting(d)]).toEqual([['표.xlsx=b의 파일'], 0])
    }
  })
  it('자리 이름의 차례와 상관없이 파일까지 받는다', async () => {
    for (const [ia, ic] of [['000000000001', 'fffffffffff1'], ['fffffffffff1', '000000000001']] as const) {
      const shared = join(tempDir(), 'shared')
      const a = await link('a', await openCore(), shared, ia)
      const b = await link('b', await openCore(), shared, '888888888888')
      const c = await link('c', await openCore(), shared, ic)
      const e = b.core.entries.create({ title: 'b의 기록' }).id
      attach(b, e, 'b의 파일')
      await settle(b, a, c)
      rmSync(fileIn(a, e))
      later(1)
      expect(await a.release(b)).toBeNull()
      await settle(c, a)
      expect([view(await fresh(a, c), e), view(c, e)]).toEqual([['표.xlsx=b의 파일'], ['표.xlsx=b의 파일']])
    }
  })
  it('방금 받은 첨부의 파일이 저장하느라 잠깐 없을 때 빼도 목록에 실린다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = b.core.entries.create({ title: 'b의 기록' }).id
    await settle(b, a)
    attach(b, e, 'b의 파일')
    await b.sync()
    await a.sync()
    renameSync(fileIn(a, e), `${fileIn(a, e)}.away`)
    expect(await a.release(b)).toBeNull()
    const d = await link('d', await openCore(), a.folder.root)
    await d.sync()
    expect([view(d, e), waiting(d)]).toEqual([['표.xlsx=b의 파일'], 0])
  })
  it('폴더에도 없으면 확인을 받고 파일이 없다고 알리며, 파일을 가진 컴퓨터가 있으면 그 컴퓨터가 다시 올린다', async () => {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const e = b.core.entries.create({ title: 'b의 기록' }).id
    attach(b, e, 'b의 파일')
    await settle(b, a, c)
    const dir = dirname(fileIn(a, e))
    rmSync(fileIn(a, e))
    rmSync(slot(b, 'b의 파일'))
    // 방금 없어진 것이면 저장하는 도중으로 본다
    utimesSync(dir, new Date(0), new Date(0))
    later(1)
    expect(await agree(a, b)).toMatchObject({ files: ['표.xlsx (b의 기록)'] })
    const d = await fresh(a)
    expect([view(d, e), waiting(d)]).toEqual([['표.xlsx=null'], 0])
    await settle(c, a, d)
    for (const p of [a, c, d]) expect([view(p, e), waiting(p)]).toEqual([['표.xlsx=b의 파일'], 0])
  })
})

describe('빼지 못한 까닭', () => {
  it('이 컴퓨터에서 열어 둔 첨부면 닫으라고 알리고, 닫으면 뺀다', async () => {
    const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as { pcs: [Pc, Pc]; entry: string }
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    const lock = join(dirname(fileIn(a, entry)), '~$표.xlsx')
    writeFileSync(lock, '')
    expect(await a.release(b)).toMatch(/^첨부 ‘표.xlsx \(회의\)’를 아직 이 컴퓨터에 받지 못해 빼지 않았습니다. ‘표.xlsx’ 파일이 다른 프로그램에서 열려 있습니다/)
    rmSync(lock)
    expect(await a.release(b)).toBeNull()
    expect(view(a, entry)).toEqual(['표.xlsx=b가 고침'])
  })
  it('충돌 사본이 많아 미룬 것이면 그렇게 알린다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const entry = a.core.entries.create({ title: '회의' }).id
    for (let i = 0; i < 12; i++) attach(a, entry, `처음 ${i}`, `표${i}.xlsx`)
    await settle(a, b)
    for (const p of [a, b]) for (let i = 0; i < 12; i++) save(fileIn(p, entry, `표${i}.xlsx`), `${p.name} ${i}`)
    await b.sync()
    expect(await a.release(b)).toContain('충돌 사본이 10개')
  })
  it('자리를 다 지우지 못하면 알리고, 남은 자리가 고친 첨부를 막는 동안 빼라고 안내한다', async () => {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const entry = a.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
    attach(a, entry, '처음')
    b.core.entries.create({ title: 'b의 기록' })
    await settle(a, b, c)
    chmodSync(home(b, 'items'), 0o500)
    expect(await a.release(b)).toContain('자리를 다 지우지 못했습니다')
    save(fileIn(a, entry), '고침')
    expect((await a.sync()).held).toContain('맞추기를 끝내면 보냅니다. 쓰지 않는 컴퓨터면 목록에서 빼세요.')
    chmodSync(home(b, 'items'), 0o700)
    expect(await a.release(b)).toBeNull()
    await settle(a, c)
    expect(view(c, entry)).toEqual(['표.xlsx=고침'])
  })
})
