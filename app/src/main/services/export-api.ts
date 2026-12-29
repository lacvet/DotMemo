/** 저장 위치를 묻고 내보낸 파일을 쓴다 */
import { lang, type Msg, same, tr, trLater } from '../../shared/i18n'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { app, BrowserWindow, dialog, type SaveDialogOptions, type WebContents } from 'electron'
import { OUT_APPS, type OutApp } from '../../shared/notes-out'
import type { ExportFormat, ExportRequest } from '../../shared/types'
import type { Core } from '../core'
import { safeFileName } from '../repos/attachments'
import { moveFile, type ProgressFn, stamp } from './data/files'
import { writeZip, type ZipSource } from './data/zip'
import type { Exporter } from './export/entry-files'
import type { ExportWindows } from './export/window'
import type { FillHost } from './office/form/fill'
import { maskedCore } from './privacy'
import { saveFailure } from './save-failure'

type SaveFormat = ExportFormat | 'zip' | 'enex' | 'csv' | 'xlsx'
const FILTER: Record<SaveFormat, Msg> = { enex: same('Evernote ENEX'), csv: same('CSV'), xlsx: trLater('Excel 통합 문서'), md: same('Markdown'), html: same('HTML'), pdf: same('PDF'), docx: trLater('Word 문서'), txt: trLater('텍스트'), png: trLater('PNG 이미지'), zip: trLater('ZIP 압축 파일') }

/** 실행하기 전까지 변환 라이브러리와 숨은 창을 불러오지 않아 앱 시작이 느려지지 않는다 */
export class ExportApi {
  private windows: ExportWindows | null = null
  constructor(
    private core: Core,
    private progress: ProgressFn
  ) {}

  private async exporter(core = this.core) {
    const [{ Exporter }, { ExportWindows }] = await Promise.all([import('./export/entry-files'), import('./export/window')])
    this.windows ??= new ExportWindows()
    return new Exporter(core, this.windows)
  }

  /** 회사 양식에 본문을 넣을 때 쓰는 것. 그림은 그 기록의 첨부에서 읽는다 */
  async formHost(entryId: string): Promise<FillHost> {
    const x = await this.exporter()
    return { body: (markdown) => x.body(markdown, entryId), toPng: (data, mime) => this.windows!.toPng(data, mime) }
  }

  async run(req: ExportRequest, sender: WebContents): Promise<string[] | null> {
    if (!(req.format in FILTER) || (req.app && !OUT_APPS.includes(req.app))) throw new Error(tr('지원하지 않는 형식입니다.'))
    const clean: ExportRequest = { ...req, entryIds: [...new Set(req.entryIds)] }
    const core = maskedCore(this.core, req.mask)
    const list = clean.entryIds.map((id) => core.entries.require(id))
    if (!list.length) throw new Error(tr('내보낼 기록을 고르세요.'))
    const x = await this.exporter(core)
    const { baseNameOf } = await import('./export/entry-files')
    if (clean.app) return this.toApp(clean, clean.app, x, core, sender)
    const one = list.length === 1
    if (clean.format === 'md' && clean.includeAttachments) {
      const items = x.zipItems(clean)
      if (items.some((i) => i.name.startsWith('attachments/'))) {
        const target = await this.askSave(sender, one ? baseNameOf(list[0]!) : `SNotion_Export_${stamp()}`, 'zip')
        if (!target) return null
        this.progress(10, tr('ZIP 만드는 중'))
        await this.replace(target, (tmp) => writeZip(tmp, items, null))
        this.progress(100, tr('내보내기 완료'))
        return [target]
      }
    }
    if (one || clean.merge) {
      const target = await this.askSave(sender, one ? baseNameOf(list[0]!) : tr('기록 {n}건', { n: list.length }), clean.format)
      if (!target) return null
      const out: string[] = []
      await x.run(clean, async (f) => void out.push(await this.write(out.length ? freePath(target, out.length + 1) : target, f.data)), this.progress)
      return out
    }
    const dir = await this.askFolder(sender)
    if (!dir) return null
    const root = join(dir, `SNotion_Export_${stamp()}`)
    await mkdir(root, { recursive: true })
    await x.run(clean, async (f) => {
      const file = join(root, ...f.name.split('/'))
      await mkdir(dirname(file), { recursive: true })
      await this.write(file, f.data)
    }, this.progress)
    return [root]
  }

  /** Obsidian, Logseq, Joplin은 폴더, Notion은 ZIP, Evernote는 ENEX 한 파일 */
  private async toApp(req: ExportRequest, name: OutApp, x: Exporter, core: Core, sender: WebContents): Promise<string[] | null> {
    const { appFiles, enexFile } = await import('./notes-out')
    if (name === 'evernote' || name === 'notion') {
      const target = await this.askSave(sender, `SNotion_${name}_${stamp()}`, name === 'notion' ? 'zip' : 'enex')
      if (!target) return null
      if (name === 'evernote') await this.replace(target, (tmp) => enexFile(tmp, core, x, req, this.progress))
      else {
        const items: ZipSource[] = []
        for await (const f of appFiles(core, x, req, this.progress)) items.push(f)
        await this.replace(target, (tmp) => writeZip(tmp, items, null))
      }
      this.progress(100, tr('내보내기 완료'))
      return [target]
    }
    const dir = await this.askFolder(sender)
    if (!dir) return null
    const root = join(dir, `SNotion_${name}_${stamp()}`)
    await mkdir(root, { recursive: true })
    for await (const f of appFiles(core, x, req, this.progress)) {
      const to = join(root, ...f.name.split('/'))
      await mkdir(dirname(to), { recursive: true })
      if (f.file) await this.replace(to, (tmp) => copyFile(f.file!, tmp))
      else await this.write(to, f.data!)
    }
    this.progress(100, tr('내보내기 완료'))
    return [root]
  }

  async saveMarkdownAs(markdown: string, format: ExportFormat, suggestedName: string, sender: WebContents): Promise<string | null> {
    if (!(format in FILTER)) throw new Error(tr('지원하지 않는 형식입니다.'))
    const name = suggestedName.replace(new RegExp(`\\.${format}$`, 'i'), '')
    const target = await this.askSave(sender, safeFileName(name), format)
    if (!target) return null
    const x = await this.exporter()
    const data = await x.markdown(markdown, format, name, this.core.settings.get('export_style_id', 'default'))
    for (const [i, d] of data.entries()) await this.write(i ? freePath(target, i + 1) : target, d)
    return target
  }

  async copy(markdown: string): Promise<{ html: string; text: string }> {
    return (await this.exporter()).copy(markdown)
  }

  /** 엑셀이 한글을 바로 읽도록 BOM을 붙인다 */
  async saveCsv(csv: string, suggestedName: string, sender: WebContents): Promise<string | null> {
    const target = await this.askSave(sender, safeFileName(suggestedName), 'csv')
    return target && this.write(target, `\ufeff${csv}`)
  }

  async saveXlsx(sheet: unknown, suggestedName: string, sender: WebContents): Promise<string | null> {
    const { fitsExcel, isSheet } = await import('../../shared/office/sheet')
    if (!isSheet(sheet)) throw new Error(tr('지원하지 않는 형식입니다.'))
    if (!fitsExcel(sheet)) throw new Error(tr('표가 너무 커서 저장하지 않았습니다. Excel은 1,048,576줄, 16,384열까지 담습니다.'))
    const target = await this.askSave(sender, safeFileName(suggestedName), 'xlsx')
    if (!target) return null
    const [{ writeXlsx }, { FACES }] = await Promise.all([import('./office/xlsx-write'), import('./export/faces')])
    await this.replace(target, (tmp) => writeXlsx(tmp, sheet, FACES[lang()], tr('표')))
    return target
  }

  private async askSave(sender: WebContents, name: string, format: SaveFormat): Promise<string | null> {
    const o: SaveDialogOptions = { title: tr('내보내기'), defaultPath: join(app.getPath('documents'), `${name}.${format}`), filters: [{ name: tr(FILTER[format]), extensions: [format] }] }
    const w = BrowserWindow.fromWebContents(sender)
    const r = w ? await dialog.showSaveDialog(w, o) : await dialog.showSaveDialog(o)
    if (r.canceled || !r.filePath) return null
    return extname(r.filePath).toLowerCase() === `.${format}` ? r.filePath : `${r.filePath}.${format}`
  }
  private async askFolder(sender: WebContents): Promise<string | null> {
    const o = { title: tr('내보낼 폴더 선택'), defaultPath: app.getPath('documents'), properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[] }
    const w = BrowserWindow.fromWebContents(sender)
    const r = w ? await dialog.showOpenDialog(w, o) : await dialog.showOpenDialog(o)
    return r.canceled ? null : (r.filePaths[0] ?? null)
  }
  private async write(target: string, data: string | Buffer): Promise<string> {
    await this.replace(target, (tmp) => writeFile(tmp, data))
    return target
  }
  /** 도중에 실패해도 이미 있던 파일이 깨지지 않게 다 쓴 뒤에 이름을 바꾼다 */
  private async replace(target: string, write: (tmp: string) => Promise<unknown>): Promise<void> {
    const tmp = join(dirname(target), `.${basename(target).slice(0, 80)}.${process.pid}.tmp`)
    try {
      await write(tmp)
      await moveFile(tmp, target)
    } catch (e) {
      throw saveFailure(e, target, tmp) ?? e
    } finally {
      // 읽기 전용인 곳에서는 지우기도 실패한다. 그 오류가 위의 까닭을 덮지 않게 한다
      await rm(tmp, { force: true }).catch(() => {})
    }
  }
  close(): void {
    this.windows?.close()
  }
}

/** 저장 대화상자에서 확인받지 않은 둘째 장부터는 이미 있는 파일을 덮어쓰지 않는다 */
function freePath(target: string, page: number): string {
  const ext = extname(target)
  const stem = target.slice(0, target.length - ext.length)
  let out = `${stem}_${page}${ext}`
  for (let i = 2; existsSync(out); i++) out = `${stem}_${page} (${i})${ext}`
  return out
}
