/**
 * 회사 Word 양식: 파일 창, 읽기, 채워 저장, 본보기. 양식 파일은 읽기만 한다.
 * 화면이 준 경로는 그대로 믿지 않는다. 이 앱의 파일 창에서 고른 것과 방금 저장한 본보기만 열고 채운다.
 */
import { readFileSync } from 'node:fs'
import { realpath, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { app, BrowserWindow, dialog, shell, type WebContents } from 'electron'
import type { FormFill, FormInfo, FormProblem, FormSaved, SampleKind } from '../../shared/form/types'
import { sentences, tr } from '../../shared/i18n'
import { safeFileName } from '../repos/attachments'
import { moveFile } from './data/files'
import type { FillHost } from './office/form/fill'
import type { OpenForm } from './office/form/open'
import { saveFailure } from './save-failure'

/** 고른 적이 있는 양식. 화면이 바꿀 수 있는 설정이 아니라 주 프로세스만 쓰는 파일에 적는다 */
const KEEP = 32

export class FormsApi {
  constructor(
    private listFile: string,
    private host: (entryId: string) => Promise<FillHost>,
    /** 화면 시험에서는 다른 프로그램을 띄우지 않는다 */
    private quiet: boolean
  ) {}

  private known(): string[] {
    try {
      const list: unknown = JSON.parse(readFileSync(this.listFile, 'utf8'))
      return Array.isArray(list) ? list.filter((p): p is string => typeof p === 'string') : []
    } catch {
      return []
    }
  }
  private async remember(path: string): Promise<string> {
    await writeFile(this.listFile, JSON.stringify([path, ...this.known().filter((p) => p !== path)].slice(0, KEEP)))
    return path
  }
  private require(path: unknown): string {
    if (typeof path !== 'string' || !this.known().includes(path)) throw new Error(tr('‘양식 고르기’로 고른 파일만 쓸 수 있습니다.'))
    return path
  }

  async pick(sender: WebContents): Promise<string | null> {
    const o = { title: tr('양식 고르기'), defaultPath: app.getPath('documents'), properties: ['openFile' as const], filters: [{ name: tr('Word 양식'), extensions: ['docx', 'dotx', 'docm', 'dotm', 'doc'] }] }
    const w = BrowserWindow.fromWebContents(sender)
    const r = w ? await dialog.showOpenDialog(w, o) : await dialog.showOpenDialog(o)
    const path = r.canceled ? undefined : r.filePaths[0]
    return path ? this.remember(path) : null
  }

  /** 열 수 있으면 read에 넘기고, 열지 않는 양식이면 그 까닭을 돌려준다 */
  private async opened<T>(path: string, read: (form: OpenForm) => Promise<T>): Promise<T | { problem: FormProblem }> {
    const [{ openForm }, { FormRefused }] = await Promise.all([import('./office/form/open'), import('./office/guard')])
    let form: OpenForm
    try {
      form = await openForm(path)
    } catch (e) {
      if (e instanceof FormRefused) return { problem: e.problem }
      throw e
    }
    return read(form)
  }

  async inspect(path: unknown): Promise<FormInfo | { problem: FormProblem }> {
    const file = this.require(path)
    const { formInfo } = await import('./office/form/open')
    return this.opened(file, async (form) => formInfo(file, form))
  }

  async fill(req: FormFill, sender: WebContents): Promise<FormSaved | null> {
    const file = this.require(req.path)
    // 저장할 자리를 묻기 전에 양식을 읽는다. 없어졌거나 열지 않는 양식이면 먼저 알린다
    return this.opened<FormSaved | null>(file, async (form) => {
      const target = await this.ask(sender, String(req.fileName), tr('Word로 저장'))
      if (!target) return null
      if (await sameFile(target, file)) return { problem: 'same' }
      const { fillForm } = await import('./office/form/fill')
      return this.write(target, await fillForm(form, req, await this.host(typeof req.entryId === 'string' ? req.entryId : '')))
    })
  }

  /** 글만 받는 자리에 적힐 글. 파일을 채울 때와 같은 함수로 만든다 */
  async plain(markdown: unknown, entryId: unknown): Promise<string> {
    const [{ plainText }, host] = await Promise.all([import('./office/form/plain'), this.host(typeof entryId === 'string' ? entryId : '')])
    return plainText(String(markdown), (m) => host.body(m))
  }

  async saveSample(kind: SampleKind, sender: WebContents): Promise<string | null> {
    const target = await this.ask(sender, kind === 'weekly' ? tr('주간 보고 본보기') : tr('회의록 본보기'), tr('본보기 양식 저장'))
    if (!target) return null
    const { sampleForm } = await import('./office/form/sample')
    const saved = await this.write(target, await sampleForm(kind === 'weekly' ? 'weekly' : 'meeting'))
    if ('problem' in saved) throw new Error(sentences(tr('파일을 저장할 수 없습니다. 다른 프로그램에서 열려 있거나 쓰기 권한이 없습니다.'), basename(target)))
    return this.remember(target)
  }

  async open(path: unknown): Promise<void> {
    const file = this.require(path)
    if (this.quiet) return
    const failed = await shell.openPath(file)
    if (failed) throw new Error(failed)
  }

  private async ask(sender: WebContents, name: string, title: string): Promise<string | null> {
    const o = { title, defaultPath: join(app.getPath('documents'), `${safeFileName(name.replace(/\.docx$/i, ''))}.docx`), filters: [{ name: tr('Word 문서'), extensions: ['docx'] }] }
    const w = BrowserWindow.fromWebContents(sender)
    const r = w ? await dialog.showSaveDialog(w, o) : await dialog.showSaveDialog(o)
    if (r.canceled || !r.filePath) return null
    return /\.docx$/i.test(r.filePath) ? r.filePath : `${r.filePath}.docx`
  }

  /** 다 쓴 뒤에 이름을 바꾼다. 도중에 실패해도 있던 파일은 그대로다 */
  private async write(target: string, data: Buffer): Promise<{ path: string } | { problem: 'busy' }> {
    const tmp = join(dirname(target), `.${basename(target).slice(0, 80)}.${process.pid}.tmp`)
    try {
      await writeFile(tmp, data)
      await moveFile(tmp, target)
      return { path: target }
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code
      if (code === 'EPERM' || code === 'EBUSY') return { problem: 'busy' }
      throw saveFailure(e, target, tmp) ?? e
    } finally {
      // 읽기 전용인 곳에서는 지우기도 실패한다. 그 오류가 위의 까닭을 덮지 않게 한다
      await rm(tmp, { force: true }).catch(() => {})
    }
  }
}

/** 다른 이름의 링크나 대소문자만 다른 경로도 같은 파일로 본다 */
export async function sameFile(a: string, b: string): Promise<boolean> {
  const real = async (p: string): Promise<string> => (await realpath(p).catch(() => resolve(p))).normalize('NFC').toLowerCase()
  if ((await real(a)) === (await real(b))) return true
  const [x, y] = await Promise.all([a, b].map((p) => stat(p, { bigint: true }).catch(() => null)))
  return !!x && !!y && x.ino !== 0n && x.dev === y.dev && x.ino === y.ino
}
