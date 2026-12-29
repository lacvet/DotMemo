/** 이모지 선택. 지금 언어의 자료(600KB)만 처음 열 때 불러온다. */
import { useQuery } from '@tanstack/react-query'
import { memo, useMemo, useState, type ReactElement } from 'react'
import { api } from '../../lib/api'
import { Button, Input, Popover } from '../../ui'
import { scoreText } from './match'
import s from './page.module.css'
import { type Lang, lang, type Msg, tr, trLater } from '../../../../shared/i18n'

interface Emoji { char: string; label: string; tags: string[]; group: number }
const GROUPS: readonly [number, Msg][] = [[0, trLater('표정')], [1, trLater('사람')], [3, trLater('동물·자연')], [4, trLater('음식')], [5, trLater('여행·장소')], [6, trLater('활동')], [7, trLater('사물')], [8, trLater('기호')], [9, trLater('깃발')]]
/** 업무 기록에 자주 쓰는 아이콘 (구버전의 기본 목록에서 추림) */
const COMMON = ['📝', '📋', '📌', '📅', '📊', '📈', '💡', '✅', '⭐', '🔥', '🎯', '🚀', '📁', '📚', '🔧', '⚙️', '🐛', '💬', '📞', '📧', '👥', '🏢', '🧪', '🔬']
const RECENT_KEY = 'shell.recentIcons'
const readRecent = (): string[] => {
  try { return (JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown[]).filter((x): x is string => typeof x === 'string') } catch { return [] }
}
/** 이름과 찾는 말이 그 언어로 적혀 있다 */
const NAMES: Record<Lang, () => Promise<{ default: unknown }>> = {
  ko: () => import('emojibase-data/ko/compact.json'), en: () => import('emojibase-data/en/compact.json'), ja: () => import('emojibase-data/ja/compact.json'),
  'zh-Hans': () => import('emojibase-data/zh/compact.json'), vi: () => import('emojibase-data/vi/compact.json')
}
async function loadEmoji(as: Lang): Promise<Emoji[]> {
  const { default: raw } = await NAMES[as]()
  // 그룹이 없는 것은 국기용 문자, 2는 피부색 같은 구성 요소. Windows 글꼴에는 국기가 없다
  return (raw as { unicode: string; label: string; tags?: string[]; group?: number }[])
    .filter((e) => e.group !== undefined && e.group !== 2 && (e.group !== 9 || api.platform === 'darwin'))
    .map((e) => ({ char: e.unicode, label: e.label, tags: e.tags ?? [], group: e.group! }))
}

export function IconPicker({ value, onPick, trigger, open, onOpenChange }: { value: string | null; onPick: (icon: string | null) => void; trigger: ReactElement; open?: boolean; onOpenChange?: (o: boolean) => void }): ReactElement {
  const [own, setOwn] = useState(false)
  const shown = open ?? own
  const setOpen = (o: boolean): void => { setOwn(o); onOpenChange?.(o) }
  const pick = (icon: string | null): void => {
    if (icon) localStorage.setItem(RECENT_KEY, JSON.stringify([icon, ...readRecent().filter((x) => x !== icon)].slice(0, 16)))
    onPick(icon)
    setOpen(false)
  }
  return (
    <Popover trigger={trigger} open={shown} onOpenChange={setOpen} width={340} className={s.iconPop}>
      {shown && <Panel value={value} onPick={pick} />}
    </Popover>
  )
}
function Panel({ value, onPick }: { value: string | null; onPick: (icon: string | null) => void }): ReactElement {
  const [query, setQuery] = useState('')
  const [recent] = useState(readRecent)
  const { data, isError, refetch } = useQuery({ queryKey: ['shell', 'emoji', lang()], queryFn: () => loadEmoji(lang()), gcTime: Infinity })
  const q = query.trim()
  const hits = useMemo(() => {
    if (!q || !data) return null
    return data
      .map((e) => ({ e, score: Math.max(scoreText(e.label, q), ...e.tags.map((t) => scoreText(t, q) - 5)) }))
      .filter((x) => x.score > 60)
      .sort((a, b) => b.score - a.score)
      .slice(0, 120)
      .map((x) => x.e)
  }, [data, q])
  return (
    <>
      <div className={s.iconHead}>
        <Input
          autoFocus
          value={query}
          placeholder={tr('이모지 검색 (예: 회의, ㅎㅇ)')}
          aria-label={tr('이모지 검색')}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && hits?.[0]) onPick(hits[0].char) }}
        />
        {value && <Button size="sm" variant="ghost" onClick={() => onPick(null)}>{tr('제거')}</Button>}
      </div>
      <div className={s.iconBody}>
        {isError && <Button size="sm" onClick={() => void refetch()}>{tr('불러오지 못했습니다. 다시 시도')}</Button>}
        {hits ? (
          hits.length ? <Grid title={tr('검색 결과')} items={hits} onPick={onPick} /> : <p className={s.quiet}>{tr('‘{q}’에 맞는 이모지가 없습니다.', { q })}</p>
        ) : (
          <>
            {recent.length > 0 && <Grid title={tr('최근 사용')} items={recent.map((char) => ({ char, label: char }))} onPick={onPick} />}
            <Grid title={tr('자주 쓰는 아이콘')} items={COMMON.map((char) => ({ char, label: char }))} onPick={onPick} />
            {data && GROUPS.map(([id, name]) => <Grid key={id} title={tr(name)} items={data.filter((e) => e.group === id)} onPick={onPick} />)}
          </>
        )}
      </div>
    </>
  )
}
const Grid = memo(function Grid({ title, items, onPick }: { title: string; items: readonly { char: string; label: string }[]; onPick: (icon: string) => void }): ReactElement | null {
  if (!items.length) return null
  return (
    <section className={s.iconGroup}>
      <h4>{title}</h4>
      <div>{items.map((e) => <button key={e.char} type="button" title={e.label} aria-label={e.label} onClick={() => onPick(e.char)}>{e.char}</button>)}</div>
    </section>
  )
})
