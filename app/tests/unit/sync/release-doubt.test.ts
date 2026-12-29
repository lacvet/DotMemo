/** 모두 읽지 못한 자리에서 온 '지워라'를 믿지 않는지, 묻기 전에는 아무것도 바꾸지 않는지 */
import { chmodSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { describe, expect, it } from 'vitest'
import { attach, batches, cutOff, devices, edited, fileIn, fresh, home, inSlot, later, type Loss, type Pc, save, settle, shaOf, slot, snapshot, team, view, waiting } from './team'

type Two = { pcs: [Pc, Pc]; entry: string }
type Three = { pcs: [Pc, Pc, Pc]; entry: string }
const lossOf = async (a: Pc, b: Pc): Promise<Loss['loss']> => ((await a.release(b)) as Loss).loss
/** 묶음에 고친 첨부의 '예전 것을 지워라'만 남긴다. 고친 것이 많으면 새 첨부는 뒤의 묶음에 실린다. 그 묶음의 번호를 돌려준다 */
async function half(b: Pc): Promise<number> {
  const seq = Number(batches(b).at(-1)!.slice(0, 8))
  await b.folder.writeBatch(seq, (await b.folder.readBatch(b.folder.device, seq))!.filter((w) => w.kind !== 'attachment' || !w.fields))
  return seq
}
/** 그 뒤의 묶음이 목록에는 있는데 오지 않았다 */
function announceNext(b: Pc, seq: number): void {
  const head = JSON.parse(readFileSync(home(b, 'head.json'), 'utf8')) as { live: number[] }
  writeFileSync(home(b, 'head.json'), JSON.stringify({ ...head, live: [...head.live, seq + 1] }))
}

describe('묻기만 할 때', () => {
  it('확인 창이 떠도, 취소해도 이 컴퓨터의 자료와 폴더는 그대로다', async () => {
    const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as Two
    save(fileIn(b, entry), 'b가 고침')
    const last = b.core.entries.create({ title: '마지막 날' }).id
    attach(b, last, '오지 않은 파일', '계약서.xlsx')
    await cutOff(b, 1)
    await b.folder.writeBatch((await half(b)) + 2, [])
    rmSync(slot(b, '오지 않은 파일'))
    await a.sync()
    const before = snapshot(a)
    const loss = await lossOf(a, b)
    expect(loss.more).toBe(true)
    expect(snapshot(a)).toEqual(before)
    await a.sync()
    expect(snapshot(a)).toEqual(before)
    expect(await a.release(b, loss.keys)).toEqual({ stopped: true })
    for (const p of [a, await fresh(a)]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=고침'], 0])
    await settle(b, a)
    expect([view(a, entry), view(a, last), waiting(a)]).toEqual([['표.xlsx=b가 고침'], ['계약서.xlsx=오지 않은 파일'], 0])
  })
  it('올 수 있는 것과 오지 않는 것이 섞여 있어도 묻기 전에 먼저 받지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    await settle(a, b)
    const e = b.core.entries.create({ title: '회의', content: '마지막 날' }).id
    attach(b, e, '온 파일', '온.xlsx')
    attach(b, e, '오지 않은 파일', '안 온.xlsx')
    await cutOff(b, 1)
    rmSync(slot(b, '오지 않은 파일'))
    await a.sync()
    const before = snapshot(a)
    const loss = await lossOf(a, b)
    // 받기 전이어도 그 묶음에 든 기록의 제목을 쓴다
    expect(loss).toMatchObject({ files: ['안 온.xlsx (회의)'], stuck: [], batches: 0, more: false })
    expect(snapshot(a)).toEqual(before)
    expect(await a.release(b, loss.keys)).toEqual({ stopped: true })
    expect([a.core.entries.get(e)?.content, view(a, e)]).toEqual(['마지막 날', ['온.xlsx=온 파일']])
  })
})

describe('모두 읽지 못한 자리의 지워라', () => {
  it('묻지 않아도 되는 빼기를 하다가 어디서 꺼져도 첨부를 지우지 않는다', { timeout: 60_000 }, async () => {
    for (let k = 1, done = false; !done; k++) {
      const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as Two
      save(fileIn(b, entry), 'b가 고침')
      b.core.entries.create({ title: '마지막 날' })
      await cutOff(b, 1)
      await half(b)
      await a.sync()
      let n = 0
      a.stop = () => ++n >= k
      done = await a.release(b).then(() => true, () => false)
      a.stop = () => false
      await a.sync()
      expect(view(a, entry), `${k}`).toEqual(['표.xlsx=고침'])
      if (devices(a).includes(b.folder.device)) expect(await a.release(b)).toEqual({ stopped: true })
      expect([view(a, entry), waiting(a), a.core.entries.list({}).length], `${k}`).toEqual([['표.xlsx=고침'], 0, 2])
    }
  })
  it('셋째 컴퓨터가 미뤄 둔 것도 그 자리가 빠질 때 실행하지 않는다', async () => {
    const { pcs: [a, b, c], entry } = (await edited(['a', 'b', 'c'])) as Three
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    announceNext(b, await half(b))
    await settle(a, c)
    expect([waiting(a), waiting(c)]).toEqual([1, 1])
    const loss = await lossOf(a, b)
    expect(loss).toMatchObject({ files: [], batches: 1, more: false })
    expect(await a.release(b, loss.keys)).toEqual({ stopped: true })
    await settle(c, a)
    for (const p of [a, c, await fresh(a, c)]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=고침'], 0])
    await settle(b, a, c)
    for (const p of [a, b, c]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=b가 고침'], 0])
  })
  it('폴더를 손으로 지우거나, 목록부터 없어지거나, 빈 폴더만 남아도 실행하지 않는다', async () => {
    for (const how of ['', 'head.json', 'items']) {
      const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as Two
      save(fileIn(b, entry), 'b가 고침')
      await b.sync()
      announceNext(b, await half(b))
      await a.sync()
      expect(waiting(a)).toBe(1)
      rmSync(home(b, how), { recursive: true })
      await settle(a)
      expect(view(a, entry), how).toEqual(['표.xlsx=고침'])
      rmSync(home(b), { recursive: true, force: true })
      await settle(a)
      expect([view(a, entry), waiting(a)], how).toEqual([['표.xlsx=고침'], 0])
    }
  })
  it('받은 적 없는 첨부의 지워라를 넘겨받아 셋째 컴퓨터의 첨부를 지우지 않는다', async () => {
    for (const online of [false, true]) {
      const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
      const entry = b.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
      await settle(a, b, c)
      // a가 꺼져 있는 동안 b가 붙이고 c가 받았다. 그 뒤 b가 고쳤는데 고친 파일은 폴더에 오지 않았다
      attach(b, entry, '처음')
      await settle(b, c)
      save(fileIn(b, entry), 'b가 고침')
      await b.sync()
      rmSync(slot(b, 'b가 고침'))
      if (online) await c.sync()
      await a.sync()
      const loss = await lossOf(a, b)
      expect(loss.files).toEqual(['표.xlsx (회의)'])
      expect(await a.release(b, loss.keys)).toBeNull()
      // 고치기 전의 파일은 폴더에 있다
      expect(view(a, entry)).toEqual(['표.xlsx=처음'])
      await settle(c, a)
      for (const p of [a, c, await fresh(a, c)]) expect([view(p, entry), waiting(p)], `${online}`).toEqual([['표.xlsx=처음'], 0])
      await settle(b, a, c)
      for (const p of [a, b, c]) expect([view(p, entry), waiting(p)], `${online}`).toEqual([['표.xlsx=b가 고침'], 0])
    }
  })
  /** b와 c가 같은 첨부를 따로 고쳤다. b가 c의 것을 충돌 사본으로 옮기고, a는 c의 것만 받았다 */
  async function clashed(): Promise<{ pcs: [Pc, Pc, Pc]; entry: string; big: string; small: string }> {
    const { pcs: [a, b, c], entry } = (await edited(['a', 'b', 'c'])) as Three
    const [small, big] = ['가', '나'].sort((x, y) => (shaOf(x) < shaOf(y) ? -1 : 1)) as [string, string]
    save(fileIn(c, entry), small)
    await settle(c, a)
    save(fileIn(b, entry), big)
    await b.sync()
    expect(view(b, entry)).toEqual([`표 (충돌 사본).xlsx=${small}`, `표.xlsx=${big}`])
    expect(view(a, entry)).toEqual([`표.xlsx=${small}`])
    return { pcs: [a, b, c], entry, big, small }
  }
  it('밀려난 첨부를 옮긴 충돌 사본이 오지 않았으면, 다른 첨부로 바꾸면서 지우지 않는다', async () => {
    const { pcs: [a, b, c], entry, big, small } = await clashed()
    // 사본은 오지 않은 뒤의 묶음에 있다
    const last = batches(b).at(-1)!
    const seq = Number(last.slice(0, 8))
    const wires = (await b.folder.readBatch(b.folder.device, seq))!
    await b.folder.writeBatch(seq, wires.filter((w) => !String(w.fields?.['name']).includes('충돌 사본')))
    announceNext(b, seq + 1)
    await settle(a, c)
    for (const p of [a, c]) expect(view(p, entry)).toEqual([`표.xlsx=${small}`])
    const loss = await lossOf(a, b)
    expect(loss).toMatchObject({ files: [], batches: 1 })
    expect(await a.release(b, loss.keys)).toEqual({ stopped: true })
    await settle(c, a)
    for (const p of [a, c, await fresh(a, c)]) expect([view(p, entry), waiting(p)]).toEqual([[`표 (충돌 사본).xlsx=${small}`, `표.xlsx=${big}`], 0])
  })
  it('충돌 사본을 또 고친 파일이 오지 않은 채 자리가 없어지면, 고치기 전의 사본을 받는다', async () => {
    const { pcs: [a, b, c], entry, big, small } = await clashed()
    save(fileIn(b, entry, '표 (충돌 사본).xlsx'), `${small}+b`)
    await b.sync()
    rmSync(slot(b, `${small}+b`))
    await settle(a, c)
    rmSync(home(b), { recursive: true })
    await settle(a, c)
    for (const p of [a, c, await fresh(a, c)]) expect([view(p, entry), waiting(p)]).toEqual([[`표 (충돌 사본).xlsx=${small}`, `표.xlsx=${big}`], 0])
    await settle(b, a, c)
    for (const p of [a, b, c]) expect([view(p, entry), waiting(p)]).toEqual([[`표 (충돌 사본).xlsx=${small}+b`, `표.xlsx=${big}`], 0])
  })
  it('받은 적 없는 첨부의 지워라는 고친 것과 함께 받고, 자리가 없어져도 되살리거나 끝없이 기다리지 않는다', async () => {
    for (const locked of [false, true]) {
      const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
      const entry = b.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
      await settle(a, b, c)
      attach(b, entry, '처음')
      await settle(b, c)
      save(fileIn(b, entry), 'b가 고침')
      await b.sync()
      announceNext(b, Number(batches(b).at(-1)!.slice(0, 8)))
      // 고친 파일이 늦게 온다
      const file = slot(b, 'b가 고침')
      if (locked) renameSync(file, `${file}.away`)
      await a.sync()
      if (locked) await c.folder.putFile(shaOf('b가 고침'), `${file}.away`)
      rmSync(home(b), { recursive: true })
      await settle(a, c)
      for (const p of [a, c, await fresh(a, c)]) expect([view(p, entry), waiting(p)], `${locked}`).toEqual([['표.xlsx=b가 고침'], 0])
    }
  })
  it('여러 번 고친 첨부의 마지막 파일만 오지 않았으면, 폴더에 있는 것 가운데 가장 나중에 고친 것을 남긴다', async () => {
    const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as Two
    for (const text of ['두 번째', '세 번째', '네 번째']) {
      save(fileIn(b, entry), text)
      await b.sync()
    }
    rmSync(slot(b, '네 번째'))
    const loss = await lossOf(a, b)
    expect(await a.release(b, loss.keys)).toBeNull()
    for (const p of [a, await fresh(a)]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=세 번째'], 0])
    await settle(b, a)
    for (const p of [a, b]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=네 번째'], 0])
  })
  it('되살릴 첨부의 기록이 지워졌으면 되살리지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    await settle(a, b)
    const e = b.core.entries.create({ title: '지울 기록' }).id
    attach(b, e, '처음')
    await b.sync()
    b.core.entries.remove([e])
    b.core.entries.purge([e])
    b.core.entries.create({ title: '마지막 날' })
    await cutOff(b, 1)
    expect(await a.release(b)).toEqual({ stopped: true })
    expect(a.core.db.all('SELECT id FROM attachments')).toEqual([])
  })
  it('모두 읽은 자리에서 정말로 지운 첨부는 예전처럼 지우고, 셋째 컴퓨터도 지운다', async () => {
    const { pcs: [a, b, c], entry } = (await edited(['a', 'b', 'c'])) as Three
    b.core.attachments.remove(b.core.attachments.list(entry)[0]!.id)
    await b.sync()
    expect(await a.release(b)).toBeNull()
    await settle(a, c)
    for (const p of [a, c, await fresh(a, c)]) expect([view(p, entry), waiting(p)]).toEqual([[], 0])
  })
})

describe('덜 온 자리에서 살리는 것', () => {
  it('마지막 묶음만 오지 않았으면, 폴더에 남은 앞 묶음의 글을 받는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = b.core.entries.create({ title: '회의록', content: '어제까지' }).id
    await settle(b, a)
    b.core.entries.update(e, { content: '어제까지\n오전' })
    await b.sync()
    const morning = home(b, 'items', batches(b).at(-1)!)
    const keep = readFileSync(morning)
    b.core.entries.update(e, { content: '어제까지\n오전\n퇴근 직전' })
    await b.sync()
    // 목록은 왔고 마지막 묶음과, 앞 묶음을 지운 것은 오지 않았다
    rmSync(home(b, 'items', batches(b).at(-1)!))
    writeFileSync(morning, keep)
    const loss = await lossOf(a, b)
    expect(loss).toMatchObject({ files: [], batches: 1, more: false })
    expect(await a.release(b, loss.keys)).toEqual({ stopped: true })
    expect(a.core.entries.get(e)?.content).toBe('어제까지\n오전')
    await settle(b, a)
    expect(a.core.entries.get(e)?.content).toBe('어제까지\n오전\n퇴근 직전')
  })
  it('고친 파일이 오지 않았어도 고치기 전 파일이 폴더에 있으면 받는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const entry = b.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
    await settle(a, b)
    attach(b, entry, '처음')
    await b.sync()
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    rmSync(slot(b, 'b가 고침'))
    const loss = await lossOf(a, b)
    expect(await a.release(b, loss.keys)).toBeNull()
    expect([view(a, entry), inSlot(a, '처음'), waiting(a)]).toEqual([['표.xlsx=처음'], [true], 0])
  })
  it('목록이 깨진 컴퓨터와 같은 첨부를 고쳤어도 둘 다 남기고 뺀다', async () => {
    const { pcs: [a, b], entry } = (await edited(['a', 'b'])) as Two
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    truncateSync(home(b, 'head.json'), 0)
    save(fileIn(a, entry), 'a가 고침')
    await a.sync()
    expect(await a.release(b)).toEqual({ stopped: true })
    expect(view(a, entry).map((x) => x.split('=')[1]).sort()).toEqual(['a가 고침', 'b가 고침'])
    expect(waiting(a)).toBe(0)
  })
  it('다른 컴퓨터의 목록이 깨져 뺄 수 없으면 그렇게 말한다', async () => {
    const { pcs: [a, b, z], entry } = (await edited(['a', 'b', 'z'])) as Three
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    truncateSync(home(z, 'head.json'), 0)
    save(fileIn(a, entry), 'a가 고침')
    expect(await a.release(b)).toContain('아직 맞추기를 끝내지 않은 다른 컴퓨터가 있습니다. 그 컴퓨터를 먼저 빼거나')
    expect(await a.release(z)).toBeNull()
    expect(await a.release(b)).toBeNull()
    expect(view(a, entry).map((x) => x.split('=')[1]).sort()).toEqual(['a가 고침', 'b가 고침'])
  })
  it('셋째 컴퓨터가 고친 파일을 기다리는 동안 자리가 먼저 없어져도 충돌 사본을 만들지 않는다', async () => {
    const { pcs: [a, b, c], entry } = (await edited(['a', 'b', 'c'])) as Three
    save(fileIn(b, entry), 'b가 고침')
    await b.sync()
    const far = `${slot(b, 'b가 고침')}.away`
    renameSync(slot(b, 'b가 고침'), far)
    await c.sync()
    renameSync(far, slot(b, 'b가 고침'))
    expect(await a.release(b)).toBeNull()
    // c에는 b의 자리가 없어진 것만 왔다
    renameSync(home(a), `${home(a)}-away`)
    await c.sync()
    renameSync(`${home(a)}-away`, home(a))
    await settle(c, a)
    for (const p of [a, c]) expect([view(p, entry), waiting(p)]).toEqual([['표.xlsx=b가 고침'], 0])
  })
})

describe('무엇이 오지 않았는지', () => {
  it('뺀 컴퓨터가 다시 올리다 멈춘 것을 또 빼면, 이미 받은 묶음을 없어졌다고 하지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    for (let i = 0; i < 6; i++) {
      b.core.entries.create({ title: `기록 ${i}` })
      await b.sync()
    }
    b.core.db.tx(() => { for (let i = 0; i < 600; i++) b.core.entries.create({ title: `가져온 ${i}` }) })
    await settle(b, a)
    expect(await a.release(b)).toBeNull()
    await cutOff(b, 1)
    expect(await a.release(b)).toEqual({ stopped: true })
  })
  it('자리를 다 지우지 못한 뒤 다시 빼면, 받은 묶음을 없어졌다고 하지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    for (let i = 0; i < 5; i++) {
      b.core.entries.create({ title: `기록 ${i}` })
      await b.sync()
    }
    const e = b.core.entries.create({ title: '회의' }).id
    await settle(b, a)
    // 버리기로 한 것이 있으면 모든 목록을 처음부터 다시 읽는다. 그래도 어디까지 받았는지는 잊지 않는다
    attach(b, e, '큰 파일')
    await b.sync()
    rmSync(slot(b, '큰 파일'))
    const loss = await lossOf(a, b)
    expect(loss).toMatchObject({ files: ['표.xlsx (회의)'], batches: 0, more: false })
    const real = a.folder.retire.bind(a.folder)
    a.folder.retire = async () => {
      rmSync(home(b, 'head.json'))
      for (const n of batches(b).slice(0, -1)) rmSync(home(b, 'items', n))
      throw Object.assign(new Error('x'), { code: 'ENOTEMPTY' })
    }
    expect(await a.release(b, loss.keys)).toContain('자리를 다 지우지 못했습니다')
    a.folder.retire = real
    await a.sync()
    expect(batches(b)).toHaveLength(1)
    expect(await a.release(b, loss.keys)).toBeNull()
  })
  it('앞 번호의 묶음이 없을 때 몇 개인지 모르면 수를 말하지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    await a.sync()
    b.store.setMeta('seq', '40')
    b.core.entries.create({ title: '회의' })
    await cutOff(b, 1)
    const loss = await lossOf(a, b)
    expect(loss).toMatchObject({ files: [], batches: 0, more: true })
    expect(await a.release(b, loss.keys)).toEqual({ stopped: true })
  })
  it('첨부를 올리지 못하고 되풀이해도 묶음의 번호가 비지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = b.core.entries.create({ title: 'b의 기록' }).id
    await settle(b, a)
    attach(b, e, 'b의 파일')
    // 요약값을 잰 뒤에 읽지 못하게 되었다
    const real = b.folder.putFile.bind(b.folder)
    b.folder.putFile = () => Promise.reject(new Error('폴더가 끊겼다'))
    await expect(b.sync()).rejects.toThrow('폴더가 끊겼다')
    b.folder.putFile = real
    chmodSync(fileIn(b, e), 0)
    const was = Number(b.store.meta('seq'))
    // 기록의 고친 때가 바뀌어 묶음 하나는 나간다
    for (let i = 0; i < 6; i++) await b.sync()
    expect(Number(b.store.meta('seq')) - was).toBeLessThanOrEqual(1)
    chmodSync(fileIn(b, e), 0o600)
    await settle(b, a)
    expect(view(a, e)).toEqual(['표.xlsx=b의 파일'])
  })
  it('첨부 파일만 올라오고 멈췄으면 남은 것이 있을 수 있다고 알린다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = b.core.entries.create({ title: '회의' }).id
    attach(b, e, '처음', '고칠.xlsx')
    await settle(b, a)
    save(fileIn(b, e, '고칠.xlsx'), '고침')
    await settle(b, a)
    later(1)
    // 고치기 전의 파일이 폴더에 남아 있는 것은 멈춘 것이 아니다
    attach(b, e, '계약서', '계약서.xlsx')
    const kept = readdirSync(home(b, 'items'))
    b.stop = () => existsSync(slot(b, '계약서'))
    await expect(b.sync()).rejects.toThrow()
    b.stop = () => false
    expect(readdirSync(home(b, 'items'))).toEqual(kept)
    expect(await a.release(b)).toEqual({ stopped: true })
    await settle(b, a)
    expect(await a.release(b)).toBeNull()
  })
  it('지우지 못한 첨부의 이름을 말한다', async () => {
    const [a, b, c] = (await team(['a', 'b', 'c'])) as [Pc, Pc, Pc]
    const e = b.core.entries.create({ title: '회의' }).id
    const id = attach(b, e, '파일')
    await settle(b, a, c)
    b.core.attachments.remove(id)
    await b.sync()
    expect(await c.release(b)).toBeNull()
    // 다른 프로그램이 쓰고 있어 휴지통으로 옮기지 못한다
    const dir = dirname(fileIn(a, e))
    chmodSync(dir, 0o500)
    expect(await a.release(c)).toMatch(/^첨부 ‘표.xlsx \(회의\)’를 아직 이 컴퓨터에서 지우지 못해 빼지 않았습니다/)
    chmodSync(dir, 0o700)
    expect(await a.release(c)).toBeNull()
    expect(view(a, e)).toEqual([])
  })
  it('넘겨받은 첨부를 올리지 못했으면 다시 눌러도 빼지 않는다', async () => {
    const [a, b] = (await team(['a', 'b'])) as [Pc, Pc]
    const e = b.core.entries.create({ title: 'b의 기록' }).id
    attach(b, e, 'b의 파일')
    await settle(b, a)
    later(1)
    await a.sync()
    rmSync(slot(b, 'b의 파일'))
    chmodSync(fileIn(a, e), 0)
    for (let i = 0; i < 2; i++) expect(await a.release(b)).toContain('아직 올리지 못한 것이 있어 빼지 않았습니다')
    chmodSync(fileIn(a, e), 0o600)
    expect(await a.release(b)).toBeNull()
    expect(view(await fresh(a), e)).toEqual(['표.xlsx=b의 파일'])
  })
})
