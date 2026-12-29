/** 저장할 자리를 물어 파일 하나를 쓴다. 취소하면 null */
import { app, BrowserWindow, dialog, type SaveDialogOptions, type WebContents } from 'electron'
import { rename, rm, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

interface Ask {
  title: string
  name: string
  kind: string
  extension: string
  /** 처음 보일 폴더. 없으면 문서 폴더 */
  dir?: string
  /** 윈도우의 최근 항목에 이름을 남기지 않는다. 앱이 잠긴 동안에도 거기서는 보인다 */
  quiet?: boolean
}
/** write: 임시 자리에 쓴다. 다 쓴 뒤에 고른 자리로 바꾼다 */
export async function saveCopy(owner: BrowserWindow | null, o: Ask, write: (part: string) => Promise<void>): Promise<string | null> {
  const options: SaveDialogOptions = {
    title: o.title,
    defaultPath: join(o.dir ?? app.getPath('documents'), `${o.name}.${o.extension}`),
    filters: [{ name: o.kind, extensions: [o.extension] }],
    ...(o.quiet && { properties: ['dontAddToRecent'] })
  }
  const r = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
  if (r.canceled || !r.filePath) return null
  const target = extname(r.filePath).toLowerCase() === `.${o.extension}` ? r.filePath : `${r.filePath}.${o.extension}`
  const part = `${target}.part`
  try {
    await write(part)
    await rename(part, target)
  } catch (e) {
    await rm(part, { force: true })
    throw e
  }
  return target
}
const save = (owner: BrowserWindow | null, o: Ask, make: () => Promise<string> | string): Promise<string | null> =>
  saveCopy(owner, o, async (part) => writeFile(part, await make()))
export const saveTextFile = (from: WebContents, o: Ask, make: () => Promise<string> | string): Promise<string | null> =>
  save(BrowserWindow.fromWebContents(from), o, make)
