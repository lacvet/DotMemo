/** 도구의 화면과 명령. 코드는 그 화면을 열 때 읽는다 */
import { original, tr } from '../../../../shared/i18n'
import { type LucideIcon, Wrench } from 'lucide-react'
import { lazy, Suspense, type ComponentType, type ReactElement, useEffect } from 'react'
import type { Marks } from '../../../../shared/tools/paint'
import type { Inserted } from '../../../../shared/tools/place'
import { commandsOf, isOff, type ToolCommand, type ToolDef, toolCallOf, TOOLS } from '../../../../shared/tools/registry'
import { api } from '../../lib/api'
import { useCompany } from '../../lib/queries'
import { canRun, useCommand } from '../../lib/shortcuts'
import { currentEntryId, useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { EmptyState } from '../../ui'
import { toolIconOf } from './icons'
import { apiOf, callTool } from './start'

const pages = import.meta.glob<{ default: ComponentType }>('./*/index.tsx')
const views = new Map(Object.entries(pages).map(([path, load]) => [path.split('/')[1]!, lazy(load)]))

export const toolPages = (): string[] => [...views.keys()]
export function ToolPage({ id }: { id: string }): ReactElement {
  const View = views.get(id)
  if (!View) return <EmptyState icon={Wrench} title={tr('이 버전에는 없는 도구입니다')} />
  return <Suspense fallback={null}><View /></Suspense>
}

const COMMANDS = commandsOf(TOOLS)
export { AnnotateHost, annotateImage, canAnnotate } from './annotate'
/** 기록 안의 그림을 그림 편집 창에서 연다 */
export const editPicture = (dest: string, entryId: string, nth: number, marks?: Marks): Promise<void> => api.paint.edit(dest, entryId, nth, marks)
export function useToolCommands(): void {
  const off = useCompany()?.off
  // biome-ignore lint/correctness/useHookAtTopLevel: 표는 앱이 도는 동안 바뀌지 않으므로 늘 같은 수만큼 부른다
  for (const c of COMMANDS) useCommand(c.id, (arg) => (c.call === 'page' ? openPage(toolCallOf(c.id)!.tool.id) : run(c, arg)), !isOff(toolCallOf(c.id)!.tool, off))
}
/** 지금 연 기록에서 하는 도구면 그 기록을 함께 준다 */
const run = (c: ToolCommand, arg?: string): Promise<unknown> => callTool(c.id, undefined, ...(c.here ? [arg || currentEntryId() || undefined] : []))
const openPage = (id: string): void => useUi.getState().open({ type: 'tool', id })
/** 앞서 켰을 때 끝내지 못한 일을 이어서 한다. 첫 화면을 그린 뒤 한가할 때 부르고, 할 일이 없으면 도구의 코드를 읽지 않는다 */
export function useToolResume(): void {
  useEffect(() => {
    const look = async (): Promise<void> => {
      const [{ off }, settings] = await Promise.all([api.company.state(), api.settings.all()])
      for (const t of TOOLS) if (t.resume && settings[t.resume.setting] && !isOff(t, off)) await apiOf(t.id)[t.resume.call]!()
    }
    const id = requestIdleCallback(() => void look().catch(toastError))
    return () => cancelIdleCallback(id)
  }, [])
}
export { toolIconOf }
export { useVoiceFeed, VoiceAsk, VoiceDeck, VoicePill, VoiceStart } from './voice'
export { HomeStrip } from './home/HomeStrip'
export { ToolsMenu } from './home/ToolsMenu'
/** 단축키 표가 있는 도구. 회사가 끈 것은 뺀다 */
export function useKeyedTools(): readonly ToolDef[] {
  const off = useCompany()?.off
  return TOOLS.filter((t) => KEYED.includes(t.id) && !isOff(t, off))
}
const KEYED: readonly string[] = ['paint', 'video']
const Keys = lazy(() => import('./keys'))
export const ToolKeys = (p: { id: string; q: string }): ReactElement => <Suspense fallback={null}><Keys {...p} /></Suspense>
const Home = lazy(() => import('./home/ToolsPage'))
export const ToolsPage = (): ReactElement => <Suspense fallback={null}><Home /></Suspense>
/** 쓸 수 있는 도구가 있는지. 회사 정책이 모두 껐으면 사이드바에 두지 않는다 */
export function useHasTools(): boolean {
  const off = useCompany()?.off
  return TOOLS.some((t) => !isOff(t, off))
}
/** 본문의 '/' 메뉴에 둘 것. 결과를 그 자리에 넣는다. 그만두면 null */
export interface SlashTool {
  id: string
  name: string
  words: string
  note: string
  icon: LucideIcon
  insert(entryId: string): Promise<Inserted | null>
  /** 넣으려던 본문이 그사이 없어졌으면 만든 것을 그 기록의 끝에 적는다. made: 첨부의 번호나 링크할 파일의 자리 */
  mention(made: string, entryId: string): Promise<unknown>
}
export const slashTools = (): SlashTool[] => COMMANDS.flatMap((c) => c.slash && canRun(c.id) ? [{
  id: c.id, name: tr(c.name), words: `${tr(c.slash)} ${original(c.name)} ${original(c.slash)}`, note: c.slashNote ? tr(c.slashNote) : tr('찍어서 이 자리에'), icon: toolIconOf(c.id)!,
  insert: (entryId) => callTool(c.id, 'insert', entryId) as Promise<Inserted | null>,
  mention: (made, entryId) => apiOf(toolCallOf(c.id)!.tool.id)['mention']!(made, entryId)
}] : [])
