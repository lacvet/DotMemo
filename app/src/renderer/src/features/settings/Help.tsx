/** 사용자 가이드와 새로운 기능 */
import { Search } from 'lucide-react'
import { Fragment, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { NEW_LOOK } from '../../../../shared/settings'
import { api, isMac } from '../../lib/api'
import { useSettings } from '../../lib/queries'
import { formatShortcut } from '../../lib/shortcuts'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { shortcutOf } from '../../../../shared/commands'
import { Button, Input } from '../../ui'
import { EARLIER, named, OLD_RELEASES, type Release } from './changelog'
import { GUIDE } from './guide'
import { MovingGuide } from './MovingGuide'
import { Frame, usePlatformInfo, type Close } from './parts'
import s from './settings.module.css'
import { type News, WHATS_NEW } from './whats-new'
import { tr } from '../../../../shared/i18n'
import { useLang } from '../../lib/lang'

/** 가이드 문장의 표기: `코드`, [[Ctrl+N]] 고정 키, {{명령id}} 지금 설정된 단축키 */
function rich(text: string, settings: Record<string, string>): ReactNode {
  return text.split(/(`[^`]+`|\[\[[^\]]+\]\]|\{\{[a-z0-9_]+\}\})/).map((p, i) => {
    if (p.startsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>
    if (p.startsWith('[[')) return <kbd key={i}>{formatShortcut(p.slice(2, -2))}</kbd>
    if (!p.startsWith('{{')) return <Fragment key={i}>{p}</Fragment>
    const id = p.slice(2, -2)
    const key = id.startsWith('v5_') ? settings[id] : shortcutOf(id, settings)
    return key ? <kbd key={i}>{formatShortcut(key)}</kbd> : <Fragment key={i}>{tr('명령 팔레트')}</Fragment>
  })
}

export function GuideDialog({ onClose }: Close): ReactElement {
  const settings = useSettings()
  const [active, setActive] = useState(GUIDE[0]!.id)
  const [q, setQ] = useState('')
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  useLang()
  const guide = GUIDE.map((x) => ({
    id: x.id, title: tr(x.title), items: x.items.filter((i) => !i.only || i.only === (isMac ? 'mac' : 'win')).map((i) => ({ name: tr(i.name), text: tr(i.text) }))
  }))
  const shown = !words.length ? guide.filter((x) => x.id === active)
    : guide.map((x) => ({ ...x, items: x.items.filter((i) => { const t = `${x.title} ${i.name} ${i.text}`.toLowerCase(); return words.every((w) => t.includes(w)) }) })).filter((x) => x.items.length)
  return (
    <Frame title={tr('사용자 가이드')} onClose={onClose} width={860} height={640} flush actions={<><MovingGuide size="sm" /><Button size="sm" onClick={() => useUi.getState().showDialog('shortcuts')}>{tr('단축키 모음')}</Button></>}>
      <div className={s.split}>
        <nav className={s.list} aria-label={tr('가이드 목차')}>
          <div className={s.search} style={{ margin: '0 0 8px' }}><Search size={14} /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('가이드에서 찾기')} aria-label={tr('가이드에서 찾기')} /></div>
          {guide.map((x) => <button key={x.id} type="button" className={s.item} aria-current={!words.length && x.id === active} onClick={() => { setQ(''); setActive(x.id) }}>{x.title}</button>)}
        </nav>
        <div className={`${s.scroll} ${s.doc}`} key={words.length ? 'search' : active}>
          {shown.map((x) => (
            <section key={x.id}>
              <h3>{x.title}</h3>
              {x.items.map((i) => <div key={i.name} className={s.docItem}><strong>{i.name}</strong><p>{rich(i.text, settings)}</p></div>)}
              {!words.length && x.id === 'history' && WHATS_NEW.map((r) => <ReleaseNotes key={r.version} r={newsOf(r)} marks />)}
            </section>
          ))}
          {!shown.length && <p className={s.muted}>{tr('찾는 내용이 없습니다.')}</p>}
        </div>
      </div>
    </Frame>
  )
}

const newsOf = (r: News): Release => ({ version: r.version, items: r.items.map(([title, detail]) => [tr(title), tr(detail)]) })
/** marks: 가이드의 표기를 읽는다. 구버전 이력의 [[링크]]는 표기가 아니라 본문이다 */
function ReleaseNotes({ r, marks }: { r: Release; marks?: boolean }): ReactElement {
  const settings = useSettings()
  return (
    <section>
      <h3>{r.version.startsWith('S-Notion') ? r.version : tr('버전 {version}', { version: r.version })}</h3>
      {r.items.map(([title, detail]) => <div key={title} className={s.docItem}><strong>{title}</strong><p>{marks ? rich(detail, settings) : detail}</p></div>)}
    </section>
  )
}
/** 예전 모양을 쓰고 있으면 새 모양을 권한다. 고르기 전에는 쓰던 모양을 바꾸지 않는다 */
function NewLook(): ReactElement | null {
  const settings = useSettings()
  const [used, setUsed] = useState(false)
  const before = useRef<Record<string, string>>({})
  const keys = Object.keys(NEW_LOOK) as (keyof typeof NEW_LOOK)[]
  if (!used && keys.every((k) => settings[k] === NEW_LOOK[k] || (k === 'theme' && settings[k]?.startsWith('Diamond')))) return null
  const set = (v: Record<string, string>, on: boolean): void => void api.settings.setMany(v).then(() => setUsed(on)).catch(toastError)
  return (
    <div className={s.look}>
      <p><strong>{used ? tr('새 모양으로 바꿨습니다') : tr('새 모양으로 바꿔 볼까요?')}</strong>{tr('설정의 ‘모양’에서 언제든 바꿀 수 있습니다.')}</p>
      {used ? <Button onClick={() => set(before.current, false)}>{tr('되돌리기')}</Button> : <Button onClick={() => { before.current = Object.fromEntries(keys.map((k) => [k, settings[k] ?? ''])); set(NEW_LOOK, true) }}>{tr('새 모양 쓰기')}</Button>}
    </div>
  )
}
export function WhatsNewDialog({ onClose }: Close): ReactElement {
  const version = usePlatformInfo()?.version
  const [old, setOld] = useState(false)
  /** 지난 이력은 한국어로만 있다. 다른 언어에서는 그렇다고 알리고, 누르면 보인다 */
  const foreign = useLang() !== 'ko'
  return (
    <Frame title={tr('새로운 기능')} onClose={onClose} width={600} height={620} footer={<><Button variant="ghost" onClick={() => useUi.getState().showDialog('guide')}>{tr('사용자 가이드')}</Button><Button variant="primary" autoFocus onClick={onClose}>{tr('확인')}</Button></>}>
      <div className={s.doc}>
        {version && <p className={s.muted}>{tr('지금 버전 {version}', { version })}</p>}
        <NewLook />
        {WHATS_NEW.map((r) => <ReleaseNotes key={r.version} r={newsOf(r)} marks />)}
        {!foreign && EARLIER.map((r) => <ReleaseNotes key={r.version} r={named(r)} marks />)}
        {!old && <Button size="sm" variant="ghost" onClick={() => setOld(true)}>{foreign ? tr('이전 버전 보기@@한국어로만 있음') : tr('이전 버전 보기')}</Button>}
        {old && <div lang="ko">{[...(foreign ? EARLIER : []), ...OLD_RELEASES].map((r) => <ReleaseNotes key={r.version} r={named(r)} marks={EARLIER.includes(r)} />)}</div>}
      </div>
    </Frame>
  )
}
