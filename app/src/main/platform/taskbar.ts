/** 윈도우 작업 표시줄에 도구를 앱과 따로 보이고, 고정한 것과 점프 목록에서 도구만 다시 켠다 */
import { tr } from '../../shared/i18n'
import { app } from 'electron'
import { join } from 'node:path'
import { appIdOf, titleOf, TOOL_ARG } from '../../shared/tools/alone'
import type { ToolDef } from '../../shared/tools/registry'
import { APP_ID, install, target } from './os'

type Named = Pick<ToolDef, 'id' | 'name'>
/** 무설치 실행 파일은 끝나면 푼 폴더가 사라진다. 그때는 실행 파일의 그림을 쓴다 */
const iconOf = (t: Named): string => (install === 'portable' ? target : join(app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'build'), 'tools', `${t.id}.ico`))

export const taskbarOf = (t: Named): Electron.AppDetailsOptions => ({
  appId: appIdOf(APP_ID, t), appIconPath: iconOf(t), appIconIndex: 0, relaunchCommand: `"${target}" ${TOOL_ARG}${t.id}`, relaunchDisplayName: titleOf(t)
})
/** 작업 표시줄의 앱 아이콘을 오른쪽 단추로 눌렀을 때의 목록. 개발 실행에서는 Electron이 등록되므로 넣지 않는다 */
export function setJumpList(tools: readonly ToolDef[]): void {
  if (process.platform !== 'win32' || install === 'dev') return
  app.setUserTasks(tools.map((t) => ({ program: target, arguments: `${TOOL_ARG}${t.id}`, iconPath: iconOf(t), iconIndex: 0, title: tr(t.name), description: tr(t.note) })))
}
