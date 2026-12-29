/** 도구에게 건네는 앱의 기능(ToolHost)을 만든다 */
import { type Msg, tr, trLater } from '../../shared/i18n'
import { app, type BrowserWindow } from 'electron'
import { basename, extname, join } from 'node:path'
import type { SNotionEvents } from '../../shared/api'
import type { Tool } from '../../shared/company'
import { dirKey, type ToolDef, TOOLS } from '../../shared/tools/registry'
import type { Core } from '../core'
import type { Locking, Pictures, Rest, ToolHost } from '../tools/common/host'
import { toolFor } from './launch'
import { newFile, plainName, put } from './new-file'
import { os } from './os'
import { namedDir } from './old-name'
import { saveCopy } from './save-file'
import type { ToolDesk } from './tool-desk'
import { allowCapture, allowFonts, allowMic, openToolWindow, pageUrl } from './tool-windows'
import type { Windows } from './windows'
import type { Works } from './works'

/** 시험은 데이터 폴더 안에 쓴다. 사용자의 그림 폴더를 건드리지 않는다 */
const devDir = process.env['SNOTION_DATA_DIR']
/** 도구가 파일을 저장할 자리. 정하지 않았으면 운영체제의 그림 폴더나 비디오 폴더 아래 DotMemo */
export function saveDir(tool: ToolDef, settings: Record<string, string>): string {
  const kind = tool.alone?.saves ?? 'pictures'
  return settings[dirKey(tool.id)] || namedDir(devDir ? join(devDir, '.saved', kind) : app.getPath(kind))
}
const KINDS: Record<string, Msg> = { png: trLater('PNG 그림'), jpg: trLater('JPEG 그림'), jpeg: trLater('JPEG 그림'), webp: trLater('WebP 그림'), gif: trLater('GIF 그림'), mp4: trLater('MP4 영상'), m4a: trLater('M4A 소리') }

export interface HostParts {
  core: Core
  pictures: Pictures
  windows: Windows
  works: Works
  desk(): ToolDesk
  settings(): Record<string, string>
  isLocked(): boolean
  isOff(tool: ToolDef): boolean
  /** 회사 정책이 껐는지 */
  policyOff(what: Tool): boolean
  policy: ToolHost['policy']
  policyRead: ToolHost['policyRead']
  tray(id: string, lines: Parameters<ToolHost['tray']>[0]): () => void
  onLock(fn: Locking): void
  onUnlock(fn: () => void): void
  onSettings(fn: () => void): void
  onQuit(fn: Rest): void
  isMoving(): boolean
  run(command: string, arg?: string): void
  announce<K extends keyof SNotionEvents>(event: K, payload: SNotionEvents[K]): void
  holdKey(setting: string, fn: () => void): string | null
  letKey(setting: string): void
  readPicture: ToolHost['readPicture']
  aiReady: ToolHost['aiReady']
}
export function makeHost(p: HostParts, tool: ToolDef): ToolHost {
  const { core, windows, works } = p
  const editor = (): ToolDef | null => TOOLS.find((t) => t.alone?.edits === 'picture' && !p.isOff(t)) ?? null
  const saved = (path: string): string => {
    // 따로 쓰는 도구만 최근 작업에서 다시 연다
    if (tool.alone) works.keep(tool.id, { key: path, title: basename(path), path })
    return path
  }
  return {
    core, pictures: p.pictures, isLocked: p.isLocked, onLock: p.onLock, onUnlock: p.onUnlock, onSettings: p.onSettings,
    watchWindow: (win) => void p.desk().watch(win), pageUrl: (file) => pageUrl(file),
    isQuitting: () => windows.quitting, onQuit: p.onQuit, isMoving: p.isMoving,

    openWindow: (page, { keep, aside, ...o }) => {
      const made = openToolWindow(tool, page, keep ? { ...o, ...windows.placeFor(`${tool.id}/${page}`, o) } : o, keep)
      const win = aside ? made : p.desk().watch(made)
      if (keep) windows.follow(`${tool.id}/${page}`, win)
      return win
    },
    hideWindows: () => windows.hideAll(), allowCapture, allowMic, allowFonts, isOff: p.policyOff, policy: p.policy, policyRead: p.policyRead, tray: (lines) => p.tray(tool.id, lines), flush: () => windows.flushAll({ blur: false }),
    // 잠겼으면 풀 창을 보인다. 잠금만 풀려고 만든 창이면 그대로 둔다
    announce: p.announce, holdKey: p.holdKey, letKey: p.letKey,
    showMain: (command, arg) => (command ? p.run(command, arg) : p.isLocked() ? windows.showLock() : void windows.showMain()),

    received: () => p.desk().received(tool),
    tell: (why) => p.desk().tell(tool, why),
    async saveFile(name, data) {
      const dir = saveDir(tool, p.settings())
      return saved(await p.desk().write(newFile(dir, name, data)).catch((e: unknown) => {
        const { code } = e as NodeJS.ErrnoException
        throw code ? new Error(tr("'{dir}'에 저장하지 못했습니다. 폴더를 쓸 수 있는지 확인하거나 설정에서 다른 폴더를 고르세요. ({code})", { dir, code })) : e
      }))
    },
    async saveAs(owner: BrowserWindow | null, name, data) {
      const plain = plainName(name)
      const extension = extname(plain).slice(1).toLowerCase()
      const o = { title: tr('{name} 저장', { name: tr(tool.name) }), name: plain.slice(0, -extension.length - 1), kind: KINDS[extension] ? tr(KINDS[extension]) : extension, extension, ...(tool.alone && { dir: saveDir(tool, p.settings()) }), quiet: true }
      const path = await p.desk().write(saveCopy(owner, o, (part) => put(part, data)))
      return path && saved(path)
    },
    showFile: (path) => os.files.show(path),
    keepWork: (work) => works.keep(tool.id, work),
    keepAttached: (made, was) => works.keepAttached(tool.id, made, was),
    dropWork: (key) => works.drop(tool.id, key),
    works: () => (p.isLocked() ? [] : works.list(tool.id)),

    readPicture: p.readPicture, aiReady: p.aiReady,
    canEditPicture: () => editor() !== null,
    editPicture: (picture) => {
      const to = editor()
      if (!to) throw new Error(tr('이 버전에는 그림 편집이 없습니다.'))
      p.desk().open(to, 'picture', { pictures: [picture] })
    },
    opener: (id) => {
      const to = TOOLS.find((t) => t.id === id && !p.isOff(t))
      return to ? () => p.desk().open(to, 'alone') : null
    },
    openFile: (path, job) => {
      const to = toolFor(path)
      if (!to || p.isOff(to)) return false
      p.desk().open(to, 'file', { files: [path], job })
      return true
    }
  }
}
