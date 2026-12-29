/** 그림 편집 시험의 도우미: 그림이 든 기록을 만들고 편집 창에서 연다 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import { dir, openEditor, page, w } from './paint-rig'

export const sha = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex')
export const filesIn = (...at: string[]): string[] => {
  const d = join(dir, ...at)
  return existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).sort() : []
}
export const nameOf = (file: string): string => file.split('/').at(-1)!.normalize('NFC')
export let entry: string
export let ref: string
/** 붉은 네모(200..299, 100..199)가 있는 600 × 400 그림이 든 기록 */
export const note = async (name = '화면.png', before = '앞\n\n'): Promise<void> => {
  ;[entry, ref] = await page.evaluate(async ([file, head]) => {
    const c = new OffscreenCanvas(600, 400)
    const g = c.getContext('2d')!
    g.fillStyle = '#f0f4f8'
    g.fillRect(0, 0, 600, 400)
    g.fillStyle = '#c00000'
    g.fillRect(200, 100, 100, 100)
    const type = file!.endsWith('.jpg') ? 'image/jpeg' : 'image/png'
    const bytes = new Uint8Array(await (await c.convertToBlob({ type, quality: 1 })).arrayBuffer())
    const e = await window.snotion.entries.create({ title: '화면 설명', content: '' })
    const a = await window.snotion.attachments.addBytes(e.id, bytes, file!, type)
    await window.snotion.entries.update(e.id, { content: `${head}![화면](<${a.ref}>)\n\n뒤  \n` })
    return [e.id, a.ref] as [string, string]
  }, [name, before])
}
export const edit = (nth = 0, at = ref): Promise<void> => page.evaluate(([r, e, n]) => window.snotion.paint.edit(r, e, n), [at, entry, nth] as const)
export const content = (): Promise<string> => page.evaluate((e) => window.snotion.entries.get(e).then((x) => x!.content), entry)
type State = ReturnType<Window['paintRig']['state']['getState']>
export const state = <R>(f: (x: State) => R): Promise<R> => w.evaluate(`(${f})(window.paintRig.state.getState())`) as Promise<R>
/** 기록의 그림을 새 창에서 열고 다 열릴 때까지 기다린다 */
export const openNote = async (nth = 0, at = ref): Promise<void> => {
  await openEditor(() => edit(nth, at))
  await expect.poll(() => state((x) => x.doc !== null)).toBe(true)
}
export const names = (): Promise<string[]> => state((x) => x.doc!.layers.map((l) => `${l.kind}:${l.name}`))
export const isSaved = async (): Promise<void> => {
  await expect.poll(() => state((x) => x.saving || x.files.some((f) => f.changed))).toBe(false)
}
/** 가리기나 화살표를 주석 레이어로 얹는다 */
export const mark = (kind: 'cover' | 'mosaic' | 'arrow', [x, y, mw, mh]: [number, number, number, number]): Promise<void> => w.evaluate(async (m) => {
  await window.paintRig.paint.notes.add({ ...m, ink: '#30a46c', size: 1, seed: 7 }, 1, '넣기', 'x')
}, { kind, x, y, w: mw, h: mh })
/** 이어 하기 파일. 옆에 첫 화면이 보일 작은 그림이 따로 있다 */
export const drafts = (): string[] => filesIn('PictureDrafts').filter((f) => f.endsWith('.draft'))
/** 고친 것을 이어 하기 파일에 다 적을 때까지. 파일이 더 자라지 않는 것으로 안다 */
export const written = async (): Promise<void> => {
  let was = -1
  await expect.poll(() => {
    const now = drafts().reduce((n, f) => n + statSync(f).size, 0)
    const same = now > 0 && now === was
    was = now
    return same
  }, { intervals: [500], timeout: 30_000 }).toBe(true)
}
