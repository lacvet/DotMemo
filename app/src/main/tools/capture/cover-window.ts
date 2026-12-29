/** 덮는 창 하나를 만든다. 찍을 때 만들 때와 미리 만들 때가 같다. 만든 창은 숨어 있다 */
import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron'
import type { Monitor } from './adapter'

const isMac = process.platform === 'darwin'

export function coverWindow(open: (o: BrowserWindowConstructorOptions) => BrowserWindow, m: Monitor): BrowserWindow {
  const win = open({
    ...m.bounds, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
    hasShadow: false, enableLargerThanScreen: true, alwaysOnTop: true, backgroundColor: '#000000', roundedCorners: false,
    // 다른 앱의 전체 화면 위에도 뜨고, 닫으면 쓰던 앱으로 돌아간다
    ...(isMac ? { type: 'panel' } : {})
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  // 배율이 다른 모니터에서는 만들 때 준 크기가 어긋날 수 있어 한 번 더 정한다
  win.setBounds(m.bounds)
  return win
}
