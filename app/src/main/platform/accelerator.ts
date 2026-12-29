/** 앱의 단축키 표기('Ctrl+Alt+N')를 Electron accelerator로 바꾼다. 'Ctrl'은 macOS에서 ⌘이다. */
const KEYS: Record<string, string> = {
  OEMCOMMA: ',', OEMPERIOD: '.', OEMMINUS: '-', OEMPLUS: '=', OEMOPENBRACKETS: '[', OEM6: ']', OEM1: ';', OEM7: "'",
  ARROWUP: 'Up', ARROWDOWN: 'Down', ARROWLEFT: 'Left', ARROWRIGHT: 'Right', ENTER: 'Return', ESCAPE: 'Esc', SPACE: 'Space',
  PAGEUP: 'PageUp', PAGEDOWN: 'PageDown', TAB: 'Tab', BACKSPACE: 'Backspace', DELETE: 'Delete', INSERT: 'Insert', HOME: 'Home', END: 'End'
}
export function toAccelerator(shortcut: string, platform: NodeJS.Platform = process.platform): string | null {
  const parts = shortcut.split('+').map((p) => p.trim()).filter(Boolean)
  const raw = parts.pop()?.toUpperCase()
  if (!raw) return null
  const key = KEYS[raw] ?? raw.replace(/^D(\d)$/, '$1')
  if (!/^([A-Z0-9]|F\d{1,2}|[`\-=[\]\\;',./])$/.test(key) && !Object.values(KEYS).includes(key)) return null
  const has = (m: string): boolean => parts.some((p) => p.toLowerCase() === m)
  // ⌃Tab처럼 macOS에서도 Control을 쓰는 조합
  const ctrl = platform === 'darwin' && key !== 'Tab' ? 'Command' : 'Control'
  return [has('ctrl') && ctrl, has('alt') && 'Alt', has('shift') && 'Shift', key].filter(Boolean).join('+')
}
