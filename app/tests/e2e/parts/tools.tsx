/** 도구가 모두 붙은 때의 '도구' 화면. 지금 앱의 표에는 캡처만 있어 나머지는 여기서 지어낸다 */
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { HomeStrip } from '../../../src/renderer/src/features/tools/home/HomeStrip'
import ToolsPage from '../../../src/renderer/src/features/tools/home/ToolsPage'
import { queryClient, startInvalidation } from '../../../src/renderer/src/lib/queries'
import { type ToolDef, TOOLS } from '../../../src/shared/tools/registry'
import { Toasts } from '../../../src/renderer/src/ui'
import { same } from '../../../src/shared/i18n'

const ways = (id: string, names: string[], api = 'start'): ToolDef['commands'] =>
  names.map((name, i) => ({ id: i ? `${id}_${i}` : id, name: same(name), category: 'tool', shortcut: '', call: [api, String(i)] }))
const tool = (id: string, name: string, note: string, more: string[]): ToolDef =>
  ({ id, name: same(name), note: same(note), api: { start: true }, commands: ways(id, [name, ...more]), globalKeys: [], settings: {}, alone: { command: id, saves: 'pictures' } }) as ToolDef
const ALL: readonly ToolDef[] = [
  { ...TOOLS[0]!, alone: { command: 'capture', saves: 'pictures' } } as ToolDef,
  tool('record', '화면 녹화', '화면과 말소리를 영상으로 남겨 기록에 붙입니다.', ['영역 녹화', '창 녹화', '화면 전체 녹화', '녹화한 파일']),
  tool('paint', '그림 편집', '레이어로 그림을 고치고, 배경을 지우고, 비뚤어진 사진을 바로잡습니다.', []),
  tool('video', '동영상 편집', '영상을 자르고 이어 붙이고, 자막과 소리를 넣습니다.', [])
]
// 앱처럼 바뀐 것을 듣고 다시 읽는다
startInvalidation()
export const Tools = ({ n }: { n: number }): ReactElement => (
  <QueryClientProvider client={queryClient}><main style={{ height: '100vh' }}><ToolsPage tools={ALL.slice(0, n)} /></main><Toasts /></QueryClientProvider>
)
/** 앱에서처럼 화면의 여백 안에 놓는다. 끝 줄은 띠가 없을 때도 화면이 떴는지 알게 한다 */
export const Strip = ({ n }: { n: number }): ReactElement => (
  <QueryClientProvider client={queryClient}>
    <div style={{ containerType: 'inline-size' }}><main style={{ margin: innerWidth > 640 ? '0 32px' : '0 16px' }}><HomeStrip tools={ALL.slice(0, n)} /></main><p>끝</p></div>
  </QueryClientProvider>
)
