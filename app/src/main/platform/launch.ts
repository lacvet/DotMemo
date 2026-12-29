/** 실행 인자를 읽는다. Electron에 의존하지 않는다 */
import { extname, resolve } from 'node:path'
import { TOOL_ARG } from '../../shared/tools/alone'
import { type ToolDef, TOOLS } from '../../shared/tools/registry'

const DOCUMENT = /\.(md|markdown|txt)$/i
export interface Launch {
  /** 켤 도구. 적지 않았거나 모르는 이름이면 null */
  tool: ToolDef | null
  /** 모르는 도구 이름 */
  unknown: string | null
  /** 뒤에 온 것 가운데 앱이나 도구가 열 수 있는 파일 */
  files: string[]
}
const kindOf = (path: string): string => extname(path).slice(1).toLowerCase()
export const accepts = (t: ToolDef, path: string): boolean => !!t.alone?.opens?.extensions.includes(kindOf(path))
/** 이 파일을 받는 도구. 정책이 껐어도 돌려준다. 까닭은 여는 쪽이 알린다 */
export const toolFor = (path: string, tools: readonly ToolDef[] = TOOLS): ToolDef | null => tools.find((t) => accepts(t, path)) ?? null
export const isDocument = (path: string): boolean => DOCUMENT.test(path)

/** argv의 첫 칸은 앱 자신이다. 나머지에서 '-'로 시작하는 것은 실행 옵션이다 */
export function launchOf(argv: readonly string[], cwd: string, tools: readonly ToolDef[] = TOOLS): Launch {
  const rest = argv.slice(1)
  const name = rest.find((a) => a.startsWith(TOOL_ARG))?.slice(TOOL_ARG.length) ?? null
  const tool = tools.find((t) => t.alone && t.id === name) ?? null
  const files = rest.filter((a) => !a.startsWith('-') && (isDocument(a) || toolFor(a, tools))).map((a) => resolve(cwd, a))
  return { tool, unknown: name !== null && !tool ? name : null, files: tool ? files.filter((f) => accepts(tool, f)) : files }
}
export const argsOf = (x: Launch): string[] => [...(x.tool ? [TOOL_ARG + x.tool.id] : []), ...x.files]
/** 앱을 다시 켤 때 이어 쓸 인자. 도구로 켰던 앱도 기록 창으로 다시 켜진다. more: 새로 열 것이 따로 있으면 앞서 연 문서도 뺀다 */
export const baseArgs = (args: readonly string[], more: boolean, tools: readonly ToolDef[] = TOOLS): string[] =>
  args.filter((a) => !a.startsWith(TOOL_ARG) && !toolFor(a, tools) && !(more && isDocument(a)))
/** 파일마다 받는 도구로 나눈다. 문서는 null에 모은다 */
export function byTool(files: readonly string[], tools: readonly ToolDef[] = TOOLS): Map<ToolDef | null, string[]> {
  const out = new Map<ToolDef | null, string[]>()
  for (const f of files) {
    const t = toolFor(f, tools)
    if (!t && !isDocument(f)) continue
    out.set(t, [...(out.get(t) ?? []), f])
  }
  return out
}
