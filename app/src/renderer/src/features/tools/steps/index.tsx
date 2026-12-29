/** 끝내지 않은 절차. 초안은 저절로 지우지 않는다 */
import { useQuery } from '@tanstack/react-query'
import { Camera, FileX, LayoutList, ShieldAlert } from 'lucide-react'
import { type ReactElement, useRef } from 'react'
import { tr } from '../../../../../shared/i18n'
import type { StepsLeft } from '../../../../../shared/tools/steps'
import { api } from '../../../lib/api'
import { dayTime, fileSize } from '../../../lib/format'
import { runCommand } from '../../../lib/shortcuts'
import { toastError } from '../../../lib/toast'
import { Button, confirm, EmptyState, Flip } from '../../../ui'
import { Loaded, Page, PageHead } from '../../views'
import s from './list.module.css'
import { useSmall } from './pictures'

export default function Unfinished(): ReactElement {
  // 절차는 다른 창에서 만든다. 이 창으로 돌아올 때마다 다시 읽는다
  const q = useQuery({ queryKey: ['steps', 'list'], queryFn: () => api.steps.list(), staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: 'always' })
  const box = useRef<HTMLUListElement>(null)
  const all = q.data ?? []
  const run = (f: () => Promise<unknown>): void => void f().then(() => q.refetch(), toastError)
  const toss = async (x: StepsLeft): Promise<void> => {
    const yes = await confirm({
      title: tr('이 절차를 버릴까요?'), message: tr('찍은 화면 {n}장과 적은 글을 지웁니다. 되돌릴 수 없습니다.', { n: x.pictures }), confirmLabel: tr('버리기'), danger: true
    })
    if (yes) await api.steps.toss(x.id)
  }
  const start = <Button icon={Camera} onClick={() => void runCommand('steps')}>{tr('절차 기록')}</Button>
  return (
    <Page label={tr('끝내지 않은 절차')}>
      <PageHead icon={LayoutList} title={tr('끝내지 않은 절차')} {...(all.length ? { meta: tr('{n}개 · {fileSize}', { n: all.length, fileSize: fileSize(all.reduce((n, x) => n + x.bytes, 0)) }) } : {})}>
        {start}
      </PageHead>
      <Loaded q={q} failed={tr('끝내지 않은 절차를 불러오지 못했습니다')}>
        {(list) => (list.length ? (
          <div className={s.list}>
            <aside className={s.warn}>
              <ShieldAlert size={16} aria-hidden />
              <div>
                <b>{tr('가리기 전 화면이 이 컴퓨터에 남아 있습니다')}</b>
                <p>{tr('기록을 만들거나 버리면 지웁니다. 저절로 지우지 않고, 백업과 맞추기에도 넣지 않습니다.')}</p>
              </div>
            </aside>
            <ul ref={box}>
              {list.map((x) => (
                <li key={x.id} data-flip={x.id}>
                  <Thumb left={x} />
                  <span className={s.words}>
                    <b>{x.title || tr('제목 없는 절차')}</b>
                    {x.broken
                      ? <small className={s.broken}>{tr('파일이 깨져 이어서 할 수 없습니다 · {size}', { size: fileSize(x.bytes) })}</small>
                      : <small>{tr('{when}에 시작 · {n}단계 · {size}', { when: dayTime(x.made), n: x.count, size: fileSize(x.bytes) })}</small>}
                  </span>
                  <span className={s.buttons}>
                    {!x.broken && <Button size="sm" onClick={() => run(() => api.steps.open(x.id))}>{tr('이어서 하기')}</Button>}
                    <Button size="sm" variant="ghost" onClick={() => run(() => toss(x))}>{tr('버리기')}</Button>
                  </span>
                </li>
              ))}
              <Flip of={box} sig={list.map((x) => x.id).join()} />
            </ul>
          </div>
        ) : (
          <EmptyState icon={LayoutList} title={tr('끝내지 않은 절차가 없습니다')}>{start}</EmptyState>
        ))}
      </Loaded>
    </Page>
  )
}

function Thumb({ left }: { left: StepsLeft }): ReactElement {
  const url = useSmall(left.id, left.first)
  return (
    <span className={s.thumb}>
      {left.broken ? <FileX size={20} aria-hidden /> : url && <img src={url} alt="" draggable={false} />}
      {!left.broken && <em>{left.count}</em>}
    </span>
  )
}
