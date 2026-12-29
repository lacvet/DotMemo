/** 찾기/바꾸기 막대. 블록 편집기와 원문 편집기가 함께 쓴다 */
import { ArrowDown, ArrowUp, CaseSensitive, ChevronRight, Regex, Replace, ReplaceAll, WholeWord, X } from 'lucide-react'
import { closeHistory } from '@tiptap/pm/history'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { IconButton, Input } from '../../ui'
import { findKey, findRegExp, search, type FindMeta, type FindOptions, type FindState } from './plugins'
import type { Rich } from './rich'
import type { Source } from './source'
import type { UiStore } from './ui'
import { reveal } from './views'
import s from './editor.module.css'
import { tr } from '../../../../shared/i18n'

const REMEMBER: FindOptions = { text: '', replace: '', caseSensitive: false, word: false, regex: false }
let last = REMEMBER

const stateOf = (r: Rich): FindState => findKey.getState(r.view.state)!
function show(r: Rich, index: number): void {
  const { view } = r
  const m = stateOf(r).matches[index]
  if (!m) return
  view.dispatch(view.state.tr.setMeta(findKey, { index } satisfies FindMeta))
  reveal(view, m.from)
  const el = view.domAtPos(m.from + (m.atom ? 0 : 1)).node
  ;(view.dom.querySelector('.foundNow') ?? (el instanceof HTMLElement ? el : el.parentElement))?.scrollIntoView({ block: 'center' })
}
/** 정규식 모드에서만 $1 같은 치환 문법을 쓴다 */
function expand(o: FindOptions, whole: string, from: number, to: number): string {
  if (!o.regex) return o.replace
  const re = findRegExp(o)!
  re.lastIndex = from
  const m = re.exec(whole)
  if (!m || m.index !== from || m[0].length !== to - from) return o.replace
  return o.replace.replace(/\$(\$|&|\d{1,2})/g, (raw, k: string) => (k === '$' ? '$' : k === '&' ? m[0] : (m[Number(k)] ?? (Number(k) < m.length ? '' : raw))))
}
export function replaceMatches(r: Rich, o: FindOptions, all: boolean): number {
  const { view } = r
  const st = stateOf(r)
  const list = all ? st.matches : st.matches.slice(st.index, st.index + 1)
  const tr = closeHistory(view.state.tr)
  let done = 0
  for (const m of list.toReversed()) {
    if (m.atom) {
      const n = tr.doc.nodeAt(m.from)!
      // 위키링크만 제목을 바꿀 수 있다. 수식과 첨부는 건너뛴다
      if (n.type.name !== 'wikiLink') continue
      const title = (n.attrs['title'] as string).replace(findRegExp(o)!, (x: string) => (o.regex ? x.replace(new RegExp(o.text, `u${o.caseSensitive ? '' : 'i'}`), o.replace) : o.replace))
      if (!title.trim() || /[[\]\n]/.test(title)) continue
      tr.setNodeMarkup(m.from, null, { ...n.attrs, title })
      done++
      continue
    }
    const $p = view.state.doc.resolve(m.from)
    const start = $p.start()
    const whole = $p.parent.textBetween(0, $p.parent.content.size, undefined, (c) => (c.type.name === 'hardBreak' ? '\n' : '\ufffc'))
    const text = expand(o, whole, m.from - start, m.to - start)
    if (text) tr.insertText(text, m.from, m.to)
    else tr.delete(m.from, m.to)
    done++
  }
  if (tr.docChanged) view.dispatch(tr.setMeta(findKey, { options: o, at: all ? 0 : tr.mapping.map(list[0]!.to) } satisfies FindMeta))
  return done
}

/** 낱말 가운데 본문에 보이는 것. 이어 적은 그대로가 있으면 그것을 고른다. 제목에만 있으면 undefined */
export function visibleWord(r: Rich | null, source: Source | null, words: readonly string[]): string | undefined {
  return [words.join(' '), ...words].find((text) => {
    const re = findRegExp({ ...REMEMBER, text })
    return re && (r ? search(r.view.state.doc, re).length > 0 : re.test(source!.text()))
  })
}

export function FindBar({ rich, source, ui, editable }: { rich: Rich | null; source: Source | null; ui: UiStore; editable: boolean }): ReactElement | null {
  const open = ui((x) => x.find)
  ui((x) => x.tick)
  const [o, setO] = useState(last)
  const [seen, setSeen] = useState({ count: 0, index: -1 })
  const input = useRef<HTMLInputElement>(null)
  const from = useRef(0)

  const count = useCallback((): void => {
    if (rich) {
      const st = stateOf(rich)
      setSeen({ count: st.matches.length, index: st.index })
    } else if (source) setSeen(source.matches())
  }, [rich, source])
  const apply = useCallback((n: FindOptions, jump: boolean): void => {
    last = n
    if (rich) {
      rich.view.dispatch(rich.view.state.tr.setMeta(findKey, { options: n, at: from.current } satisfies FindMeta))
      if (jump) show(rich, stateOf(rich).index)
    } else if (source) {
      source.find(n)
      if (jump && n.text) source.next(1)
    }
    count()
  }, [rich, source, count])

  // 열거나 다시 부를 때 고른 글자를 검색어로 쓴다
  useEffect(() => {
    if (!open) return
    const n = open.first ? { ...REMEMBER, text: open.seed } : open.seed ? { ...last, text: open.seed } : last
    from.current = rich && !open.first ? rich.view.state.selection.from : 0
    if (open.first) source?.toLine(0)
    setO(n)
    apply(n, !!n.text)
    // 초점이 옮겨 가면서 찾은 자리에서 화면이 되돌아가지 않게 한다
    input.current?.focus({ preventScroll: true })
    input.current?.select()
  }, [open, rich, source, apply])
  if (!open) return null

  const change = (patch: Partial<FindOptions>): void => {
    const n = { ...o, ...patch }
    setO(n)
    apply(n, 'text' in patch && !!n.text)
  }
  const go = (dir: 1 | -1): void => {
    if (rich) {
      const st = stateOf(rich)
      if (st.matches.length) show(rich, (st.index + dir + st.matches.length) % st.matches.length)
    } else source?.next(dir)
    count()
  }
  const replace = (all: boolean): void => {
    if (rich) {
      replaceMatches(rich, o, all)
      if (!all) show(rich, stateOf(rich).index)
    } else source?.replace(all)
    count()
    // 남은 것이 없으면 누른 버튼이 꺼지면서 초점을 잃는다. 막대 안에 두어 Esc가 계속 듣게 한다
    if (all) input.current?.focus()
  }
  const close = (): void => {
    ui.setState({ find: null })
    if (rich) {
      const m = stateOf(rich).matches[stateOf(rich).index]
      const tr = rich.view.state.tr.setMeta(findKey, { options: null } satisfies FindMeta)
      rich.view.dispatch(tr)
      if (m && rich.view.editable) rich.editor.commands.setTextSelection({ from: m.from, to: m.to })
      rich.view.focus()
    } else {
      source?.closeFind()
      source?.view.focus()
    }
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'F3') {
      e.preventDefault()
      go(e.shiftKey ? -1 : 1)
    } else if (e.altKey && ['KeyC', 'KeyW', 'KeyR'].includes(e.code)) {
      e.preventDefault()
      change(e.code === 'KeyC' ? { caseSensitive: !o.caseSensitive } : e.code === 'KeyW' ? { word: !o.word } : { regex: !o.regex })
    }
  }
  const bad = !!o.text && !findRegExp(o)
  return (
    <div className={s.findWrap}>
      {/* biome-ignore lint/a11y/useSemanticElements: 막대 전체의 키 입력을 받는다 */}
      <div className={s.find} role="search" aria-label={tr('기록 내 검색')} onKeyDown={onKey}>
        {editable && <button type="button" className={s.findToggle} aria-label={tr('바꾸기 펼치기')} aria-expanded={open.replace} onClick={() => ui.setState({ find: { ...open, seed: '', replace: !open.replace } })}><ChevronRight size={14} /></button>}
        <div className={s.findRows}>
          <div className={s.findRow}>
            <Input ref={input} value={o.text} placeholder={tr('찾기')} aria-label={tr('찾기')} aria-invalid={bad} onChange={(e) => change({ text: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); go(e.shiftKey ? -1 : 1) } }} />
            <span className={s.findCount} role="status">{bad ? tr('잘못된 정규식') : o.text ? (seen.count ? `${seen.index + 1 || '–'} / ${seen.count}` : tr('없음')) : ''}</span>
            <IconButton size="sm" icon={CaseSensitive} label={tr('대소문자 구분')} shortcut="Alt+C" active={o.caseSensitive} onClick={() => change({ caseSensitive: !o.caseSensitive })} />
            <IconButton size="sm" icon={WholeWord} label={tr('온전한 낱말')} shortcut="Alt+W" active={o.word} onClick={() => change({ word: !o.word })} />
            <IconButton size="sm" icon={Regex} label={tr('정규식')} shortcut="Alt+R" active={o.regex} onClick={() => change({ regex: !o.regex })} />
            <i className={s.barSep} />
            <IconButton size="sm" icon={ArrowUp} label={tr('이전')} shortcut="Shift+Enter" disabled={!seen.count} onClick={() => go(-1)} />
            <IconButton size="sm" icon={ArrowDown} label={tr('다음')} shortcut="Enter" disabled={!seen.count} onClick={() => go(1)} />
            <IconButton size="sm" icon={X} label={tr('닫기')} shortcut="Escape" onClick={close} />
          </div>
          {open.replace && editable && (
            <div className={s.findRow}>
              <Input value={o.replace} placeholder={tr('바꿀 말')} aria-label={tr('바꿀 말')} onChange={(e) => change({ replace: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); replace(e.metaKey || e.ctrlKey) } }} />
              <IconButton size="sm" icon={Replace} label={tr('바꾸기')} shortcut="Enter" disabled={!seen.count} onClick={() => replace(false)} />
              <IconButton size="sm" icon={ReplaceAll} label={tr('모두 바꾸기')} shortcut="Ctrl+Enter" disabled={!seen.count} onClick={() => replace(true)} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
