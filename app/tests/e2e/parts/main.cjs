// 부품 모음 화면을 여는 작은 Electron. 앱에는 들어가지 않는다. 인자: 묶은 화면의 폴더
const { app, BrowserWindow } = require('electron')
const { join } = require('node:path')
app.setPath('userData', process.env.SNOTION_DATA_DIR)
app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 1440, height: 900, useContentSize: true, show: false, webPreferences: { sandbox: true, contextIsolation: true } })
  win.setIgnoreMouseEvents(true)
  win.showInactive()
  win.loadFile(join(process.argv.at(-1), 'index.html'))
})
app.on('window-all-closed', () => app.quit())
