/** 기록 안의 그림에 주석 달기. 가리거나 잘라 내면 원래 그림을 남기지 않는 것이 기본이다 */
import { Images } from 'lucide-react'
import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ImageForEdit } from '../../../../../../shared/types'
import { api } from '../../../../lib/api'
import { toast, toastError } from '../../../../lib/toast'
import { Button, confirm, Dialog, Switch } from '../../../../ui'
import type { AnnotateRequest } from '../../annotate'
import { formatOf, pictureCanvas, toBytes } from '../picture'
import { Annotator, type AnnotatorHandle } from './Annotator'
import { blurs, hides } from './burn'
import type { Work } from './flatten'
import { leftNote } from './left'
import { blank, type Doc, hasLook } from './model'
import { pack, unpack } from './pack'
import { envOf } from './paint'
import { split } from './split'
import s from './annotate.module.css'
import { tr } from '../../../../../../shared/i18n'
import { annotatedMark } from '../../../../../../shared/file-marks'

interface Opened extends ImageForEdit {
  work: Work
  /** 앞서 단 주석을 이어서 고친다 */
  again: boolean
  /** 이 창이 모르는 레이어가 있다. 그림 편집에서 만든 것이다 */
  deep: boolean
}
async function open({ dest, entryId }: AnnotateRequest): Promise<Opened> {
  const image = await api.attachments.image(dest, entryId)
  const old = image.layers && (await unpack(image.layers))
  if (old) return { ...image, work: old, again: true, deep: false }
  const source = await pictureCanvas(image.bytes)
  return { ...image, work: { source, bytes: image.bytes, doc: blank(source.width) }, again: false, deep: !!image.layers }
}
async function warning(image: ImageForEdit, blurred: boolean): Promise<string> {
  const [backup, sync] = await Promise.all([api.backup.status(), api.sync.state()])
  return leftNote({ shared: image.shared, same: image.same, blurs: blurred, backup: !!backup.lastAt, sync })
}
interface Now {
  hidden: boolean
  blurred: boolean
  keep: boolean
  /** 저장하면 지워지는 숨긴 레이어의 수 */
  lost: number
}
function noteOf({ hidden, blurred, keep, lost }: Now, image: Opened | null): string {
  if (!hidden && image?.again) return `${tr('이 그림을 고쳐 저장합니다.')}${image.shared ? tr(' 함께 쓰는 다른 기록에서도 바뀝니다.') : tr(' 레이어는 다음에도 고칠 수 있습니다.')}`
  if (!hidden && image?.deep) return tr('그림 편집에서 만든 레이어가 있습니다. 이어서 고치려면 그림 편집에서 여세요. 여기서 저장하면 새 그림으로 넣습니다.')
  if (!hidden) return tr('새 그림으로 넣습니다. 원래 그림은 첨부에 남습니다.')
  const gone = lost ? tr(' 가린 내용이 들어 있는 숨긴 레이어 {lost}개도 지웁니다.', { lost }) : ''
  if (keep) return tr('가린 그림을 새로 넣습니다. 원래 그림은 첨부에 남습니다.{gone}', { gone })
  return `${blurred ? tr('모자이크한 글자는 맞혀 볼 수 있습니다. 원래 그림은 지웁니다.') : tr('가린 곳은 되돌릴 수 없고, 원래 그림은 지웁니다.')}${gone}`
}

export function ImageDialog(p: AnnotateRequest & { onDoc(doc: Doc): void }): ReactElement {
  const { dest, entryId, doc: first, onDoc, edit, done } = p
  const [image, setImage] = useState<Opened | null>(null)
  const [doc, setDoc] = useState<Doc | null>(first ?? null)
  const [keep, setKeep] = useState(false)
  const [busy, setBusy] = useState(false)
  const board = useRef<AnnotatorHandle>(null)
  const start = useRef(p)
  start.current = p
  // biome-ignore lint/correctness/useExhaustiveDependencies: 그림이 바뀔 때만 다시 연다. 나머지는 열 때의 것을 쓴다
  useEffect(() => {
    let off = false
    open(start.current).then((x) => { if (!off) setImage(x) }, (e: unknown) => {
      toastError(e)
      if (!off) start.current.done(null)
    })
    return () => { off = true }
  }, [dest, entryId])
  // 도중에 앱이 잠겼다 풀렸으면 달던 주석에서 이어 간다
  const work = useMemo(() => image && { ...image.work, doc: first ?? image.work.doc }, [image, first])
  const changed = !!doc && !!image && doc !== image.work.doc
  const now = useMemo((): Now => {
    if (!doc || !image) return { hidden: false, blurred: false, keep, lost: 0 }
    const { width, height } = image.work.source
    const hidden = hides(doc, width, height)
    const lost = hidden ? split(doc, width, height, envOf(doc.unit)).lost.filter((l) => l.hidden).length : 0
    return { hidden, blurred: blurs(doc, width, height), keep, lost }
  }, [doc, image, keep])
  const change = useCallback((d: Doc): void => {
    setDoc(d)
    onDoc(d)
  }, [onDoc])

  const save = async (): Promise<void> => {
    if (!image || !board.current || board.current.drawing()) return
    const drawn = board.current.draw()
    const format = formatOf(image.fileName)
    if (!format) throw new Error(tr('이 형식의 그림에는 주석을 달 수 없습니다.'))
    if (drawn.hides && !keep) {
      const message = await warning(image, now.blurred)
      if (!(await confirm({ title: tr('원래 그림을 지울까요?'), message, confirmLabel: tr('지우고 저장'), danger: true }))) return
    }
    const [bytes, layers] = await Promise.all([toBytes(drawn.canvas, format), pack(drawn.rest, format)])
    if (keep && drawn.hides ? false : drawn.hides || image.again) {
      await api.attachments.replaceImage(dest, entryId, bytes, image.stamp, layers)
      toast(drawn.hides && image.same.length ? tr('그림을 바꿨습니다. 가리지 않은 같은 그림이 앱에 더 있습니다.') : tr('그림을 바꿨습니다.'))
      return done('replaced')
    }
    const a = await api.attachments.addBytes(entryId, bytes, image.fileName.replace(/(\.[^.]+)$/, `${annotatedMark()}$1`), format, layers)
    done({ ref: a.ref })
  }
  /** 달던 것을 가리지 않은 채로 넘긴다. 가린 곳은 그쪽에서 저장할 때 지운다 */
  const move = async (): Promise<void> => {
    if (!image || !board.current || board.current.drawing()) return
    if (!changed) await edit()
    else {
      if (doc.crop && hasLook(doc.look)) throw new Error(tr('자르기와 테두리를 함께 쓴 그림은 먼저 저장한 뒤에 그림 편집에서 여세요.'))
      const { source, bytes } = image.work
      const layers = await pack({ source, bytes, doc }, 'image/png')
      await edit({ layers, base: layers ? null : (bytes ?? (await toBytes(source, 'image/png'))), crop: doc.crop, whole: !image.deep })
    }
    done(null)
  }
  const press = async (work: () => Promise<void>): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      await work()
    } catch (e) {
      toastError(e)
    } finally {
      setBusy(false)
    }
  }
  const close = async (): Promise<void> => {
    // 글을 쓰는 중의 Esc는 그 글만 끝낸다
    if (document.activeElement?.matches('textarea')) return
    if (!changed || (await confirm({ title: tr('주석을 버릴까요?'), message: tr('그림은 그대로 남습니다.'), confirmLabel: tr('버리기'), danger: true }))) done(null)
  }
  return (
    <Dialog
      title={tr('그림에 주석 달기')} width={1240} className={s.dialog} onClose={() => void close()}
      footer={
        <>
          <p className={s.note} role="status">{noteOf(now, image)}</p>
          {now.hidden && (
            <span className={s.keep}>
              <Switch label={tr('원래 그림도 남기기')} checked={keep} onChange={setKeep} />
              <span aria-hidden>{tr('원래 그림도 남기기')}</span>
            </span>
          )}
          <Button variant="ghost" icon={Images} disabled={busy || !image} onClick={() => void press(move)}>{tr('그림 편집에서 열기')}</Button>
          <Button onClick={() => void close()}>{tr('취소')}</Button>
          <Button variant="primary" disabled={busy || !changed} onClick={() => void press(save)}>{busy ? tr('저장하는 중') : tr('저장')}</Button>
        </>
      }
    >
      {work ? <Annotator ref={board} work={work} onChange={change} /> : <p className={s.help}>{tr('그림을 여는 중')}</p>}
    </Dialog>
  )
}
