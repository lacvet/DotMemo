/** 재료의 판. 가져온 파일을 작은 그림으로 보이고, 누르면 재생 자리에 놓는다 */
import { ArrowDownToLine, Layers, Mic, MoreHorizontal, Music, Plus, SkipForward, Trash2 } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { toast } from '../../../../lib/toast'
import { Button, IconButton, Menu, type MenuItem } from '../../../../ui'
import { layOver, laySound, wholeOf as whole } from '../project/bring'
import { insertMain } from '../project/edits'
import { mainClips, type Project, type Source, usesOf } from '../project/model'
import { clock } from '../project/time'
import { openMaterials } from '../state/desk'
import { edit } from '../state/edit'
import { pause } from '../state/screen'
import { headAt, useProject, useVideo } from '../state/store'
import { onFilm, shotNear, wantShots } from '../timeline/shots'
import s from './expert.module.css'
import { HIGH, WIDE } from './sample'
import { Face, Tile } from './Tile'
import { tr } from '../../../../../../shared/i18n'

export const SourceActs = (): ReactElement => <Button size="sm" variant="ghost" icon={Plus} onClick={() => void openMaterials()}>{tr('가져오기')}</Button>
export function SourcePanel(): ReactElement {
  const p = useProject()
  if (!p.sources.length) return <p className={s.tip}>{tr('영상, 그림, 소리 파일을 가져오거나 창에 끌어다 놓으세요.')}</p>
  return (
    <>
      <div className={s.tiles}>{p.sources.map((x) => <Material key={x.id} x={x} p={p} />)}</div>
      <p className={s.tip}>{tr('누르면 재생 자리에 놓입니다. 영상과 그림은 영상 위에 얹고, 소리는 ‘설명’에 놓습니다. 원래 파일은 바꾸지 않습니다.')}</p>
    </>
  )
}
function Material({ x, p }: { x: Source; p: Project }): ReactElement {
  const lost = useVideo((v) => v.sources.get(x.id)?.state === 'lost')
  const put = (what: string, f: (q: Project) => ReturnType<typeof layOver> | Project): void => {
    pause()
    if (!mainClips(p).length && x.kind === 'sound') toast(tr('소리를 넣었습니다. 영상도 넣어 주세요.'))
    edit(what, f)
  }
  const over = (): void => put(tr('얹기'), (q) => (mainClips(q).length ? layOver(q, x, headAt()) : insertMain(q, [whole(x)], null)))
  const items = (): MenuItem[] => [
    ...(x.kind === 'sound'
      ? [{ label: tr('재생 자리에 목소리로'), icon: Mic, onSelect: () => put(tr('소리 넣기'), (q) => laySound(q, x, headAt(), false)) }, { label: tr('처음부터 배경음으로'), icon: Music, onSelect: () => put(tr('배경음 넣기'), (q) => laySound(q, x, 0, true)) }]
      : [
        { label: tr('영상 위에 얹기'), icon: Layers, onSelect: over }, { label: tr('재생 자리에 끼워 넣기'), icon: ArrowDownToLine, onSelect: () => put(tr('끼워 넣기'), (q) => insertMain(q, [whole(x)], headAt())) },
        { label: tr('맨 뒤에 이어 붙이기'), icon: SkipForward, onSelect: () => put(tr('이어 붙이기'), (q) => insertMain(q, [whole(x)], null)) }
      ]),
    ...(usesOf(p, x.id).length ? [] : [{ separator: true } as const, { label: tr('목록에서 빼기'), icon: Trash2, onSelect: () => { edit(tr('재료 빼기'), (q) => ({ ...q, sources: q.sources.filter((y) => y.id !== x.id) })) } }])
  ]
  const note = x.kind === 'image' ? tr('그림') : clock(x.long)
  return (
    <div className={s.material} data-lost={lost || undefined}>
      <Tile name={x.name.replace(/\.[^.]+$/, '')} note={note} title={x.name} onPick={() => (x.kind === 'sound' ? put(tr('소리 넣기'), (q) => laySound(q, x, headAt(), false)) : over())}>
        {x.kind === 'sound' ? <Face icon={Music} /> : <Shot x={x} />}
      </Tile>
      <Menu align="end" items={items} trigger={<IconButton icon={MoreHorizontal} size="sm" label={tr('{name} 놓을 곳', { name: x.name })} className={s.more} />} />
    </div>
  )
}
/** 원본의 첫 장면. 시간 줄이 뽑아 둔 그림을 함께 쓴다 */
function Shot({ x }: { x: Source }): ReactElement {
  const cv = useRef<HTMLCanvasElement>(null)
  const [, again] = useState(0)
  // 처음은 비어 있거나 검은 때가 많다
  const at = x.kind === 'image' ? 0 : Math.min(1, Math.floor(x.long / 90_000 / 4))
  useEffect(() => onFilm(() => again((n) => n + 1)), [])
  useEffect(() => {
    const g = cv.current!.getContext('2d')!
    const shot = shotNear(x.id, at)
    wantShots(x, [at])
    if (!shot) return
    const { image, w } = shot.strip
    const h = image.height
    const by = Math.max(WIDE / w, HIGH / h)
    g.imageSmoothingQuality = 'high'
    g.clearRect(0, 0, WIDE, HIGH)
    g.drawImage(image, shot.n * w, 0, w, h, (WIDE - w * by) / 2, (HIGH - h * by) / 2, w * by, h * by)
    cv.current!.dataset['ready'] = ''
  })
  return <Face ref={cv} />
}
