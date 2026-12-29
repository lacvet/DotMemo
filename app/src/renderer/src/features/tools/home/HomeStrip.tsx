/** 오늘 화면의 날짜 아래에 놓인 도구 띠: 찍고 고치는 두 흐름과, 마지막에 하던 것 */
import { Component, Ellipsis, EyeOff, Keyboard } from 'lucide-react'
import { type CSSProperties, Fragment, type ReactElement } from 'react'
import { isOff, type ToolDef, TOOLS } from '../../../../../shared/tools/registry'
import type { WorkItem } from '../../../../../shared/tools/works'
import { api } from '../../../lib/api'
import { useCompany, useSettings } from '../../../lib/queries'
import { formatShortcut, runCommand } from '../../../lib/shortcuts'
import { useUi } from '../../../lib/store'
import { toast, toastError } from '../../../lib/toast'
import { IconButton, Menu } from '../../../ui'
import { FLOWS, madeOf } from './flows'
import { keyOf, startOf, whenOf } from './model'
import { colorOf, Thumb, ToolIcon, toneOf } from './ToolIcon'
import { useLater, useWorks } from './works'
import s from './strip.module.css'
import { tr } from '../../../../../shared/i18n'

/** 큰 것 하나와 옆에 작은 그림 둘 */
const SHOWN = 3
const openWork = (w: WorkItem): void => void api.works.open(w.id).catch(toastError)
const show = (on: boolean): Promise<void> => api.settings.set('v5_home_tools', String(on))
const hide = (): void => void show(false)
  .then(() => toast(tr('오늘 화면에서 숨겼습니다. 설정의 ‘도구’에서 다시 켭니다.'), { label: tr('실행 취소'), run: () => void show(true).catch(toastError) })).catch(toastError)

export function HomeStrip({ tools = TOOLS }: { /** 시험에서 다른 표를 준다 */ tools?: readonly ToolDef[] }): ReactElement | null {
  const settings = useSettings()
  const company = useCompany()
  const list = tools.filter((t) => !isOff(t, company?.off))
  if (settings['v5_home_tools'] !== 'true' || !list.length) return null
  return (
    <section className={s.strip} aria-label={tr('도구')}>
      {/* 회사가 끈 도구를 보였다가 지우지 않게, 정책을 읽을 때까지 자리만 잡아 둔다 */}
      {company && (
        <>
          {FLOWS.map((f) => <Pair key={f.id} name={tr(f.name)} spots={[f.make, f.edit].flatMap((x) => { const tool = list.find((t) => t.id === x.id); return tool ? [{ tool, short: tr(x.short) }] : [] })} settings={settings} />)}
          <GoOn />
        </>
      )}
    </section>
  )
}
function Pair({ name, spots, settings }: { name: string; spots: readonly { tool: ToolDef; short: string }[]; settings: Record<string, string> }): ReactElement | null {
  if (!spots.length) return null
  return (
    // biome-ignore lint/a11y/useSemanticElements: 적는 칸이 아니라 단추 묶음이다
    <div className={s.pair} role="group" aria-label={name} style={{ '--a': colorOf(spots[0]!.tool.id), '--b': colorOf(spots.at(-1)!.tool.id) } as CSSProperties}>
      {spots.map(({ tool: t, short }, i) => {
        const key = keyOf(t, settings)
        return (
          <Fragment key={t.id}>
            {i > 0 && <i aria-hidden />}
            <button type="button" aria-label={tr(t.name)} title={tr(t.note)} style={toneOf(t.id)} onClick={() => runCommand(startOf(t).id)}>
              <ToolIcon id={t.id} size={28} /><span>{short}</span>{key && <kbd aria-hidden>{formatShortcut(key)}</kbd>}
            </button>
          </Fragment>
        )
      })}
    </div>
  )
}
/** 이어서 고치기. 그림과 목록은 첫 화면을 그린 뒤에 읽는다 */
function GoOn(): ReactElement {
  const { data } = useWorks(useLater())
  const [last, ...rest] = (data ?? []).filter((w) => !w.lost).slice(0, SHOWN)
  return (
    // biome-ignore lint/a11y/useSemanticElements: 적는 칸이 아니라 단추 묶음이다
    <div className={s.go} role="group" aria-label={tr('이어서 고치기')}>
      {last && (
        <button type="button" className={s.last} aria-label={tr('이어서 고치기: {title}', { title: last.title })} title={last.title} onClick={() => openWork(last)}>
          <Thumb w={last} />
          <span><small className="truncate">{tr('이어서 고치기')}</small><strong className="truncate">{madeOf(last.tool)} · {whenOf(last.at)}</strong></span>
        </button>
      )}
      {data && !last && <p>{tr('찍거나 녹화한 것이 여기에 모입니다')}</p>}
      <span className={s.rest}>
        {rest.map((w) => (
          <button key={w.id} type="button" aria-label={tr('이어서 고치기: {title}', { title: w.title })} title={`${w.title} · ${whenOf(w.at)}`} onClick={() => openWork(w)}><Thumb w={w} /></button>
        ))}
      </span>
      <Menu
        align="end" trigger={<IconButton icon={Ellipsis} label={tr('도구 띠 더 보기')} />}
        items={[
          { label: tr('도구 모두 보기'), icon: Component, onSelect: () => useUi.getState().open({ type: 'tools' }) },
          { label: tr('단축키 정하기'), icon: Keyboard, onSelect: () => useUi.getState().showDialog('settings', 'tools') },
          { separator: true },
          { label: tr('오늘 화면에서 숨기기'), icon: EyeOff, onSelect: hide }
        ]}
      />
    </div>
  )
}
