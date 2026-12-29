/** 다른 이름으로 저장하기 전에 형식과 품질을 묻는다. 만들 파일의 크기를 미리 보인다 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import type { Bytes, PictureFormat } from '../../../../../../shared/tools/paint'
import { fileSize } from '../../../../lib/format'
import { Button, Dialog, Segmented } from '../../../../ui'
import { SliderRow } from '../../../../ui/tool'
import { tellError } from '../refusal'
import { paint } from '../store'
import s from './forms.module.css'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

interface Asking {
  file: number
  format: PictureFormat
  /** 비치는 곳이 있다 */
  clear: boolean
}
const useAsking = create<{ now: (Asking & { done(b: Bytes | null): void }) | null }>(() => ({ now: null }))
/** 저장할 파일의 내용. 취소하면 null */
export const askExport = (a: Asking): Promise<Bytes | null> => new Promise((resolve) => useAsking.setState({ now: { ...a, done: (b) => {
  useAsking.setState({ now: null })
  resolve(b)
} } }))

const KINDS = [{ value: 'image/png', label: 'PNG' }, { value: 'image/jpeg', label: 'JPEG' }, { value: 'image/webp', label: 'WebP' }] as const
const ABOUT: Record<PictureFormat, Msg> = {
  'image/png': trLater('글자와 화면 그림이 또렷합니다. 비치는 곳도 그대로 담습니다.'),
  'image/jpeg': trLater('사진에 알맞고 어디서나 열립니다. 비치는 곳은 흰색이 됩니다.'),
  'image/webp': trLater('같은 화질에서 가장 작습니다. 오래된 프로그램은 열지 못합니다.')
}
/** 이만큼 멈추면 크기를 잰다 (ms) */
const PAUSE = 250

export function ExportDialog(): ReactElement | null {
  const now = useAsking((x) => x.now)
  return now && <Form key={now.file} {...now} />
}
function Form({ file, format: first, clear, done }: NonNullable<ReturnType<typeof useAsking.getState>['now']>): ReactElement {
  const [format, setFormat] = useState<PictureFormat>(first === 'image/jpeg' && clear ? 'image/png' : first)
  const [quality, setQuality] = useState(92)
  const [size, setSize] = useState<number | null>(null)
  const latest = useRef(0)
  const make = (): Promise<Bytes> => paint.read.picture(format, file, quality / 100)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 형식이나 품질을 바꿀 때만 잰다
  useEffect(() => {
    const turn = ++latest.current
    setSize(null)
    const t = setTimeout(() => void make().then((b) => { if (turn === latest.current) setSize(b.byteLength) }, tellError), PAUSE)
    return () => clearTimeout(t)
  }, [format, quality])
  const save = async (): Promise<void> => {
    latest.current++
    try {
      done(await make())
    } catch (e) {
      tellError(e)
      done(null)
    }
  }
  return (
    <Dialog
      title={tr('다른 이름으로 저장')} width={420} onClose={() => done(null)}
      footer={(
        <>
          <Button onClick={() => done(null)}>{tr('취소')}</Button>
          <Button autoFocus variant="primary" onClick={() => void save()}>{tr('저장할 곳 고르기')}</Button>
        </>
      )}
    >
      <div className={s.form}>
        <Segmented label={tr('파일 형식')} value={format} options={KINDS} onChange={setFormat} />
        <p className={s.about}>{tr(ABOUT[format])}</p>
        {format !== 'image/png' && <SliderRow label={tr('품질')} value={quality} min={30} max={100} unit="%" reset={92} onDone={setQuality} />}
        <p className={s.weigh} role="status">{tr('파일 크기')}{' '}<b data-wait={size === null}>{size === null ? tr('재는 중') : tr('약 {fileSize}', { fileSize: fileSize(size) })}</b></p>
      </div>
    </Dialog>
  )
}
