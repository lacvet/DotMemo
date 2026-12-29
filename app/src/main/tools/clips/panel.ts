/** 클립보드 모음의 창. 투명한 창에 카드 하나를 커서가 있는 화면의 가운데에 띄운다. 바깥을 누르거나 초점을 잃으면 닫는다 */
import { type BrowserWindow, screen } from 'electron'
import type { ToolHost } from '../common/host'

/** 켜는 화면이 들어가는 크기. 모으는 동안의 카드는 이 안의 가운데에 그린다 */
const SIZE = { width: 720, height: 780 }
const isMac = process.platform === 'darwin'
/** 넣었다는 알약. 화면 아래에서 이만큼 위에 잠깐 뜬다 */
const PILL = { width: 560, height: 64, above: 96, ms: 1800 }

export interface Panel {
  /** key: 여는 단축키다. 열려 있으면 닫는다 */
  open(from?: 'key'): void
  close(): void
  /** 바뀌었으니 다시 읽으라고 알린다 */
  tell(): void
  /** 창을 닫은 자리에 '복사했습니다'를 잠깐 띄운다. 초점을 받지 않고 눌리지 않는다. count: 합친 수 */
  said(count: number): void
  /** 운영체제의 창이 뜰 수 있는 일을 하는 동안에는 초점을 잃어도 닫지 않는다 */
  stay(on: boolean): void
}

/** quiet: 시험. 초점을 빼앗지 않고 닫지 않는다 */
export function panel(host: Pick<ToolHost, 'openWindow'>, quiet: boolean): Panel {
  let win: BrowserWindow | null = null
  let held = false
  let pill: BrowserWindow | null = null
  const live = (): BrowserWindow | null => (win && !win.isDestroyed() ? win : null)
  const reveal = (w: BrowserWindow): void => {
    if (quiet) w.showInactive()
    else {
      w.show()
      w.focus()
    }
  }
  const close = (): void => {
    live()?.destroy()
    win = null
  }
  const workArea = (): Electron.Rectangle => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  return {
    close,
    said(count) {
      if (pill && !pill.isDestroyed()) pill.destroy()
      const area = workArea()
      const width = Math.min(PILL.width, area.width)
      const w = host.openWindow(`done/${count}`, {
        x: Math.round(area.x + (area.width - width) / 2), y: area.y + area.height - PILL.above - PILL.height, width, height: PILL.height,
        frame: false, transparent: true, hasShadow: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
        focusable: false, skipTaskbar: true, alwaysOnTop: true
      })
      pill = w
      w.setIgnoreMouseEvents(true)
      const gone = (): void => { if (!w.isDestroyed()) w.destroy() }
      // 화면이 뜨지 않아도 남지 않게 한다
      let end = setTimeout(gone, PILL.ms * 3)
      w.once('ready-to-show', () => {
        if (w.isDestroyed()) return
        w.showInactive()
        clearTimeout(end)
        end = setTimeout(gone, PILL.ms)
      })
    },
    stay: (on) => { held = on },
    tell: () => live()?.webContents.send('snotion:event', 'tool:changed', null),
    open(from) {
      const was = live()
      if (was) return from === 'key' ? close() : reveal(was)
      const area = workArea()
      const width = Math.min(SIZE.width, area.width)
      const height = Math.min(SIZE.height, area.height)
      const w = host.openWindow('panel', {
        x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height,
        frame: false, transparent: true, hasShadow: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
        skipTaskbar: true, alwaysOnTop: true, ...(isMac ? { type: 'panel' } : {})
      })
      win = w
      w.once('ready-to-show', () => reveal(w))
      w.on('blur', () => { if (!quiet && !held && win === w) close() })
    }
  }
}
