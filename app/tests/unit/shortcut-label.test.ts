/** 단축키를 화면에 적는 모양 */
import { describe, expect, it, vi } from 'vitest'

const label = async (platform: string, shortcut: string): Promise<string> => {
  vi.resetModules()
  vi.doMock('../../src/renderer/src/lib/api', () => ({ api: {}, isMac: platform === 'darwin' }))
  const { formatShortcut } = await import('../../src/renderer/src/lib/shortcuts')
  return formatShortcut(shortcut)
}

describe('단축키 표시', () => {
  it('화살표는 이름이 아니라 모양으로 적는다', async () => {
    expect(await label('darwin', 'Alt+ArrowUp')).toBe('⌥↑')
    expect(await label('darwin', 'Ctrl+Shift+ArrowLeft')).toBe('⇧⌘←')
    expect(await label('win32', 'Alt+ArrowDown')).toBe('Alt+↓')
    expect(await label('win32', 'Ctrl+M')).toBe('Ctrl+M')
  })
})
