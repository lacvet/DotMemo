/** macOS 메뉴 막대와 Dock 메뉴, Windows 트레이 */
import { app, Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron'
import { COMMAND_BY_ID, shortcutOf } from '../../shared/commands'
import type { ToolFrom } from '../../shared/tools/alone'
import type { ToolDef } from '../../shared/tools/registry'
import barIcon from '../../../build/menubarTemplate.png?inline'
import barIcon2x from '../../../build/menubarTemplate@2x.png?inline'
import trayIcon from '../../../build/tray.png?inline'
import trayIcon2x from '../../../build/tray@2x.png?inline'
import { toAccelerator } from './accelerator'
import { tr } from '../../shared/i18n'

type Run = (id: string, arg?: string, from?: ToolFrom) => void
const SEP: MenuItemConstructorOptions = { type: 'separator' }
/** 기록 창 없이 도구만 켠다. 도구마다 맨 위의 하나를 바로 두고, 나머지 방법은 그 아래에 묶는다 */
const toolItems = (run: Run, tools: readonly ToolDef[]): MenuItemConstructorOptions[] => tools.filter((t) => t.alone).map((t) => {
  const item = (id: string, label: string): MenuItemConstructorOptions => ({ label, click: () => run(id, undefined, 'alone') })
  const { command } = t.alone!
  return t.commands.length < 2 ? item(command, tr(t.name)) : { label: tr(t.name), submenu: t.commands.map((c) => item(c.id, tr(c.name))) }
})

export function installMacMenu(run: Run, settings: Record<string, string>, tools: readonly ToolDef[]): void {
  const cmd = (id: string, label?: string, arg?: string): MenuItemConstructorOptions => ({
    label: label ?? tr(COMMAND_BY_ID.get(id)!.name),
    accelerator: arg ? undefined : (toAccelerator(shortcutOf(id, settings)) ?? undefined),
    click: () => run(id, arg)
  })
  const menu: MenuItemConstructorOptions[] = [
    {
      label: 'DotMemo',
      submenu: [
        cmd('settings', tr('DotMemo에 관하여'), 'about'), cmd('whats_new'), SEP, cmd('settings', tr('설정…')), cmd('lock'), SEP,
        { role: 'hide', label: tr('DotMemo 가리기') }, { role: 'hideOthers', label: tr('기타 가리기') }, { role: 'unhide', label: tr('모두 보기') }, SEP,
        { role: 'quit', label: tr('DotMemo 종료') }
      ]
    },
    {
      label: tr('파일'),
      submenu: [
        cmd('new_entry'), cmd('new_meeting'), cmd('new_from_template'), cmd('today'), cmd('quick_capture'), SEP, cmd('open_in_window'), cmd('close_tab'), SEP,
        cmd('open_file', tr('문서 파일 열기…')), cmd('import_md', tr('가져오기…')), cmd('export', tr('내보내기…')), cmd('backup', tr('백업 및 복원…')), SEP, cmd('print', tr('인쇄…'))
      ]
    },
    {
      label: tr('편집'),
      submenu: [
        { role: 'undo', label: tr('실행 취소') }, { role: 'redo', label: tr('다시 실행') }, SEP,
        { role: 'cut', label: tr('잘라내기') }, { role: 'copy', label: tr('복사') }, { role: 'paste', label: tr('붙여넣기') }, { role: 'pasteAndMatchStyle', label: tr('서식 없이 붙여넣기') }, { role: 'selectAll', label: tr('모두 선택') }, SEP,
        cmd('find', tr('찾기…')), cmd('replace', tr('찾아 바꾸기…')), cmd('global_search', tr('전체 검색…')), cmd('replace_all', tr('여러 기록에서 바꾸기…'))
      ]
    },
    {
      label: tr('보기'),
      submenu: [
        cmd('sidebar_toggle', tr('사이드바')), cmd('right_panel_toggle', tr('정보 패널')), cmd('toc_panel', tr('목차')), SEP, cmd('reading_mode'), cmd('source_mode'), cmd('split_view'), cmd('focus_mode'), SEP,
        { role: 'resetZoom', label: tr('실제 크기') }, { role: 'zoomIn', label: tr('확대') }, { role: 'zoomOut', label: tr('축소') }, SEP, { role: 'togglefullscreen', label: tr('전체 화면') },
        ...(app.isPackaged ? [] : [SEP, { role: 'reload' as const }, { role: 'toggleDevTools' as const }])
      ]
    },
    {
      label: tr('이동'),
      submenu: [cmd('go_home'), cmd('go_calendar'), cmd('go_tasks'), cmd('go_decisions'), cmd('tools_page'), cmd('report'), cmd('graph_view'), cmd('stats_dashboard'), cmd('trash'), SEP, cmd('quick_switcher', tr('빠른 전환…')), cmd('command_palette', tr('명령 팔레트…')), SEP, cmd('nav_back'), cmd('nav_forward')]
    },
    { label: tr('도구'), submenu: [...tools.flatMap((t) => t.commands).map((c) => cmd(c.id)), SEP, cmd('templates', tr('템플릿…')), cmd('reminders', tr('알림…')), cmd('recurring', tr('반복 기록…')), cmd('focus_timer'), cmd('snapshots', tr('버전 기록…'))] },
    // ⌘M은 사용자 단축키(마인드맵)와 겹칠 수 있어 표시하지 않는다
    { role: 'window', label: tr('윈도우'), submenu: [{ label: tr('최소화'), click: (_i, w) => w?.minimize() }, { role: 'zoom', label: tr('확대/축소') }, SEP, { role: 'front', label: tr('모두 앞으로 가져오기') }] },
    { role: 'help', label: tr('도움말'), submenu: [cmd('shortcut_guide'), cmd('cheatsheet')] }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(menu))
  app.dock?.setMenu(Menu.buildFromTemplate([...toolItems(run, tools), SEP, { label: tr('새 기록'), click: () => run('new_entry') }, { label: tr('오늘 일지 열기'), click: () => run('today') }, { label: tr('빠른 메모'), click: () => run('quick_capture') }]))
}

/**
 * Windows에는 메뉴 막대를 보이지 않는다. 메뉴를 정하지 않으면 Electron 기본 메뉴가 숨은 채 살아 있어
 * Ctrl+R이 화면을 새로 고치고 Ctrl+M이 창을 내린다. 확대·축소만 남긴다.
 */
export function installHiddenMenu(): void {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{
    label: tr('보기'), submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomIn', accelerator: 'Ctrl+=' }, { role: 'zoomOut' }]
  }]))
}

let tray: Tray | null = null
/** 윈도우의 트레이와 맥의 메뉴 막대. 다시 부르면 목록만 바꾼다 */
export function installTray(run: Run, show: () => void, tools: readonly ToolDef[], own: MenuItemConstructorOptions[]): void {
  if (!tray) {
    tray = new Tray(iconOf())
    tray.setToolTip('DotMemo')
    // 맥에서는 누르면 목록이 뜬다
    if (process.platform !== 'darwin') tray.on('click', show)
  }
  tray.setContextMenu(Menu.buildFromTemplate([
    ...own, ...toolItems(run, tools), SEP, { label: tr('DotMemo 열기'), click: show },
    { label: tr('새 기록'), click: () => run('new_entry') }, { label: tr('오늘 일지 열기'), click: () => run('today') }, { label: tr('빠른 메모'), click: () => run('quick_capture') }, SEP,
    { label: tr('설정'), click: () => run('settings') }, { label: tr('사용자 가이드'), click: () => run('shortcut_guide') }, SEP, { label: tr('종료'), click: () => app.quit() }
  ]))
}
/** 맥의 메뉴 막대는 밝기에 맞춰 스스로 칠하므로 모양만 준다 */
function iconOf(): Electron.NativeImage {
  const isMac = process.platform === 'darwin'
  const icon = nativeImage.createFromDataURL(isMac ? barIcon : trayIcon)
  icon.addRepresentation({ scaleFactor: 2, dataURL: isMac ? barIcon2x : trayIcon2x })
  if (isMac) icon.setTemplateImage(true)
  return icon
}
export function destroyTray(): void {
  tray?.destroy()
  tray = null
}
