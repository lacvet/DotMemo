/** 태그 입력. Enter·쉼표·Tab으로 추가하고 '부모/'까지 치면 하위 태그를 보여 준다. */
import { useQuery } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { useMemo, useRef, useState, type ReactElement } from 'react'
import type { Tag } from '../../../../shared/types'
import { api } from '../../lib/api'
import { reallyMoved } from '../../lib/hover'
import { useTags } from '../../lib/queries'
import { Chip, Popover } from '../../ui'
import { cleanTag, suggestTags } from './input'
import s from './page.module.css'
import { tr } from '../../../../shared/i18n'

interface Props { entryId: string; tags: readonly Tag[]; onChange: (names: string[]) => void }
export function TagEditor({ entryId, tags, onChange, disabled }: Props & { disabled?: boolean }): ReactElement {
  const [open, setOpen] = useState(false)
  if (disabled) return <>{tags.map((t) => <Chip key={t.id} color={t.color}>{t.name}</Chip>)}</>
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      width={280}
      trigger={
        <button type="button" className={s.prop} aria-label={tags.length ? tr('태그: {map}', { map: tags.map((t) => t.name).join(', ') }) : tr('태그 추가')}>
          {tags.length ? tags.map((t) => <Chip key={t.id} color={t.color}>{t.name}</Chip>) : <><Plus size={13} /><span>{tr('태그')}</span></>}
        </button>
      }
    >
      {open && <TagPanel entryId={entryId} tags={tags} onChange={onChange} />}
    </Popover>
  )
}
function TagPanel({ entryId, tags, onChange }: Props): ReactElement {
  const { data: all = [] } = useTags()
  // 열 때마다 지금 본문으로 다시 고른다
  const { data: guessed = [] } = useQuery({ queryKey: ['tagGuess', entryId], queryFn: () => api.tags.guess(entryId), gcTime: 0, staleTime: 0 })
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  // 저장 결과가 돌아오기 전에 연달아 추가해도 앞의 태그가 빠지지 않게 직접 들고 있는다
  const [names, setNames] = useState(() => tags.map((t) => t.name))
  const input = useRef<HTMLInputElement>(null)
  const fitting = query.trim() ? [] : guessed.filter((n) => !names.includes(n))
  const suggestions = useMemo(() => suggestTags(all, query, names), [all, query, names])
  const typed = cleanTag(query)
  const creatable = !!typed && !names.includes(typed) && !all.some((t) => t.name === typed)
  const options = [
    ...fitting.map((name) => ({ name, color: all.find((t) => t.name === name)?.color, create: false })),
    ...suggestions.filter((t) => !fitting.includes(t.name)).map((t) => ({ name: t.name, color: t.color as string | undefined, create: false })),
    ...(creatable ? [{ name: typed, color: undefined, create: true }] : [])
  ]
  const cur = Math.min(at, options.length - 1)
  const commit = (next: string[]): void => { setNames(next); onChange(next) }
  const add = (name: string): void => {
    const n = cleanTag(name)
    if (n && !names.includes(n)) commit([...names, n])
    setQuery('')
    setAt(0)
    input.current?.focus()
  }
  return (
    <div className={s.tagPanel}>
      <div className={s.tagInput}>
        {names.map((n) => (
          <Chip key={n} color={all.find((t) => t.name === n)?.color}>
            {n}
            <button type="button" aria-label={tr('{n} 태그 빼기', { n })} onClick={() => { commit(names.filter((x) => x !== n)); input.current?.focus() }}><X size={11} /></button>
          </Chip>
        ))}
        <input
          ref={input}
          autoFocus
          value={query}
          placeholder={names.length ? '' : tr('태그 이름 (업무/회의)')}
          aria-label={tr('태그 이름')}
          spellCheck={false}
          onChange={(e) => {
            // 쉼표로 여러 개를 한 번에 붙여 넣을 수 있다
            const parts = e.target.value.split(',')
            const last = parts.pop()!
            const added = parts.map(cleanTag).filter((n) => n && !names.includes(n))
            if (added.length) commit([...new Set([...names, ...added])])
            setQuery(last)
            setAt(0)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setAt(Math.max(0, Math.min(options.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))))
            } else if ((e.key === 'Enter' || (e.key === 'Tab' && query)) && (query.trim() || at > 0)) {
              e.preventDefault()
              const pick = options[cur]
              // 입력과 정확히 같은 태그가 있으면 추천 순서와 상관없이 그것을 쓴다
              add(at === 0 && typed && !query.trim().endsWith('/') && all.some((t) => t.name === typed) ? typed : (pick?.name ?? typed))
            } else if (e.key === 'Backspace' && !query && names.length) commit(names.slice(0, -1))
          }}
        />
      </div>
      <div role="listbox" aria-label={tr('태그 추천')} className={s.options}>
        {options.map((o, i) => (
          <button key={o.name} type="button" role="option" aria-selected={i === cur} tabIndex={-1} onMouseMove={(e) => { if (reallyMoved(e)) setAt(i) }} onClick={() => add(o.name)}>
            {o.create ? <><Plus size={13} /><span>{tr('만들기')}</span></> : null}
            <Chip color={o.color}>{o.name}</Chip>
            {i < fitting.length && <span className={s.fits}>{tr('이 글에 맞음')}</span>}
          </button>
        ))}
        {!options.length && <p className={s.quiet}>{tr('이름을 입력하고 Enter를 누르세요.')}</p>}
      </div>
    </div>
  )
}
