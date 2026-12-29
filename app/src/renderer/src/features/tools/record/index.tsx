/** 녹화한 파일. 기록에 첨부하지 않은 것과 링크로 넣은 것이 여기에 남는다 */
import { useQuery } from '@tanstack/react-query'
import { Clapperboard, Ellipsis, Film, FolderOpen, Paperclip, Play, Save, Trash2, Video } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { Listed } from '../../../../../shared/tools/record'
import { api } from '../../../lib/api'
import { dayTime, fileSize } from '../../../lib/format'
import { runCommand } from '../../../lib/shortcuts'
import { useUi } from '../../../lib/store'
import { toast, toastError } from '../../../lib/toast'
import { Button, confirm, Dialog, EmptyState, IconButton, Menu } from '../../../ui'
import { Loaded, Page, PageHead } from '../../views'
import { clock } from './geometry'
import s from './list.module.css'
import { Player } from './Player'
import { drawStrip } from './strip'
import { listed, sentences, tr } from '../../../../../shared/i18n'

export default function Recordings(): ReactElement {
  // 녹화는 다른 창에서 끝난다. 이 창으로 돌아올 때마다 다시 읽는다
  const q = useQuery({ queryKey: ['record', 'list'], queryFn: () => api.record.list(), staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: 'always' })
  const editable = useQuery({ queryKey: ['record', 'canEdit'], queryFn: () => api.record.canEdit() }).data
  const [shown, setShown] = useState<Listed | null>(null)
  const all = q.data ?? []
  const run = (f: () => Promise<unknown>): void => void f().then(() => q.refetch(), toastError)

  const attach = (c: Listed) => async (): Promise<void> => {
    const { place, linked } = await api.record.attach(c.name, { type: 'journal' })
    toast(linked ? tr('‘{title}’에 링크로 넣었습니다.', { title: place.title }) : tr('‘{title}’에 붙였습니다.', { title: place.title }))
  }
  /** ask: 자리와 이름을 묻는다 */
  const save = (c: Listed, ask = false) => async (): Promise<void> => {
    const saved = await (ask ? api.record.saveAs(c.name) : api.record.save(c.name))
    if (saved) toast(tr('‘{file}’으로 저장했습니다.', { file: saved.file }), { label: tr('폴더에서 보기'), run: () => void api.record.reveal(c.name, true).catch(toastError) })
  }
  const toss = (c: Listed) => async (): Promise<void> => {
    const told = await api.record.inUse(c.name)
    const { projects, unsure } = told
    const lost = [
      ...(projects.length ? [tr('동영상 프로젝트 {map}에서 이 영상이 보이지 않게 됩니다.', { map: listed(projects.map((n) => tr('‘{t}’', { t: n }))) })] : []),
      ...(unsure ? [tr('읽지 못한 동영상 프로젝트가 있어, 거기서도 쓰는지 알 수 없습니다.')] : []),
      ...(c.used.length ? [tr('기록 {n}개의 링크가 끊어집니다.', { n: c.used.length })] : [])
    ]
    if (lost.length && !(await confirm({
      title: projects.length || !c.used.length ? tr('이 녹화를 휴지통으로 보낼까요?') : tr('기록에 넣은 녹화를 휴지통으로 보낼까요?'),
      message: tr('{lost} 컴퓨터의 휴지통에서 되돌릴 수 있습니다.', { lost: sentences(...lost) }), confirmLabel: tr('휴지통으로 보내기'), danger: true
    }))) return
    await api.record.toss(c.name, told)
    setShown(null)
    toast(tr('컴퓨터의 휴지통으로 보냈습니다.'))
  }
  const items = (c: Listed): Parameters<typeof Menu>[0]['items'] => [
    { label: tr('재생'), icon: Play, onSelect: () => setShown(c) },
    { label: tr('오늘 일지에 붙이기'), icon: Paperclip, onSelect: () => run(attach(c)) },
    { label: tr('파일로 저장'), icon: Save, onSelect: () => run(save(c)) },
    { label: tr('다른 이름으로 저장…'), icon: Save, onSelect: () => run(save(c, true)) },
    ...(editable ? [{ label: tr('편집하기'), icon: Clapperboard, onSelect: () => run(() => api.record.edit(c.name)) }] : []),
    { label: tr('폴더에서 보기'), icon: FolderOpen, onSelect: () => run(() => api.record.reveal(c.name)) },
    { label: tr('휴지통으로 보내기'), icon: Trash2, danger: true, onSelect: () => run(toss(c)) }
  ]
  return (
    <Page label={tr('녹화한 파일')}>
      <PageHead icon={Film} title={tr('녹화한 파일')} {...(all.length ? { meta: tr('{n}개 · {fileSize}', { n: all.length, fileSize: fileSize(all.reduce((n, c) => n + c.bytes, 0)) }) } : {})}>
        <Button icon={Video} onClick={() => void runCommand('record')}>{tr('화면 녹화')}</Button>
      </PageHead>
      <Loaded q={q} failed={tr('녹화한 파일을 불러오지 못했습니다')}>
        {(list) => (list.length ? (
          <div className={s.list}>
            <ul>
              {list.map((c) => (
                <li key={c.name}>
                  <button type="button" className={s.open} onClick={() => setShown(c)}>
                    <Thumb clip={c} />
                    <span><b>{dayTime(c.at)}</b><small>{c.name}</small></span>
                  </button>
                  <span className={s.used}>
                    {c.used.map((p) => (
                      <button key={p.id} type="button" title={tr('기록 열기')} onClick={() => useUi.getState().openEntry(p.id)}>{p.title || tr('제목 없음')}</button>
                    ))}
                  </span>
                  <span className={s.num}>{fileSize(c.bytes)}</span>
                  <Menu trigger={<IconButton icon={Ellipsis} size="sm" label={tr('{name} 메뉴', { name: c.name })} />} items={items(c)} align="end" />
                </li>
              ))}
            </ul>
            <p>{tr('녹화는 이 컴퓨터에만 있고 백업과 맞추기에 들어가지 않습니다. 20MB까지는 기록에 붙일 때 첨부로 옮겨 가고, 더 크면 여기에 두고 링크를 적습니다. 동영상 프로젝트가 쓰는 녹화는 붙여도 여기에 남습니다.')}</p>
          </div>
        ) : (
          <EmptyState icon={Film} title={tr('녹화한 파일이 없습니다')}>
            <p>{tr('기록에 붙이지 않은 녹화가 여기에 모입니다.')}</p>
          </EmptyState>
        ))}
      </Loaded>
      {shown && (
        <Dialog
          title={shown.name} width={880} onClose={() => setShown(null)} footer={(
            <>
              <Button variant="ghost" icon={Trash2} onClick={() => run(toss(shown))}>{tr('휴지통으로 보내기')}</Button>
              <Button icon={Save} onClick={() => run(save(shown))}>{tr('파일로 저장')}</Button>
              <Button variant="primary" icon={Paperclip} onClick={() => run(async () => { await attach(shown)(); setShown(null) })}>{tr('오늘 일지에 붙이기')}</Button>
            </>
          )}
        >
          <Player src={shown.url} label={shown.name} bar />
        </Dialog>
      )}
    </Page>
  )
}

/** 앞 장면과 길이. 보일 때 한 번에 하나씩 그린다. 목록이 길어도 영상을 여럿 열지 않는다 */
let turn: Promise<unknown> = Promise.resolve()
function Thumb({ clip }: { clip: Listed }): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [long, setLong] = useState(0)
  const { url } = clip
  useEffect(() => {
    const stop = new AbortController()
    const watch = new IntersectionObserver(([e]) => {
      if (!e!.isIntersecting) return
      watch.disconnect()
      // 읽지 못한 영상은 빈 칸으로 둔다. 누르면 까닭이 보인다
      turn = turn.then(async () => { if (!stop.signal.aborted) setLong(await drawStrip(canvas.current!, url, stop.signal, true)) }).catch(() => {})
    })
    watch.observe(canvas.current!)
    return () => {
      watch.disconnect()
      stop.abort()
    }
  }, [url])
  return <span className={s.thumb}><canvas ref={canvas} />{long > 0 && <em>{clock(long)}</em>}</span>
}
