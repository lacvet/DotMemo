/** 탐색기나 Finder에서 문서, 그림, 영상을 DotMemo로 열었을 때 받은 경로. 문서는 기록 창으로, 나머지는 그 도구로 간다 */
import { app } from 'electron'
import type { ToolDef } from '../../shared/tools/registry'
import { byTool, launchOf } from './launch'

/** 기록 창이 가져갈 때까지 보관한다. 앱을 켜는 중이거나 잠겨 있을 수 있다 */
let documents: string[] = []
/** 도구로 갈 것. 앱이 준비될 때까지만 보관한다 */
let others: string[] = []
let arrived = (): void => {}
let toTool: ((tool: ToolDef, files: string[]) => void) | null = null

export function receiveFiles(paths: readonly string[]): void {
  const mine: string[] = []
  for (const [tool, files] of byTool(paths)) {
    if (!tool) mine.push(...files)
    else if (toTool) toTool(tool, files)
    else others.push(...files)
  }
  if (!mine.length) return
  documents = [...new Set([...documents, ...mine])]
  arrived()
}
/** 기록 창이 가져간다 */
export function takeFiles(): string[] {
  const paths = documents
  documents = []
  return paths
}
export const waitingDocuments = (): boolean => documents.length > 0
/** 앱이 준비되기 전에 온 것 가운데 도구로 갈 것 */
export const earlyFiles = (): string[] => others.splice(0)
export const onFiles = (fn: () => void, tool: (tool: ToolDef, files: string[]) => void): void => {
  arrived = fn
  toTool = tool
}

/** 지금 켠 인자. 도구를 적었으면 뒤의 파일은 그 도구의 것이다 */
export const launch = launchOf(process.argv, process.cwd())
if (!launch.tool) receiveFiles(launch.files)

// macOS는 앱이 준비되기 전에도 보내므로 불러오는 즉시 듣는다
app.on('open-file', (e, path) => {
  e.preventDefault()
  receiveFiles([path])
})
