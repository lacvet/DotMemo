/** 고친 그림을 기록에 넣기: 본문은 그 그림의 주소만 바뀐다 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { MAX_ATTACHMENT_BYTES } from '../../../../src/main/repos/attachments'
import { readImage, replaceImage } from '../../../../src/main/services/image-edit'
import type { Pictures } from '../../../../src/main/tools/common/host'
import { editedName, homeOf, kindOf, put, swapPicture } from '../../../../src/main/tools/paint/put'
import { MAX_PICTURE } from '../../../../src/shared/tools/paint'
import { openCore, PNG } from '../../services/helpers'

const isIt = (x: string): boolean => /a\.png/.test(x)
const png = (n = 0): Uint8Array<ArrayBuffer> => Uint8Array.from([...PNG, n])
const pictures = (c: Core): Pictures => ({
  read: (r, e) => readImage(c, r, e), replace: (r, e, b, s, l) => replaceImage(c, r, e, b, s, l),
  leftovers: async () => ({ backup: false, sync: { status: 'off', resume: null } })
})

describe('본문의 그림 바꾸기', () => {
  it.each([
    ['앞\r\n![가](x/a.png)  \r\n뒤', 0, '앞\r\n![가](x/b.png)  \r\n뒤'],
    ['![가](<x/a.png>)![나](x/a.png)', 1, '![가](<x/a.png>)![나](x/b.png)'],
    ['![가](<x/a.png>)', 0, '![가](<x/b.png>)'],
    ['![가](x/a.png#snotion-width=300 "제목")', 0, '![가](x/b.png#snotion-width=300 "제목")'],
    ['![가](<x/a.png#snotion-width=300>)', 0, '![가](<x/b.png#snotion-width=300>)'],
    ['![가|300](x/a.png =300x200)', 0, '![가|300](x/b.png =300x200)'],
    // 그사이 앞의 것이 지워졌으면 남은 것 가운데 마지막 것
    ['![가](x/a.png)', 3, '![가](x/b.png)'],
    ['```\n![가](x/a.png)\n```\n`![나](x/a.png)` ![다](x/a.png)', 0, '```\n![가](x/a.png)\n```\n`![나](x/a.png)` ![다](x/b.png)'],
    // 설명에 든 묶음
    ['![표 [1]](x/a.png) ![나 \\] 다](x/a.png)', 0, '![표 [1]](x/b.png) ![나 \\] 다](x/a.png)'],
    ['![표 [1]](x/a.png) ![나 \\] 다](x/a.png)', 1, '![표 [1]](x/a.png) ![나 \\] 다](x/b.png)'],
    ['[가](x/a.png) ![나](x/c.png) ![다](x/a.png)', 0, '[가](x/a.png) ![나](x/c.png) ![다](x/b.png)']
  ])('%j', (text, nth, want) => expect(swapPicture(text, isIt, nth, 'x/b.png')).toBe(want))
  it('본문에 없으면 바꾸지 않고, 빈칸이 든 이름은 꺾쇠로 감싼다', () => {
    expect(swapPicture('`![가](x/a.png)`', isIt, 0, 'x/b.png')).toBeNull()
    expect(swapPicture('![가](x/a.png)', isIt, 0, 'x/b (1).png')).toBe('![가](<x/b (1).png>)')
  })
  it('거듭 고쳐도 이름에 한 번만 붙는다', () => {
    expect(editedName('화면.png', 'image/png')).toBe('화면_편집.png')
    expect(editedName('화면_편집_2.png', 'image/png')).toBe('화면_편집.png')
    expect(editedName('화면_주석.jpeg', 'image/jpeg')).toBe('화면_편집.jpg')
    expect(editedName('사진.v2.jpg', 'image/png')).toBe('사진.v2_편집.png')
    expect(kindOf(png())).toBe('image/png')
    expect(kindOf(new Uint8Array(3))).toBeNull()
  })
  it('화면과 주 프로세스가 같은 한도를 쓴다', () => expect(MAX_PICTURE).toBe(MAX_ATTACHMENT_BYTES))
})
describe('기록에 저장하기', () => {
  const made = async (): Promise<{ c: Core; id: string; ref: string }> => {
    const c = await openCore()
    const e = c.entries.create({ title: '보고', content: '' })
    const { ref } = c.attachments.addBytes(e.id, png(), '화면.png', 'image/png')
    c.entries.update(e.id, { content: `앞\n![화면](${ref})\n뒤` })
    return { c, id: e.id, ref }
  }
  it('원래 그림을 두고 새 첨부를 넣는다. 본문에 없으면 첨부에만 넣고 알린다', async () => {
    const { c, id, ref } = await made()
    const p = pictures(c)
    const { home } = await homeOf(p, ref, id, c, 0, false)
    expect(home).toMatchObject({ title: '보고', fileName: '화면.png', own: false })
    const done = await put(c, p, { picture: png(1), layers: null, home, replace: false })
    expect(done.notes).toEqual([])
    expect(done.home).toMatchObject({ ref: `${id}/화면_편집.png`, own: true })
    expect(c.entries.require(id).content).toBe(`앞\n![화면](${id}/화면_편집.png)\n뒤`)
    expect(new Uint8Array(readFileSync(join(c.paths.attachments, ref)))).toEqual(png())
    c.entries.update(id, { content: '그림을 지웠다' })
    const more = await put(c, p, { picture: png(2), layers: null, home, replace: false })
    expect(more.notes).toEqual(['본문에 그 그림이 없어 첨부에만 넣었습니다.'])
    expect(c.entries.require(id).content).toBe('그림을 지웠다')
  })
  it('연 뒤에 파일이 바뀌었거나, 막아 두었거나, 휴지통에 있으면 저장하지 않는다', async () => {
    const { c, id, ref } = await made()
    const p = pictures(c)
    const { home } = await homeOf(p, ref, id, c, 0, false)
    const save = (o: Partial<Parameters<typeof put>[2]> = {}): Promise<unknown> => put(c, p, { picture: png(1), layers: null, home, replace: true, ...o })
    await expect(save({ home: { ...home, stamp: '1:1' } })).rejects.toThrow('그림이 바뀌어 덮어쓰지 않았습니다')
    await expect(save({ picture: new Uint8Array(9) })).rejects.toThrow('받지 못했습니다')
    c.entries.update(id, { isLocked: true })
    await expect(save()).rejects.toThrow('막아 둔')
    await expect(save({ replace: false })).rejects.toThrow('막아 둔')
    c.entries.update(id, { isLocked: false })
    c.entries.remove([id])
    await expect(save({ replace: false })).rejects.toThrow('휴지통')
    expect(c.attachments.list(id)).toHaveLength(1)
    expect(new Uint8Array(readFileSync(join(c.paths.attachments, ref)))).toEqual(png())
  })
  it('그림을 바꾼 뒤의 뒷정리만 못 했으면 저장한 것으로 보고 알린다', async () => {
    const { c, id, ref } = await made()
    const p = pictures(c)
    const { home } = await homeOf(p, ref, id, c, 0, false)
    const late: Pictures = { ...p, replace: async (...a) => {
      await p.replace(...a)
      throw new Error('예전 레이어 자료를 지우지 못했습니다.')
    } }
    const done = await put(c, late, { picture: png(1), layers: null, home, replace: true })
    expect(done.notes).toEqual(['예전 레이어 자료를 지우지 못했습니다.'])
    // 새 자리로 이어서 저장할 수 있다
    expect(done.home.stamp).not.toBe(home.stamp)
    await put(c, p, { picture: png(2), layers: null, home: done.home, replace: true })
    expect(new Uint8Array(readFileSync(join(c.paths.attachments, ref)))).toEqual(png(2))
    // 바꾸기 전에 멈췄으면 저장하지 못한 것이다
    const never: Pictures = { ...p, replace: async () => { throw new Error('쓸 수 없습니다.') } }
    const now = await homeOf(p, ref, id, c, 0, false)
    await expect(put(c, never, { picture: png(3), layers: null, home: now.home, replace: true })).rejects.toThrow('쓸 수 없습니다.')
  })
})
