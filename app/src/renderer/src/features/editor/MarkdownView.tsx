/** 고칠 수 없는 본문. 편집기와 같은 모양으로 그린다 */
import { useLayoutEffect, useRef, type ReactElement } from 'react'
import { Rich } from './rich'
import { createUi } from './ui'
import './prose.css'
import s from './editor.module.css'

/** 읽기 전용 렌더링 (템플릿 미리보기, 버전 기록, 가이드 등) */
export function MarkdownView({ markdown, entryId, knownLinks }: { markdown: string; entryId?: string; /** 기록 링크가 모두 있는 기록을 가리킬 때 */ knownLinks?: boolean }): ReactElement {
  const host = useRef<HTMLDivElement>(null)
  const rich = useRef<Rich | null>(null)
  const first = useRef(markdown)
  first.current = markdown
  useLayoutEffect(() => {
    const r = new Rich({
      element: host.current!, ui: createUi(), entryId, knownLinks, editable: false, canToggle: () => false, paragraphFocus: () => false,
      keys: { settings: () => ({}), snippets: () => ({}), command: () => false }
    }, first.current)
    r.view.dom.removeAttribute('role')
    rich.current = r
    return () => {
      rich.current = null
      r.destroy()
    }
  }, [entryId, knownLinks])
  useLayoutEffect(() => {
    if (rich.current && rich.current.source !== markdown) rich.current.load(markdown)
  }, [markdown])
  return <div ref={host} className={`${s.root} ${s.view} selectable`} data-reading data-wrap />
}
