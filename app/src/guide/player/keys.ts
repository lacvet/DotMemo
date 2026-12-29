/** 키보드. 단축키를 듣는 일은 tinykeys가 한다 */
import { tinykeys } from 'tinykeys'
import type { Film } from './film'

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform)
const MAC: Readonly<Record<string, string>> = { Ctrl: '⌘', Shift: '⇧', Alt: '⌥' }
/** 자막에 적는 키 이름. 맥에서 보면 맥의 키로 적는다 */
export function keyNames(keys: string, mac = isMac): string[] {
  const parts = keys.split('+')
  return mac ? parts.map((k) => MAC[k] ?? k) : parts
}

/** 글자 키는 자리(code)로 찾는다. 한글 입력 상태에서도 된다 */
export function listen(film: Film, screen: () => void): () => void {
  const ways: Record<string, () => void> = {
    Space: () => film.play(), KeyK: () => film.play(),
    ArrowLeft: () => film.back(), ArrowRight: () => film.next(),
    PageUp: () => film.open(film.chapter - 1), PageDown: () => film.open(film.chapter + 1),
    Home: () => film.seek(0), End: () => film.seek(film.track.length),
    Minus: () => film.faster(-1), NumpadSubtract: () => film.faster(-1), 'Shift+Comma': () => film.faster(-1),
    '[Shift]+Equal': () => film.faster(1), NumpadAdd: () => film.faster(1), 'Shift+Period': () => film.faster(1),
    KeyF: screen
  }
  const handlers = Object.entries(ways).map(([key, run]) => [key, (e: KeyboardEvent): void => {
    e.preventDefault()
    run()
  }] as const)
  // 단추 위에서 누른 스페이스는 그 단추를 누른 것이다. 라이선스 창을 보는 동안에는 창이 키를 쓴다
  const ignore = (e: KeyboardEvent): boolean =>
    e.target instanceof Element && ((e.code === 'Space' && !!e.target.closest('button')) || !!e.target.closest('dialog'))
  return tinykeys(window, Object.fromEntries(handlers), { ignore })
}
