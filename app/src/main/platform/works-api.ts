/** '도구' 화면의 최근 작업을 여는 길 */
import { nativeImage } from 'electron'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import type { WorkItem, WorksApi } from '../../shared/tools/works'
import { type ToolDef, TOOLS } from '../../shared/tools/registry'
import type { Core } from '../core'
import { toolFor } from './launch'
import { os } from './os'
import { saveDir } from './tool-host'
import { IN_ENTRY, type KeptWork, type Works } from './works'
import { tr, trLater } from '../../shared/i18n'

const PICTURE = { width: 320, height: 200 }
const LOST = trLater('파일을 찾을 수 없습니다. 옮겼거나 지운 것 같습니다.')
const GONE = trLater('기록에서 지웠거나 휴지통에 있는 그림입니다.')
/** 창에서 온 것이라 글인지 본다. 모르는 일이면 받는 도구가 그냥 연다 */
const jobOf = (job: unknown): string | undefined => (typeof job === 'string' ? job : undefined)

export function worksApi(o: {
  works: Works
  core: Pick<Core, 'entries' | 'attachments'>
  settings(): Record<string, string>
  isOff(tool: ToolDef): boolean
  open(tool: ToolDef, given: { files?: string[]; work?: string; job?: string }): void
  /** 운영체제의 창에서 파일 하나를 고르게 한다. 고르지 않으면 null */
  ask(filter: { name: string; extensions: readonly string[] }): Promise<string | null>
  /** 기록 속 그림을 그림 편집으로 연다 */
  edit(ref: string, entryId: string): Promise<unknown>
}): WorksApi {
  const { works, core } = o
  const need = (id: string): KeptWork => {
    const at = String(id).indexOf(':')
    const w = works.find(String(id).slice(0, at), String(id).slice(at + 1))
    if (!w) throw new Error(tr('최근 작업에 없습니다.'))
    return w
  }
  const maker = (w: KeptWork): string => w.by ?? w.tool
  /** 정책이 끈 도구의 것은 보이지 않는다 */
  const shown = (w: KeptWork): boolean => {
    const t = TOOLS.find((x) => x.id === maker(w))
    return !!t && !o.isOff(t)
  }
  /** 기록에 붙인 그림이 지금 있는 자리. 그림을 지웠거나 기록이 휴지통에 있으면 null */
  const attached = (w: KeptWork): { file: string; title: string } | null => {
    const e = core.entries.get(w.entry!)
    const file = e && !e.deletedAt ? core.attachments.resolvePath(w.key, e.id) : null
    return file ? { file, title: e!.title } : null
  }
  const fileOf = (w: KeptWork): string | undefined => (w.tool === IN_ENTRY ? attached(w)?.file : w.preview ?? w.path)
  const item = (w: KeptWork & { lost: boolean }): WorkItem => {
    const at = w.tool === IN_ENTRY ? attached(w) : null
    const file = at?.file ?? w.preview ?? w.path
    return {
      id: `${w.tool}:${w.key}`, tool: maker(w), title: w.title, note: w.note ?? null, path: w.path ?? null, lost: w.tool === IN_ENTRY ? !at : w.lost, at: w.at,
      entry: w.tool === IN_ENTRY ? { id: w.entry!, title: at?.title ?? '' } : null,
      version: (file && statSync(file, { throwIfNoEntry: false })?.mtimeMs) || 0
    }
  }
  return {
    list: async () => works.list().filter(shown).map(item),
    async picture(id) {
      const file = fileOf(need(id))
      if (!file || !existsSync(file)) return null
      const image = await nativeImage.createThumbnailFromPath(file, PICTURE).catch(() => null)
      return image && !image.isEmpty() ? image.toDataURL() : null
    },
    async open(id, job) {
      const w = need(id)
      if (w.tool === IN_ENTRY) {
        if (!attached(w)) throw new Error(tr(GONE))
        await o.edit(w.key, w.entry!)
        return
      }
      if (!w.path) return o.open(TOOLS.find((t) => t.id === w.tool)!, { work: w.key })
      if (!existsSync(w.path)) throw new Error(tr(LOST))
      const to = toolFor(w.path)
      if (to && !o.isOff(to)) return o.open(to, { files: [w.path], job: jobOf(job) })
      const error = await os.files.open(w.path)
      if (error) throw new Error(tr('파일을 열지 못했습니다.'))
    },
    async pick(id, job) {
      const tool = TOOLS.find((t) => t.id === id)
      if (!tool?.alone?.opens || o.isOff(tool)) throw new Error(tr('파일을 열 수 없는 도구입니다.'))
      const path = await o.ask({ name: tr(tool.alone.opens.name), extensions: tool.alone.opens.extensions })
      if (path) o.open(tool, { files: [path], job: jobOf(job) })
      return path !== null
    },
    async reveal(id) {
      const { path } = need(id)
      if (!path || !existsSync(path)) throw new Error(tr(LOST))
      os.files.show(path)
    },
    async forget(id) {
      const w = need(id)
      works.drop(w.tool, w.key)
    },
    dirs: async () => Object.fromEntries(TOOLS.filter((t) => t.alone?.saves).map((t) => [t.id, saveDir(t, o.settings())])),
    async openDir(id) {
      const tool = TOOLS.find((t) => t.id === id && t.alone?.saves)
      if (!tool) throw new Error(tr('파일로 저장하지 않는 도구입니다.'))
      const dir = saveDir(tool, o.settings())
      try {
        mkdirSync(dir, { recursive: true })
      } catch {
        throw new Error(tr('\'{dir}\' 폴더를 만들지 못했습니다. 설정에서 다른 폴더를 고르세요.', { dir }))
      }
      if (await os.files.open(dir)) throw new Error(tr('\'{dir}\' 폴더를 열지 못했습니다.', { dir }))
    }
  }
}
