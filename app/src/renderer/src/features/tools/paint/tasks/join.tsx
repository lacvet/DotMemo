/** 이어 붙이기. 연 그림들을 차례대로 한 장에 놓는다 */
import { ArrowDown, ArrowUp, Columns2, Plus, X } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { Button, Flip, IconButton, Menu, Segmented, Switch } from '../../../../ui'
import { SliderRow } from '../../../../ui/tool'
import { openAside } from '../actions'
import type { FileState } from '../engine/state'
import { type JoinOptions, placesOf } from '../joint'
import { paint, usePaint } from '../store'
import { SidePanel } from '../view/SidePanel'
import s from './join.module.css'
import { beginTask, cancelTask, endTask, runTask } from './task'
import { tr } from '../../../../../../shared/i18n'

interface JoinState extends JoinOptions {
  files: readonly number[]
}
const useJoin = create<JoinState>()(() => ({ files: [], down: false, gap: 0, fit: true }))
const { setState: set } = useJoin
/** 미리 보기의 크기. 두 배 화면에서도 또렷하게 뜬다 */
const SHOWN = { w: 256, h: 132 }

export function beginJoin(): void {
  const { files, doc } = usePaint.getState()
  const at = files.findIndex((f) => f.id === doc!.file)
  // 바로 옆에 열린 그림부터 붙인다
  const next = files[at + 1] ?? files[at - 1]
  set({ files: next ? [doc!.file, next.id] : [doc!.file] })
  beginTask({
    id: 'join', icon: Columns2, say: tr('이어 붙이기'), ok: tr('붙이기'), Panel: JoinPanel, cancel: () => endTask('join'),
    async run() {
      const { files: all, ...o } = useJoin.getState()
      await paint.join.run(all, o, usePaint.getState().back)
      endTask('join')
    }
  })
}
const space = (gap: number): void => set({ gap })
const include = (ids: readonly number[]): void => set((x) => ({ files: [...x.files, ...ids.filter((id) => !x.files.includes(id))] }))

function JoinPanel(): ReactElement {
  const { files: chosen, down, gap, fit } = useJoin()
  const open = usePaint((x) => x.files)
  const now = usePaint((x) => x.doc!.file)
  const list = useRef<HTMLUListElement>(null)
  const images = usePictures(chosen)
  // 붙이려던 그림을 닫았으면 뺀다
  useEffect(() => {
    if (chosen.some((id) => !open.some((f) => f.id === id))) set({ files: chosen.filter((id) => open.some((f) => f.id === id)) })
  }, [chosen, open])
  const rows = chosen.flatMap((id) => open.find((f) => f.id === id) ?? [])
  const swap = (i: number, by: number): void => set({ files: chosen.with(i, chosen[i + by]!).with(i + by, chosen[i]!) })
  const rest = open.filter((f) => !chosen.includes(f.id))
  return (
    <SidePanel
      id="join" title={tr('이어 붙이기')} icon={Columns2} first="[data-ok]"
      foot={(
        <>
          <Button onClick={cancelTask}>{tr('취소')}</Button>
          <Button data-ok variant="primary" disabled={rows.length < 2} onClick={() => void runTask()}>{tr('붙이기')}</Button>
        </>
      )}
    >
      <Preview rows={rows} images={images} base={now} o={{ down, gap, fit }} />
      <Segmented
        label={tr('잇는 쪽')} value={down ? 'down' : 'across'} options={[{ value: 'across', label: tr('옆으로') }, { value: 'down', label: tr('아래로@@붙이는 쪽') }]}
        onChange={(v) => set({ down: v === 'down' })}
      />
      <ul ref={list} className={s.list} aria-label={tr('붙일 차례')}>
        <Flip of={list} sig={chosen.join()} />
        {rows.map((f, i) => (
          <li key={f.id} data-flip={f.id}>
            <Picture image={images.get(f.id)?.image} />
            <span className="truncate" title={f.name}>{f.name}</span>
            <IconButton size="sm" icon={ArrowUp} label={tr('{name} 앞으로', { name: f.name })} disabled={!i} onClick={() => swap(i, -1)} />
            <IconButton size="sm" icon={ArrowDown} label={tr('{name} 뒤로', { name: f.name })} disabled={i === rows.length - 1} onClick={() => swap(i, 1)} />
            {f.id === now ? <i /> : <IconButton size="sm" icon={X} label={tr('{name} 빼기', { name: f.name })} onClick={() => set({ files: chosen.filter((id) => id !== f.id) })} />}
          </li>
        ))}
      </ul>
      <Menu
        trigger={<Button size="sm" icon={Plus}>{tr('그림 더하기')}</Button>}
        items={() => [
          ...rest.map((f) => ({ label: f.name, onSelect: () => include([f.id]) })),
          { label: tr('파일에서 고르기…'), onSelect: () => void openAside().then(include) }
        ]}
      />
      <SliderRow label={tr('간격')} min={0} max={200} unit="px" reset={0} value={gap} onChange={space} onDone={space} />
      <div className={s.fit}><span>{down ? tr('너비를 지금 그림에 맞추기') : tr('높이를 지금 그림에 맞추기')}</span><Switch label={tr('크기 맞추기')} checked={fit} onChange={(v) => set({ fit: v })} /></div>
      <p>{rows.length < 2 ? tr('붙일 그림을 더하세요.') : tr('사이와 남는 곳은 보조 색으로 채웁니다.')}</p>
    </SidePanel>
  )
}
interface Small {
  image: ImageBitmap
  w: number
  h: number
}
/** 고른 그림들의 작은 모습. 한 번 뜬 것은 판을 닫을 때까지 쓴다 */
function usePictures(ids: readonly number[]): ReadonlyMap<number, Small> {
  const [all, setAll] = useState<ReadonlyMap<number, Small>>(new Map())
  const asked = useRef(new Set<number>())
  useEffect(() => {
    for (const id of ids) {
      if (asked.current.has(id)) continue
      asked.current.add(id)
      void paint.join.look(id, SHOWN.w).then((x) => { if (x) setAll((was) => new Map(was).set(id, x)) }, () => {})
    }
  }, [ids])
  return all
}
function Preview({ rows, images, base, o }: { rows: readonly FileState[]; images: ReadonlyMap<number, Small>; base: number; o: JoinOptions }): ReactElement {
  const back = usePaint((x) => x.back)
  const c = useRef<HTMLCanvasElement>(null)
  const known = rows.flatMap((f) => images.get(f.id) ?? [])
  const size = known.length === rows.length && rows.length ? placesOf(known, Math.max(0, rows.findIndex((f) => f.id === base)), o) : null
  useEffect(() => {
    const g = c.current!.getContext('2d')!
    g.reset()
    if (!size) return
    const k = Math.min((SHOWN.w * 2) / size.w, (SHOWN.h * 2) / size.h)
    g.translate((SHOWN.w * 2 - size.w * k) / 2, (SHOWN.h * 2 - size.h * k) / 2)
    g.scale(k, k)
    g.imageSmoothingQuality = 'high'
    g.fillStyle = back
    g.fillRect(0, 0, size.w, size.h)
    for (const [i, b] of size.boxes.entries()) {
      g.clearRect(b.x, b.y, b.w, b.h)
      g.drawImage(known[i]!.image, b.x, b.y, b.w, b.h)
    }
  })
  return (
    <figure className={s.preview}>
      <canvas ref={c} width={SHOWN.w * 2} height={SHOWN.h * 2} aria-hidden />
      <figcaption>{size ? `${size.w} × ${size.h}` : ' '}</figcaption>
    </figure>
  )
}
function Picture({ image }: { image: ImageBitmap | undefined }): ReactElement {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!image) return
    const g = c.current!.getContext('2d')!
    const k = Math.min(72 / image.width, 48 / image.height)
    g.reset()
    g.imageSmoothingQuality = 'high'
    g.drawImage(image, (72 - image.width * k) / 2, (48 - image.height * k) / 2, image.width * k, image.height * k)
  }, [image])
  return <canvas ref={c} width={72} height={48} aria-hidden />
}
