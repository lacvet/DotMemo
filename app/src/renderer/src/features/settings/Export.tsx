/** 내보내기. 기록 하나, 고른 여러 건, 프로젝트, 전체를 같은 화면에서 처리한다 */
import { type Msg, named, same, tr, trLater } from '../../../../shared/i18n'
import { useQuery } from '@tanstack/react-query'
import { useState, type ReactElement } from 'react'
import { OUT_APPS, type OutApp } from '../../../../shared/notes-out'
import { api, type ExportFormat } from '../../lib/api'
import { useEntry, useProjects, useSettings } from '../../lib/queries'
import { fileSize } from '../../lib/format'
import { currentEntryId } from '../../lib/store'
import { toast } from '../../lib/toast'
import { Button, Select, Switch } from '../../ui'
import { flushEditors } from '../editor'
import { openCompanyForm } from '../forms'
import { checkEntries } from '../privacy'
import { Frame, ProgressBar, Segmented, useBusy, useProgress, type Close } from './parts'
import s from './settings.module.css'

const FORMATS: readonly { value: ExportFormat; label: Msg }[] = [
  { value: 'md', label: same('Markdown') }, { value: 'pdf', label: same('PDF') }, { value: 'docx', label: same('Word') }, { value: 'html', label: same('HTML') }, { value: 'png', label: same('PNG') }, { value: 'txt', label: trLater('텍스트@@형식') }
]
const STYLES = [{ value: 'default', label: trLater('기본') }, { value: 'minimal', label: trLater('미니멀') }, { value: 'technical', label: trLater('기술 문서') }, { value: 'dark', label: trLater('다크') }]
/** 다른 앱에서 여는 방법. 저장한 뒤에 알린다 */
const APPS: Record<OutApp, { label: Msg; how: Msg }> = {
  obsidian: { label: same('Obsidian'), how: trLater('폴더로 저장합니다. Obsidian의 보관함 고르기에서 ‘폴더를 보관함으로 열기’로 그 폴더를 엽니다.') },
  notion: { label: same('Notion'), how: trLater('ZIP으로 저장합니다. Notion의 설정에 있는 ‘가져오기’에서 그 ZIP을 고릅니다.') },
  logseq: { label: same('Logseq'), how: trLater('폴더로 저장합니다. Logseq의 ‘그래프 추가’에서 그 폴더를 고릅니다.') },
  joplin: { label: same('Joplin'), how: trLater('폴더로 저장합니다. Joplin의 ‘파일 → 가져오기’에서 ‘Markdown + Front Matter(폴더)’로 그 폴더를 고릅니다.') },
  evernote: { label: same('Evernote'), how: trLater('ENEX 파일로 저장합니다. Evernote의 ‘파일 → 가져오기’에서 고릅니다. ENEX를 읽는 다른 앱에서도 열 수 있습니다.') }
}
const STYLED: ExportFormat[] = ['pdf', 'html', 'png']

/** 부르는 곳마다 다른 인자 모양을 id 목록으로 맞춘다 */
/** 받아쓴 글이 있으면 함께 센다 */
function voiceNote(x: { n: number; t: number; size: string }, on: boolean): string {
  if (x.t) return on ? tr('녹음 {n}개와 받아쓴 글 {t}개({size})를 그대로 넣습니다. 받는 사람이 대화를 모두 듣고 읽을 수 있습니다.', x) : tr('녹음 {n}개와 받아쓴 글 {t}개({size})를 넣지 않습니다. 대화가 든 파일이라 따로 고릅니다.', x)
  return on ? tr('녹음 {n}개({size})를 녹음한 그대로 넣습니다. 받는 사람이 대화를 모두 들을 수 있습니다.', x) : tr('녹음 {n}개({size})를 넣지 않습니다. 대화가 든 파일이라 따로 고릅니다.', x)
}

export function exportIds(arg: unknown): string[] | null {
  const v = typeof arg === 'object' && arg !== null && 'entryIds' in arg ? (arg as { entryIds: unknown }).entryIds : arg
  if (typeof v === 'string' && v) return [v]
  return Array.isArray(v) && v.length ? v.filter((x): x is string => typeof x === 'string') : null
}

export function ExportDialog({ onClose, arg }: Close & { arg: unknown }): ReactElement {
  const settings = useSettings()
  const { data: projects } = useProjects()
  const [given] = useState(() => exportIds(arg) ?? (currentEntryId() ? [currentEntryId()!] : null))
  const [scope, setScope] = useState(given ? 'given' : 'all')
  const [kind, setKind] = useState<ExportFormat | 'app'>('md')
  const [app, setApp] = useState<OutApp>('obsidian')
  const format: ExportFormat | null = kind === 'app' ? null : kind
  const [style, setStyle] = useState(STYLES.some((x) => x.value === settings['export_style_id']) ? settings['export_style_id']! : 'default')
  const [merge, setMerge] = useState(false)
  const [frontMatter, setFrontMatter] = useState(false)
  const [files, setFiles] = useState(true)
  const [voices, setVoices] = useState(false)
  const [byProject, setByProject] = useState(true)
  const [busy, run] = useBusy()
  const progress = useProgress(busy)
  const one = useEntry(given?.length === 1 ? given[0] : null).data
  const { data: ids } = useQuery({
    queryKey: ['entries', 'export', scope],
    queryFn: async () => (scope === 'given' ? given! : (await api.entries.list({ archived: 'include', ...(scope === 'all' ? {} : { projectId: scope, includeSubprojects: true }) })).map((e) => e.id))
  })
  const { data: heard } = useQuery({ queryKey: ['attachments', 'voice', 'size', ids], enabled: !!ids?.length, queryFn: () => api.entries.voiceSize(ids!) })
  const sounds = { n: heard?.count ?? 0, t: heard?.texts ?? 0, size: fileSize((heard?.bytes ?? 0) + (heard?.textBytes ?? 0)) }
  const many = (ids?.length ?? 0) > 1
  const styled = !!format && STYLED.includes(format)

  const start = (): Promise<void> =>
    run(async () => {
      await flushEditors()
      const mask = await checkEntries(ids!)
      if (!mask) return
      const paths = await api.exporter.run({
        ...(kind === 'app' && { app }), mask, entryIds: ids!, format: format ?? 'md', merge: many && merge && !!format, includeFrontMatter: format === 'md' && frontMatter, includeAttachments: format === 'md' && files, includeVoices: voices,
        folderByProject: many && !merge && byProject, styleId: styled ? style : undefined
      })
      if (!paths) return
      if (styled) await api.settings.set('export_style_id', style)
      const at = paths[0]
      toast(many && !(merge && format) ? tr('기록 {n}개를 내보냈습니다.', { n: ids!.length }) : tr('내보냈습니다.'), at ? { label: tr('폴더 열기'), run: () => void api.app.showInFolder(at) } : undefined)
      onClose()
    })
  const toggle = (label: string, desc: string | null, on: boolean, set: (v: boolean) => void): ReactElement => (
    <div className={s.row} key={label}>
      <div className={s.rowText}><strong>{label}</strong>{desc && <span>{desc}</span>}</div>
      <div className={s.rowControl}><Switch label={label} checked={on} onChange={set} /></div>
    </div>
  )
  return (
    <Frame
      title={tr('내보내기')}
      onClose={onClose}
      width={560}
      footer={<><span className={s.muted}>{ids ? (ids.length ? tr('기록 {n}개', { n: ids.length }) : tr('내보낼 기록이 없습니다')) : ''}</span><Button onClick={onClose}>{tr('취소')}</Button><Button variant="primary" disabled={busy || !ids?.length} onClick={() => void start()}>{busy ? tr('내보내는 중…') : tr('내보내기…')}</Button></>}
    >
      <div className={s.row}>
        <div className={s.rowText}><strong>{tr('대상')}</strong></div>
        <div className={s.rowControl}>
          <Select
            label={tr('내보낼 대상')}
            value={scope}
            onChange={setScope}
            options={[
              ...(given ? [{ value: 'given', label: given.length > 1 ? tr('고른 기록 {n}개', { n: given.length }) : one?.title || tr('지금 기록') }] : []),
              { value: 'all', label: tr('모든 기록') },
              ...(projects ?? []).map((p) => ({ value: p.id, label: p.name, color: p.color }))
            ]}
          />
        </div>
      </div>
      <div className={s.row} data-block="true">
        <div className={s.rowText}><strong>{tr('형식')}</strong></div>
        <div><Segmented label={tr('형식')} value={kind} options={[...named(FORMATS), { value: 'app' as const, label: tr('다른 앱') }]} onChange={setKind} /></div>
      </div>
      {format === 'docx' && ids?.length === 1 && (
        <div className={s.row}>
          <div className={s.rowText}><strong>{tr('회사 양식')}</strong><span>{tr('우리 회사 Word 양식의 빈칸에 이 기록을 채워 저장합니다.')}</span></div>
          <div className={s.rowControl}><Button onClick={() => { onClose(); openCompanyForm({ entryId: ids[0]! }) }}>{tr('양식에 채우기…')}</Button></div>
        </div>
      )}
      {!format && (
        <div className={s.row}>
          <div className={s.rowText}><strong>{tr('열 앱')}</strong><span>{tr(APPS[app].how)}</span></div>
          <div className={s.rowControl}><Select label={tr('열 앱')} value={app} options={OUT_APPS.map((value) => ({ value, label: tr(APPS[value].label) }))} onChange={(v) => setApp(v as OutApp)} /></div>
        </div>
      )}
      {!format && <p className={s.muted} style={{ paddingTop: 8 }}>{tr('링크, 첨부, 할 일의 기한, 콜아웃을 그 앱이 읽는 모양으로 바꿉니다. 이 앱의 기록은 바뀌지 않습니다.')}</p>}
      {styled && <div className={s.row}><div className={s.rowText}><strong>{tr('문서 모양')}</strong></div><div className={s.rowControl}><Select label={tr('문서 모양')} value={style} options={named(STYLES)} onChange={setStyle} /></div></div>}
      {format === 'md' && toggle(tr('첨부 파일 포함'), null, files, setFiles)}
      {(format === 'md' ? files : !format) && !!(sounds.n + sounds.t) && toggle(
        sounds.t ? tr('회의 녹음과 받아쓴 글 넣기') : tr('회의 녹음 넣기'), voiceNote(sounds, voices), voices, setVoices
      )}
      {format === 'md' && toggle(tr('속성 넣기'), tr('날짜, 프로젝트, 태그, 상태를 파일 맨 위에 YAML로 적습니다.'), frontMatter, setFrontMatter)}
      {many && format && toggle(tr('파일 하나로 합치기'), null, merge, setMerge)}
      {many && format && !merge && toggle(tr('프로젝트별 폴더로 나누기'), null, byProject, setByProject)}
      {busy && <div style={{ paddingTop: 12 }}><ProgressBar progress={progress} label={tr('내보내는 중')} /></div>}
    </Frame>
  )
}
