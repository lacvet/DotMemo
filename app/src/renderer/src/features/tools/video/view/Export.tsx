/** 내보내기 판. 만드는 동안에도 닫고 계속 고칠 수 있다 */
import { Captions, Check, CircleAlert, FolderOpen, ImageDown, ListTodo, NotebookText, Paperclip, Save, TriangleAlert } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { CaptionFile } from '../../../../../../shared/tools/captions'
import type { Made } from '../../../../../../shared/tools/video'
import { api } from '../../../../lib/api'
import { fileSize } from '../../../../lib/format'
import { toastError } from '../../../../lib/toast'
import { Button, Gem, Segmented } from '../../../../ui'
import { PlaceForm, TaskForm } from '../../common/AttachForms'
import { differs } from '../engine/draw/turns'
import { sizeOf } from '../engine/size'
import { captionsOf } from '../project/edits'
import { blanksIn } from '../project/fresh'
import { isCover, longOf, mainClips, type Project } from '../project/model'
import { spoken } from '../project/time'
import { isStyled } from '../project/styles'
import { saveCaptions } from '../state/captions'
import { lostFonts } from '../state/fonts'
import { doneMaking, guess, make, putInto, saveShot, sizesFor, stopMaking } from '../state/make'
import { type Making, useProject, useVideo } from '../state/store'
import s from './export.module.css'
import { named, sentences, tr, trLater } from '../../../../../../shared/i18n'

/** 이보다 이르면 남은 시간을 어림하지 않는다 (ms) */
const EARLY = 1500

export function Export(): ReactElement {
  const making = useVideo((x) => x.making)
  if (!making) return <Choose />
  if (making.step === 'going') return <Going m={making} />
  return making.made ? <Done m={making} made={making.made} /> : <Failed m={making} />
}
const KINDS = [{ value: 'movie', label: trLater('영상') }, { value: 'shot', label: trLater('지금 장면') }, { value: 'words', label: trLater('자막') }] as const
const WORDS = [{ value: 'srt', label: 'SRT' }, { value: 'vtt', label: 'VTT' }] as const

function Choose(): ReactElement {
  const p = useProject()
  const first = useVideo((x) => x.first)
  const sizes = sizesFor(p)
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('movie')
  const [lines, setLines] = useState(sizes[0]!.lines)
  const long = longOf(p)
  const { w, h } = sizeOf(p, lines)
  const blanks = blanksIn(p)
  const soft = p.tracks.some((t) => t.clips.some((c) => c.kind === 'blur' || c.kind === 'mosaic'))
  const gpu = useVideo((x) => x.screen.painter !== '2d')
  const other = mainClips(p).slice(1).filter((c) => c.enter && differs(c.enter.kind, gpu)).length
  const lost = lostFonts(p)
  const bared = p.tracks.filter((t) => t.off).flatMap((t) => t.clips.filter(isCover)).length
  const close = (): void => useVideo.setState({ out: false })
  const file = <Button key="file" variant={first === 'file' ? 'primary' : 'default'} icon={Save} autoFocus={first === 'file'} onClick={() => void make(lines, 'file')}>{tr('파일로 만들기')}</Button>
  const note = <Button key="note" variant={first === 'file' ? 'default' : 'primary'} icon={Paperclip} autoFocus={first !== 'file'} onClick={() => void make(lines, 'journal')}>{tr('만들어 오늘 일지에 붙이기')}</Button>
  return (
    <div className={s.out}>
      <h3>{tr('내보내기')}</h3>
      <Segmented label={tr('무엇을')} value={kind} options={named(KINDS)} onChange={setKind} />
      {kind === 'words' && <Words p={p} close={close} />}
      {kind === 'shot' && (
        <>
          <p className={s.about}>{tr('지금 보이는 장면을 {w} × {h} 그림(PNG)으로 저장합니다. 가린 자리는 가려진 채로 담깁니다.', { w: p.w, h: p.h })}</p>
          <div className={s.does}><Button variant="primary" icon={ImageDown} onClick={() => { close(); void saveShot() }}>{tr('그림으로 저장')}</Button></div>
        </>
      )}
      {kind === 'movie' && (
        <>
          <div className={s.line}>
            <span>{tr('크기')}</span>
            <Segmented label={tr('크기')} value={String(lines)} options={sizes.map((x) => ({ value: String(x.lines), label: x.label }))} onChange={(v) => setLines(Number(v))} />
          </div>
          <p className={s.about}>{tr('MP4 · {w} × {h} · {spoken} · 많아야 {fileSize}쯤', { w, h, spoken: spoken(long), fileSize: fileSize(guess(long, lines)) })}</p>
          {bared > 0 && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('꺼 둔 줄에 가리기가 {bared}개 있습니다. 그대로 만들면 숨긴 내용이 보입니다.', { bared })}</p>}
          {other > 0 && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('그래픽 카드를 쓸 수 없어 전환 {other}개가 ‘서서히’로 나옵니다.', { other })}</p>}
          {lost.length > 0 && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('이 PC에 없는 글꼴({lost})은 기본 글씨체로 나옵니다.', { lost: lost.join(', ') })}</p>}
          {blanks > 0 && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('아직 고쳐 쓰지 않은 글이 {blanks}개 있습니다.', { blanks })}</p>}
          {soft && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('흐림이나 모자이크로 가린 글자는 되살릴 수 있습니다. 꼭 숨길 것은 단색으로 가리세요.')}</p>}
          <div className={s.does}>{first === 'file' ? [file, note] : [note, file]}<Button key="ask" variant="ghost" size="sm" onClick={() => void make(lines, 'ask')}>{tr('다른 이름으로 저장')}</Button></div>
        </>
      )}
    </div>
  )
}
/** 자막만 따로 쓰는 파일. 만든 영상에는 자막이 그려져 있다 */
function Words({ p, close }: { p: Project; close: () => void }): ReactElement {
  const [as, setAs] = useState<CaptionFile>('srt')
  const n = captionsOf(p).length
  if (!n) return <p className={s.about}>{tr('넣은 자막이 없습니다. 자막 파일이 있으면 창에 끌어다 놓거나 위의 이름을 눌러 가져올 수 있습니다.')}</p>
  return (
    <>
      <div className={s.line}><span>{tr('파일 형식')}</span><Segmented label={tr('파일 형식')} value={as} options={WORDS} onChange={setAs} /></div>
      <p className={s.about}>{sentences(tr('자막 {n}개의 글과 시각만 저장합니다.', { n }), as === 'srt' ? tr('SRT는 동영상 재생기와 다른 편집기에서 두루 읽습니다.') : tr('VTT는 웹 페이지의 영상에 붙일 때 씁니다.'), tr('영상으로 만들 때는 자막이 그림에 함께 들어갑니다.'))}</p>
      {isStyled(p, 'caption') && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('글씨체, 색, 자리, 나타나는 모습은 자막 파일에 담기지 않습니다. 모양까지 남기려면 영상으로 만드세요.')}</p>}
      <div className={s.does}><Button variant="primary" icon={Captions} onClick={() => { close(); void saveCaptions(as) }}>{tr('자막 저장')}</Button></div>
    </>
  )
}
function Glimpse({ image }: { image: ImageBitmap | null }): ReactElement {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current
    if (!c || !image?.width) return
    Object.assign(c, { width: image.width, height: image.height })
    c.getContext('2d')!.drawImage(image, 0, 0)
  }, [image])
  return <canvas ref={cv} className={s.glimpse} aria-hidden />
}
function Going({ m }: { m: Making }): ReactElement {
  const k = m.done / Math.max(1, m.all)
  const past = Date.now() - m.since
  const left = past > EARLY && k > 0.02 ? Math.ceil((past / k) * (1 - k) / 1000) : null
  return (
    <div className={s.out}>
      <h3>{tr('만드는 중')}</h3>
      <Glimpse image={m.glimpse} />
      <div className={s.track} role="progressbar" aria-label={tr('영상을 만드는 중')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(k * 100)}><i style={{ scale: `${k} 1` }} /></div>
      <div className={s.line}>
        <span className={s.num}>{Math.floor(k * 100)}%{left !== null && ` · ${left < 60 ? tr('{n}초쯤 남음', { n: left }) : tr('{n}분쯤 남음', { n: Math.ceil(left / 60) })}`}</span>
        <Button autoFocus onClick={() => void stopMaking()}>{tr('그만두기')}</Button>
      </div>
      <p className={s.about}>{tr('이 판을 닫아도 계속 만듭니다. 지금부터 고친 것은 들어가지 않습니다.')}</p>
    </div>
  )
}
function Done({ m: { put: got, mute }, made }: { m: Making; made: Made }): ReactElement {
  const first = useVideo((x) => x.first)
  const [asking, setAsking] = useState<'task' | 'entry' | null>(null)
  const [busy, setBusy] = useState(false)
  const back = (): void => setAsking(null)
  const put = async (to: Parameters<typeof putInto>[0]): Promise<void> => {
    setBusy(true)
    await putInto(to)
    setBusy(false)
    back()
  }
  if (asking === 'task') return <TaskForm busy={busy} onDone={(text) => void put({ type: 'task', text })} onCancel={back} />
  if (asking === 'entry') return <PlaceForm find={api.video.places} onDone={(id) => void put({ type: 'entry', id })} onCancel={back} />
  const show = <Button key="show" variant={first === 'file' ? 'primary' : 'default'} icon={FolderOpen} autoFocus={first === 'file'} onClick={() => void api.video.show(made.id).catch(toastError)}>{tr('폴더에서 보기')}</Button>
  const note = <Button key="note" variant={first === 'file' ? 'default' : 'primary'} icon={Paperclip} disabled={busy} autoFocus={first !== 'file'} onClick={() => void put({ type: 'journal' })}>{tr('오늘 일지에 붙이기')}</Button>
  return (
    <div className={s.out}>
      <div className={s.done} role="status">
        <Gem icon={Check} tone="good" />
        <div>
          <h3>{got ? tr('기록에 붙였습니다') : tr('다 만들었습니다')}</h3>
          <p title={made.file}>{got ? got.place.title || tr('제목 없음') : made.file}</p>
          <small>{got ? (got.linked ? tr('영상이 커서 첨부하지 않고 링크로 넣었습니다.') : tr('첨부로 넣었습니다.')) : tr('‘{folder}’ 폴더', { folder: made.folder })}</small>
        </div>
      </div>
      {mute && <p className={s.warn}><TriangleAlert size={15} aria-hidden />{tr('이 컴퓨터에서 소리를 넣을 수 없어 소리 없이 만들었습니다.')}</p>}
      <div className={s.does}>
        {got
          ? <Button variant="primary" autoFocus onClick={() => void api.video.openEntry(got.place.id).catch(toastError)}>{tr('기록 열기')}</Button>
          : (
            <>
              {first === 'file' ? [show, note] : [note, show]}
              <Button size="sm" variant="ghost" icon={NotebookText} onClick={() => setAsking('entry')}>{tr('다른 기록에')}</Button>
              <Button size="sm" variant="ghost" icon={ListTodo} onClick={() => setAsking('task')}>{tr('할 일로')}</Button>
            </>
          )}
        <Button size="sm" variant="ghost" onClick={doneMaking}>{tr('다시 만들기')}</Button>
      </div>
    </div>
  )
}
const Failed = ({ m }: { m: Making }): ReactElement => (
  <div className={s.out}>
    <div className={s.done} role="alert">
      <Gem icon={CircleAlert} tone="bad" />
      <div><h3>{tr('만들지 못했습니다')}</h3><p className={s.why}>{m.why}</p><small>{tr('만들던 파일은 남지 않았습니다.')}</small></div>
    </div>
    <div className={s.does}><Button variant="primary" autoFocus onClick={doneMaking}>{tr('돌아가기')}</Button></div>
  </div>
)
