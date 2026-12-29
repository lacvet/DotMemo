/** 명령 실행과 단축키. 기능 모듈은 useCommand로 처리기를 등록한다. */
import { useEffect, useRef } from 'react'
import { COMMANDS, shortcutOf } from '../../../shared/commands'
import { api, isMac } from './api'
import { toastError } from './toast'

type Handler = (arg?: string) => unknown
const handlers = new Map<string, Handler[]>()

/** 가장 나중에 등록된(가장 안쪽) 처리기가 우선한다 */
export function useCommand(id: string, fn: Handler, enabled = true): void {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!enabled) return
    const h: Handler = (a) => ref.current(a)
    handlers.set(id, [...(handlers.get(id) ?? []), h])
    return () => void handlers.set(id, (handlers.get(id) ?? []).filter((x) => x !== h))
  }, [id, enabled])
}
declare global {
  interface Window {
    /** 메뉴·알림이 보낸 명령을 받을 준비가 되었는지 */
    __snotionReady?: boolean
  }
}
/** 지난번 탭을 되살린 뒤에 준비됐다고 알린다. 그 전에 온 명령은 받을 곳이 없거나, 연 기록이 되살린 탭에 덮인다 */
export function useReady(on: boolean): void {
  useEffect(() => {
    window.__snotionReady = on
    return () => { window.__snotionReady = false }
  }, [on])
}
export const canRun = (id: string): boolean => !!handlers.get(id)?.length
export function runCommand(id: string, arg?: string): boolean {
  const h = handlers.get(id)?.at(-1)
  if (!h) return false
  void (async () => h(arg))().catch(toastError)
  return true
}

const CODE_KEYS: Record<string, string> = {
  Backquote: '`', Backslash: '\\', Slash: '/', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Minus: '-', Equal: '=', Semicolon: ';', Quote: "'", Space: 'Space'
}
/** KeyboardEvent → 'Ctrl+Alt+Shift+N'. 한글 입력 상태에서도 동작하도록 물리 키(code)를 쓴다. */
export function eventToShortcut(e: KeyboardEvent): string {
  const code = e.code
  let key = ''
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3)
  else if (/^Digit\d$/.test(code)) key = code.slice(5)
  else if (/^F\d{1,2}$/.test(code)) key = code
  else key = CODE_KEYS[code] ?? (e.key.length > 1 && !['Control', 'Shift', 'Alt', 'Meta', 'Process', 'Unidentified'].includes(e.key) ? e.key : '')
  if (!key) return ''
  const mods: string[] = []
  if (isMac ? e.metaKey || (e.ctrlKey && key === 'Tab') : e.ctrlKey) mods.push('Ctrl')
  if (e.altKey) mods.push('Alt')
  if (e.shiftKey) mods.push('Shift')
  return [...mods, key].join('+')
}
/** 비교용 정규화: 수식키 순서 무시, 구버전 .NET 키 이름(OemComma, D1 등) 허용 */
export function normalizeShortcut(s: string): string {
  if (!s) return ''
  const NET: Record<string, string> = { OEMCOMMA: ',', OEMPERIOD: '.', OEMMINUS: '-', OEMPLUS: '=', OEMOPENBRACKETS: '[', OEM6: ']', OEM1: ';', OEM7: "'", RETURN: 'ENTER', ESCAPE: 'ESCAPE' }
  const parts = s.endsWith('++') ? [...s.slice(0, -2).split('+'), '='] : s.split('+')
  let key = parts.pop()!.trim().toUpperCase()
  key = NET[key] ?? key.replace(/^D(\d)$/, '$1')
  const mods = parts.map((p) => p.trim().toLowerCase())
  return ['ctrl', 'alt', 'shift'].filter((m) => mods.includes(m)).join('+') + '|' + key
}
/** 화면 표기: macOS는 ⌘⌥⇧ */
const ARROWS: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }
export function formatShortcut(shortcut: string): string {
  const s = shortcut.replace(/Arrow(Up|Down|Left|Right)$/, (name) => ARROWS[name]!)
  if (!s || !isMac) return s
  const parts = s.split('+')
  const key = parts.pop()!
  const has = (m: string): boolean => parts.some((p) => p.toLowerCase() === m)
  return (key === 'Tab' && has('ctrl') ? '⌃' : '') + (has('alt') ? '⌥' : '') + (has('shift') ? '⇧' : '') + (key !== 'Tab' && has('ctrl') ? '⌘' : '') + key
}

export function installShortcuts(getSettings: () => Record<string, string>): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.isComposing || e.defaultPrevented) return
    const pressed = eventToShortcut(e)
    if (!pressed || (!/Ctrl|Alt/.test(pressed) && !/^(Shift\+)?F\d+$/.test(pressed))) return
    const norm = normalizeShortcut(pressed)
    const settings = getSettings()
    const cmd = COMMANDS.find((c) => !c.editor && normalizeShortcut(shortcutOf(c.id, settings)) === norm)
    if (cmd && canRun(cmd.id)) {
      e.preventDefault()
      e.stopPropagation()
      runCommand(cmd.id)
    }
  }
  window.addEventListener('keydown', onKey)
  const off = api.on('command', ({ id, arg }) => void runCommand(id, arg))
  return () => {
    window.removeEventListener('keydown', onKey)
    off()
  }
}
