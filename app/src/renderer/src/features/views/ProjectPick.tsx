/** 할 일 추가 칸에서 `#` 뒤에 치는 동안 뜨는 프로젝트 목록. 초점은 칸에 그대로 있다 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type RefObject } from 'react'
import { tr } from '../../../../shared/i18n'
import { type Choice, projectChoices } from '../../lib/project-marks'
import { useProjects } from '../../lib/queries'
import { Dot } from '../../ui'
import s from './pick.module.css'

/** 커서 앞의 `#…` */
const OPEN = /(?:^|[\s(])#([^\s#]*)$/
const MAX = 6
export interface Pick {
  list: ReactElement
  /** 목록이 받은 키면 true */
  onKey: (e: KeyboardEvent<HTMLInputElement>) => boolean
  /** 칸에 걸 것 */
  input: { role: 'combobox'; 'aria-expanded': boolean; 'aria-controls': string; 'aria-autocomplete': 'list'; 'aria-activedescendant': string | undefined; onSelect: () => void; onInput: () => void; onFocus: () => void; onBlur: () => void }
  /** 목록이 따라갈 상자에 걸 것 */
  anchor: CSSProperties
  open: boolean
}
export function useProjectPick(box: RefObject<HTMLInputElement | null>, text: string, setText: (t: string) => void): Pick {
  const { data: projects = [] } = useProjects()
  const id = useId()
  const anchor = `--pick${id.replace(/[^\w-]/g, '')}`
  const [caret, setCaret] = useState(0)
  const [focused, setFocused] = useState(false)
  /** Esc로 닫은 '#'의 자리 */
  const [shut, setShut] = useState(-1)
  /** 화살표로 옮겨 고른 줄. 그때 친 글과 목록에서만 쓴다 */
  const [moved, setMoved] = useState({ key: '', i: -1 })
  const pop = useRef<HTMLDivElement>(null)
  const m = OPEN.exec(text.slice(0, caret))
  const query = m?.[1]
  const from = m ? caret - m[1]!.length - 1 : -1
  const found: Choice[] = focused && query !== undefined && from !== shut ? projectChoices(projects, query, MAX) : []
  const open = found.length > 0
  const usable = found.flatMap((c, i) => (c.mark ? [i] : []))
  // 친 글자가 있을 때만 첫 줄을 미리 고른다. '#'만 치거나 번호(#12)를 쓰는 Enter는 할 일을 더한다
  const first = query && !/^\d+$/.test(query) ? (usable[0] ?? -1) : -1
  // 친 글이나 목록이 바뀌면 다시 첫 줄부터다. 그려지기 전에 누른 키도 같은 값을 본다
  const key = `${query} ${found.map((c) => c.project.id).join()}`
  const index = moved.key === key ? moved.i : first
  const setIndex = (i: number): void => setMoved({ key, i })
  useEffect(() => { if (from < 0) setShut(-1) }, [from])
  useLayoutEffect(() => {
    const el = pop.current
    if (!el) return
    if (open) el.showPopover()
    else el.hidePopover()
  }, [open])
  const read = (): void => setCaret(box.current?.selectionStart ?? 0)
  const pick = (i: number): void => {
    const mark = found[i]?.mark
    if (!mark) return
    const put = `${text.slice(0, from)}${mark} `
    setText(put + text.slice(caret).trimStart())
    setCaret(put.length)
    requestAnimationFrame(() => box.current?.setSelectionRange(put.length, put.length))
  }
  const onKey = (k: KeyboardEvent<HTMLInputElement>): boolean => {
    if (!open || k.nativeEvent.isComposing) return false
    const at = usable.indexOf(index)
    if ((k.key === 'ArrowDown' || k.key === 'ArrowUp') && usable.length) setIndex(usable[k.key === 'ArrowDown' ? (at + 1) % usable.length : at <= 0 ? usable.length - 1 : at - 1]!)
    else if ((k.key === 'Enter' || k.key === 'Tab') && !k.shiftKey && !k.metaKey && !k.ctrlKey && index >= 0) pick(index)
    else if (k.key === 'Escape') setShut(from)
    else return false
    k.preventDefault()
    k.stopPropagation()
    return true
  }
  const listId = `${anchor}-list`
  const list = (
    <div ref={pop} popover="manual" className={s.picks} style={{ positionAnchor: anchor } as CSSProperties}>
      {open && (
        // biome-ignore lint/a11y/useFocusableInteractive: 초점은 칸에 둔다. 누를 때 칸이 초점을 잃지 않게 한다
        <div id={listId} role="listbox" aria-label={tr('프로젝트')} className={s.list} onMouseDown={(x) => x.preventDefault()}>
          {found.map((c, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: 초점은 칸에 있고 키는 칸이 처리한다
            <div key={c.project.id} id={`${listId}-${c.project.id}`} role="option" tabIndex={-1} aria-selected={i === index} aria-disabled={!c.mark} title={c.why} className={s.option} onMouseMove={() => { if (c.mark) setIndex(i) }} onClick={() => pick(i)}>
              <Dot color={c.project.color} />
              <span className={s.label}>{c.project.name}</span>
              {c.up && <span className={s.note}>{c.up}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
  const chosen = found[index]
  return {
    list,
    onKey,
    open,
    anchor: { anchorName: anchor } as CSSProperties,
    input: { role: 'combobox', 'aria-expanded': open, 'aria-controls': listId, 'aria-autocomplete': 'list', 'aria-activedescendant': open && chosen ? `${listId}-${chosen.project.id}` : undefined, onSelect: read, onInput: read, onFocus: () => { setFocused(true); read() }, onBlur: () => setFocused(false) }
  }
}
