import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { API_SHAPE, type SNotionBridge } from '../shared/api'

type Reply = { ok: true; value: unknown } | { ok: false; error: string }

const bridge: Record<string, unknown> = {
  on(event: string, cb: (payload: unknown) => void) {
    const h = (_e: unknown, name: string, payload: unknown): void => {
      if (name === event) cb(payload)
    }
    ipcRenderer.on('snotion:event', h)
    return () => ipcRenderer.removeListener('snotion:event', h)
  },
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  platform: process.platform,
  still: process.env['SNOTION_STILL'] === '1',
  lang: process.env['SNOTION_LANG'] || 'ko'
}
// 받아쓰기의 숨은 창에 오는 통로. 함수로는 통로를 건넬 수 없어 창의 말로 넘긴다
ipcRenderer.on('snotion:port', (e) => window.postMessage('snotion:port', '*', e.ports))
for (const [ns, methods] of Object.entries(API_SHAPE)) {
  bridge[ns] = Object.fromEntries(
    Object.keys(methods).map((m) => [
      m,
      async (...args: unknown[]) => {
        const r = (await ipcRenderer.invoke('snotion:call', ns, m, args)) as Reply
        if (!r.ok) throw new Error(r.error)
        return r.value
      }
    ])
  )
}
contextBridge.exposeInMainWorld('snotion', bridge as unknown as SNotionBridge)
