/** 찍기, 고치기, 남기기를 차례로 놓은 카드. 단계를 누르면 그 도구가 켜진다 */
import { ChevronDown, ChevronRight, Ellipsis, Film, FolderOpen, NotebookPen } from 'lucide-react'
import { type CSSProperties, Fragment, type ReactElement, type ReactNode } from 'react'
import type { ToolCommand, ToolDef } from '../../../../../shared/tools/registry'
import { api } from '../../../lib/api'
import { runCommand } from '../../../lib/shortcuts'
import { toastError } from '../../../lib/toast'
import { IconButton, Menu } from '../../../ui'
import type { Flow } from './flows'
import { begin, editClip, type Job, JOBS, MODES } from './jobs'
import { KeyChip } from './KeyChip'
import { isAlone, shortName, startOf, WAYS, waysOf, whenOf } from './model'
import { colorOf, Thumb, ToolIcon, toneOf } from './ToolIcon'
import { useDirs, useWorks } from './works'
import s from './flow.module.css'
import { named, tr } from '../../../../../shared/i18n'

type Settings = Readonly<Record<string, string>>
const go = (work: Promise<unknown>): void => void work.catch(toastError)
const run = (t: ToolDef, c: ToolCommand): void => (isAlone(t, c) ? go(begin(c.id)) : void runCommand(c.id))

export function FlowCard({ flow, tools, settings }: { flow: Flow; tools: readonly ToolDef[]; settings: Settings }): ReactElement | null {
  const of = (id: string): ToolDef | undefined => tools.find((t) => t.id === id)
  const make = of(flow.make.id)
  const edit = of(flow.edit.id)
  const here = [make, edit].filter((t) => t !== undefined)
  if (!here.length) return null
  const steps = [
    make && { id: make.id, name: tr('찍기'), body: <ToolStep tool={make} settings={settings}><Ways tool={make} /></ToolStep> },
    edit && { id: edit.id, name: tr('고치기'), body: <ToolStep tool={edit} settings={settings}><Modes tool={edit} tools={tools} /></ToolStep> },
    { id: 'keep', name: tr('남기기'), body: <Keep flow={flow} tools={here} /> }
  ].filter((x) => x !== undefined)
  const jobs = JOBS[flow.id]!.filter((j) => of(j.tool))
  return (
    <article className={s.flow} aria-label={tr(flow.name)} style={{ '--a': colorOf(here[0]!.id), '--b': colorOf(here.at(-1)!.id) } as CSSProperties}>
      <ol data-n={steps.length}>
        {steps.map((x, i) => (
          <Fragment key={x.id}>
            {i > 0 && <li className={s.join} style={toneOf(steps[i - 1]!.id)} aria-hidden="true"><i /></li>}
            <li className={s.step} data-step={x.id === 'keep' ? 'keep' : undefined} style={toneOf(x.id)}><small>{i + 1} {x.name}</small>{x.body}</li>
          </Fragment>
        ))}
      </ol>
      {jobs.length > 0 && (
        // biome-ignore lint/a11y/useSemanticElements: 적는 칸이 아니라 단추 묶음이다
        <div className={s.jobs} role="group" aria-label={tr('{name} 바로 하기', { name: tr(flow.name) })}>
          <b aria-hidden>{tr('바로 하기')}</b>
          {jobs.map((j) => (j.clip
            ? <ClipJob key={tr(j.label)} job={j} clip={j.clip} record={of('record')} />
            : <button key={tr(j.label)} type="button" style={toneOf(j.tool)} onClick={() => go(j.run!())}><j.icon size={15} aria-hidden />{tr(j.label)}</button>))}
        </div>
      )}
    </article>
  )
}
function ToolStep({ tool: t, settings, children }: { tool: ToolDef; settings: Settings; children: ReactNode }): ReactElement {
  return (
    <>
      <span className={s.icon} aria-hidden><ToolIcon id={t.id} size={44} /></span>
      <h2><button type="button" title={tr(t.note)} onClick={() => run(t, startOf(t))}>{tr(t.name)}</button></h2>
      <KeyChip tool={t} settings={settings} />
      <div className={s.body}>{children}</div>
    </>
  )
}
/** 찍는 다른 방법 */
function Ways({ tool: t }: { tool: ToolDef }): ReactElement {
  const ways = waysOf(t)
  return (
    // biome-ignore lint/a11y/useSemanticElements: 적는 칸이 아니라 단추 묶음이다
    <div className={s.ways} role="group" aria-label={tr('{name}의 다른 방법', { name: tr(t.name) })}>
      {ways.slice(0, WAYS).map((c) => <button key={c.id} type="button" aria-label={tr(c.name)} onClick={() => run(t, c)}>{shortName(t, c)}</button>)}
      {ways.length > WAYS && (
        <Menu
          align="start" trigger={<IconButton icon={Ellipsis} size="sm" label={tr('{name} 더 보기', { name: tr(t.name) })} />}
          items={named(ways.slice(WAYS).map((c) => ({ label: c.name, onSelect: () => run(t, c) })))}
        />
      )}
    </div>
  )
}
function Modes({ tool, tools }: { tool: ToolDef; tools: readonly ToolDef[] }): ReactNode {
  return MODES[tool.id]?.filter((m) => tools.some((t) => t.id === m.tool)).map((m) => (
    <button key={tr(m.label)} type="button" className={s.mode} title={tr(m.title)} onClick={() => go(m.run())}>
      <m.icon size={15} aria-hidden /><b>{tr(m.label)}</b><span>{tr(m.note)}</span><ChevronRight size={14} aria-hidden />
    </button>
  ))
}
/** 저장하는 폴더가 도구마다 다르면 어느 것을 열지 고르게 한다 */
function Keep({ flow, tools }: { flow: Flow; tools: readonly ToolDef[] }): ReactElement {
  const dirs = useDirs()
  const open = (id: string) => (): void => go(api.works.openDir(id))
  const label = tr('{folder} 폴더 열기', { folder: tr(flow.folder) })
  const own = tools.filter((t, i) => dirs?.[t.id] && tools.findIndex((x) => dirs[x.id] === dirs[t.id]) === i)
  const where = own.map((t) => dirs![t.id]).join('\n')
  const button = (menu: boolean): ReactElement => (
    <button type="button" className={s.folder} title={where && tr('{where}\n설정의 ‘도구’에서 바꿉니다', { where })} onClick={menu ? undefined : open(own[0]?.id ?? tools[0]!.id)}>
      <FolderOpen size={15} aria-hidden /><span>{label}</span>{menu && <ChevronDown size={13} aria-hidden />}
    </button>
  )
  return (
    <>
      <span className={s.last} aria-hidden><NotebookPen size={22} strokeWidth={1.75} /></span>
      <h2>{tr('기록이나 파일로')}</h2>
      <div className={s.body}>
        <p>{tr(flow.keep)}</p>
        {own.length > 1
          ? <Menu align="start" trigger={button(true)} items={named(own.map((t) => ({ label: t.name, picture: <ToolIcon id={t.id} size={20} />, onSelect: open(t.id) })))} />
          : button(false)}
      </div>
    </>
  )
}
/** 있는 녹화에 하는 일. 어느 녹화인지 고르면 편집 창이 열리고 그 일이 바로 시작된다 */
const CLIPS = 2
function ClipJob({ job, clip, record }: { job: Job; clip: NonNullable<Job['clip']>; record: ToolDef | undefined }): ReactElement {
  const clips = useWorks().data?.filter((w) => w.tool === 'record' && !w.lost && !w.entry).slice(0, CLIPS) ?? []
  return (
    <Menu
      align="start"
      trigger={<button type="button" style={toneOf(job.tool)}><job.icon size={15} aria-hidden />{tr(job.label)}<ChevronDown size={13} aria-hidden /></button>}
      items={[
        { heading: tr(clip.ask) },
        ...clips.map((w) => ({ label: w.title, picture: <Thumb w={w} small />, note: whenOf(w.at), onSelect: () => go(editClip(w, clip.job)) })),
        ...(clips.length ? [{ separator: true as const }] : []),
        { label: tr('파일 고르기…'), icon: Film, onSelect: () => go(api.works.pick(job.tool, clip.job)) },
        ...(record ? [{ label: tr('새로 녹화하기'), picture: <ToolIcon id="record" size={16} />, onSelect: () => run(record, startOf(record)) }] : [])
      ]}
    />
  )
}
