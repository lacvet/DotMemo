/** 두 컴퓨터 맞추기의 설정: 켜기, 상태, 끄기 */
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { SyncConflict, SyncLoss, SyncPeer, SyncPlan, SyncState } from '../../../../shared/types'
import { api } from '../../lib/api'
import { dayTime, friendlyTime } from '../../lib/format'
import { queryClient } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast } from '../../lib/toast'
import { Button, Dialog } from '../../ui'
import { useBusy } from './parts'
import s from './settings.module.css'
import { listed, tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { joinedText, KEY, openEntry } from './SyncNotice'

const OS: Record<string, string> = { darwin: 'Mac', win32: 'Windows' }
const summary = (x: SyncState): string => {
  if (x.status === 'syncing') return tr('맞추는 중입니다.')
  if (x.held) return x.held
  if (x.waiting) return tr('다른 컴퓨터의 파일이 아직 다 도착하지 않았습니다. 도착하면 이어서 맞춥니다.')
  return x.lastAt ? tr('{friendlyTime}에 맞췄습니다.', { friendlyTime: friendlyTime(x.lastAt) }) : tr('곧 맞춥니다.')
}

function EntryButtons({ title, list }: { title: string; list: SyncConflict[] }): ReactElement | null {
  if (!list.length) return null
  return (
    <div className={s.stackSm}>
      <span className={s.sub}>{title}</span>
      <div className={s.inline}>{list.map((c) => <Button key={`${c.id}${c.title}`} size="sm" onClick={() => { useUi.setState({ dialog: null }); openEntry(c.id) }}>{c.title}</Button>)}</div>
    </div>
  )
}

const peerName = (p: SyncPeer): string => p.name || tr('이름을 모르는 컴퓨터')
const Names = ({ title, list }: { title: string; list: string[] }): ReactElement | null => list.length ? (
  <>
    <p>{tr('{title} {n}개', { title, n: num(list.length) })}</p>
    <ul className={s.lost}>{list.map((name, i) => <li key={`${i}${name}`}>{name}</li>)}</ul>
  </>
) : null
/** 그 컴퓨터가 올리다 말아 버려야 하는 것. 수를 모르면 수를 말하지 않는다 */
function LossList({ loss }: { loss: SyncLoss }): ReactElement {
  return (
    <div className={s.stackSm} role="alert">
      <p className={s.warn}>{tr('그 컴퓨터가 올리던 것 가운데 폴더에 오지 않은 것이 있습니다. 동기화가 늦는 것이면 기다리고, 켤 수 있으면 켜서 맞춘 뒤에 빼세요.')}</p>
      <Names title={tr('파일이 오지 않은 첨부')} list={loss.files} />
      <Names title={tr('저장된 자리가 올바르지 않아 받을 수 없는 첨부')} list={loss.stuck} />
      {loss.batches > 0 && <p>{tr('읽을 수 없는 변경 묶음 {batches}개. 무엇이 들어 있는지는 알 수 없습니다.', { batches: num(loss.batches) })}</p>}
      {loss.more && <p>{loss.batches > 0 ? tr('오지 않은 변경이 더 있었을 수 있습니다.') : tr('오지 않은 변경이 있었을 수 있습니다. 무엇인지는 알 수 없습니다.')}</p>}
      <p>{tr('켤 수 없으면 이것만 버리고 뺍니다. 폴더에 있는 것은 이 컴퓨터가 넘겨받습니다. 고친 첨부가 오지 않았으면, 고치기 전 파일이 있을 때 그것을 남깁니다.')}</p>
      <p>{tr('나중에 그 컴퓨터에서 다시 맞추면 버린 것도 돌아옵니다.')}{loss.stuck.length > 0 && tr(' 받을 수 없는 첨부는 돌아오지 않으니, 그 컴퓨터에서 파일을 따로 옮기세요.')}</p>
    </div>
  )
}
/** 쓰지 않는 컴퓨터를 빼기 전에 무엇이 어떻게 되는지 알린다. 아직 뺄 수 없으면 그 까닭을, 버려야 할 것이 있으면 그 목록을 보이고 한 번 더 묻는다 */
function RemovePeer({ peer, onClose }: { peer: SyncPeer; onClose: () => void }): ReactElement {
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState('')
  const [loss, setLoss] = useState<SyncLoss | null>(null)
  const answer = useRef<HTMLDivElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  // 누른 단추가 잠기면서 초점을 잃는다. 키보드로 이어서 읽고 고를 수 있게 옮긴다
  useEffect(() => { if (why || loss) answer.current?.focus() }, [why, loss])
  const remove = async (): Promise<void> => {
    setBusy(true)
    setWhy('')
    try {
      const r = await api.sync.removePeer(peer.device, loss?.keys)
      queryClient.setQueryData(KEY, r.state)
      setLoss(r.loss)
      if (r.loss) return
      const more = r.stopped ? tr(' 그 컴퓨터가 올리다 멈춘 뒤라, 그 컴퓨터에만 남은 기록이 있을 수 있습니다.') : ''
      toast(tr('{peerName}: 맞추는 컴퓨터에서 뺐습니다.{more}', { peerName: peerName(peer), more }))
      onClose()
    } catch (e) {
      setWhy(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={tr('이 컴퓨터를 뺄까요?')}
      width={460}
      first={cancel}
      onClose={() => { if (!busy) onClose() }}
      footer={<><Button ref={cancel} disabled={busy} onClick={onClose}>{tr('취소')}</Button><Button variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? tr('빼는 중…') : loss ? tr('버리고 빼기') : tr('빼기')}</Button></>}
    >
      <div className={s.stackSm} ref={answer} tabIndex={-1}>
        <p><strong>{peerName(peer)}{OS[peer.platform] ? ` (${OS[peer.platform]})` : ''}</strong><br />{peer.at ? tr('마지막 변경: {dayTime}', { dayTime: dayTime(peer.at) }) : tr('아직 맞추기를 끝내지 않았거나, 빼다가 만 컴퓨터입니다.')}</p>
        {loss ? <LossList loss={loss} /> : (
          <>
            <p>{tr('함께 보는 폴더에서 그 컴퓨터의 자리만 지웁니다. 그 컴퓨터에서 받은 기록과 첨부는 이 컴퓨터에 그대로 있고, 폴더에도 이 컴퓨터가 대신 올립니다.')}</p>
            <p>{tr('그 컴퓨터 안의 기록은 지우지 않습니다. 그 컴퓨터에서 다시 맞추면 목록에 다시 나타나고, 그동안 고친 것도 합칩니다.')}</p>
            <p className={s.muted}>{tr('더는 쓰지 않는 컴퓨터만 빼세요. 켜져 있으면 그 컴퓨터에서 ‘지금 맞추기’를 누르고, 끝나면 맞추기를 끄세요.')}</p>
            <p className={s.muted}>{tr('나중에 다시 쓰려면 먼저 DotMemo를 업데이트하세요. 5.12.3까지의 버전은 그사이 지운 기록을 되살릴 수 있습니다.')}</p>
          </>
        )}
        {why && <p className={s.warn} role="alert">{why}</p>}
      </div>
    </Dialog>
  )
}

export function SyncFolderSetting(): ReactElement | null {
  const { data: state } = useQuery({ queryKey: KEY, queryFn: () => api.sync.state() })
  const [plan, setPlan] = useState<SyncPlan | null>(null)
  const [off, setOff] = useState(false)
  const [leaving, setLeaving] = useState<SyncPeer | null>(null)
  const [busy, run] = useBusy()
  if (!state) return null

  const set = (x: SyncState): void => void queryClient.setQueryData(KEY, x)
  const pick = (): Promise<void> => run(async () => {
    const dir = await api.app.pickDirectory(tr('두 컴퓨터가 함께 보는 폴더를 고르세요'))
    if (dir) setPlan(await api.sync.inspect(dir))
  })
  const enable = (folder: string): Promise<void> => run(async () => {
    try {
      const x = await api.sync.enable(folder)
      set(x)
      if (x.status === 'ok') toast(tr('두 컴퓨터 맞추기를 켰습니다.'))
    } finally {
      setPlan(null)
    }
  })
  const again = (folder: string): Promise<void> => run(async () => {
    const x = await api.sync.inspect(folder)
    // 드라이브가 끊긴 자리에 폴더를 새로 만들지 않는다
    if (!x.exists) throw new Error(tr('동기화 폴더를 찾을 수 없습니다. 드라이브나 동기화 프로그램이 연결되어 있는지 확인하세요.'))
    if (!x.resume) return setPlan(x)
    set(await api.sync.enable(folder))
    toast(tr('두 컴퓨터 맞추기를 다시 켰습니다.'))
  })
  return (
    <div className={s.stackSm}>
      {(state.folder ?? state.resume) && <span className={s.path}>{state.folder ?? state.resume}</span>}
      {state.status === 'off' ? (
        <>
          {state.resume && <p className={s.muted}>{tr('꺼져 있습니다. 다시 켜면 그동안 바뀐 것부터 이어서 맞춥니다.')}</p>}
          <div className={s.inline}>
            {state.resume && <Button size="sm" variant="primary" disabled={busy} onClick={() => void again(state.resume!)}>{tr('다시 켜기')}</Button>}
            <Button size="sm" disabled={busy} onClick={() => void pick()}>{state.resume ? tr('다른 폴더 고르기…') : tr('함께 볼 폴더 고르기…')}</Button>
          </div>
        </>
      ) : (
        <>
          {state.message ? <p className={s.warn} role="alert">{state.message}</p> : <p className={s.muted} role="status">{summary(state)}{state.pending > 0 && state.status === 'ok' ? tr(' 올릴 변경 {pending}건', { pending: num(state.pending) }) : ''}</p>}
          {state.peers.length ? (
            <ul className={s.peers} aria-label={tr('함께 쓰는 컴퓨터')}>
              {state.peers.map((p) => (
                <li key={p.device}>
                  <span>{peerName(p)}{OS[p.platform] ? ` (${OS[p.platform]})` : ''}</span>
                  <span className={s.muted}>{p.at ? tr('마지막 변경 {friendlyTime}', { friendlyTime: friendlyTime(p.at) }) : tr('처음 맞추는 중')}</span>
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={tr('빼기: {peerName}', { peerName: peerName(p) })} onClick={() => setLeaving(p)}>{tr('빼기')}</Button>
                </li>
              ))}
            </ul>
          ) : state.status !== 'paused' && <p className={s.muted}>{tr('아직 이 컴퓨터뿐입니다. 다른 컴퓨터의 DotMemo에서도 같은 폴더를 고르세요.')}</p>}
          <EntryButtons title={tr('다르게 고쳐 사본으로 남긴 것')} list={state.conflicts} />
          {state.joined && <EntryButtons title={joinedText(state.joined)} list={state.joined.list} />}
          <div className={s.inline}>
            {state.status === 'paused'
              ? <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(async () => setPlan(await api.sync.inspect(state.folder!)))}>{tr('다시 잇기…')}</Button>
              : <Button size="sm" disabled={busy || state.status === 'syncing'} onClick={() => void run(async () => set(await api.sync.runNow()))}>{tr('지금 맞추기')}</Button>}
            <Button size="sm" disabled={busy} onClick={() => setOff(true)}>{tr('끄기')}</Button>
          </div>
        </>
      )}
      {plan && (
        <Dialog
          title={plan.resume ? tr('이어서 맞추기') : plan.exists ? tr('이 폴더의 기록과 맞추기') : tr('이 폴더로 맞추기')}
          width={500}
          onClose={() => { if (!busy) setPlan(null) }}
          footer={<><Button disabled={busy} onClick={() => setPlan(null)}>{tr('취소')}</Button><Button variant="primary" disabled={busy} onClick={() => void enable(plan.folder)}>{busy ? tr('맞추는 중…') : tr('맞추기')}</Button></>}
        >
          <div className={s.stackSm}>
            <span className={s.path}>{plan.folder}</span>
            {plan.resume ? <p>{tr('끄기 전에 맞추던 폴더입니다. 그동안 바뀐 것부터 이어서 맞춥니다.')}</p> : plan.peers.length > 0 ? (
              <>
                <p>{tr('{map}의 기록과 이 컴퓨터의 기록을 합칩니다. 같은 기록의 내용이 다르면 나중에 고친 쪽을 쓰고 다른 쪽은 버전 기록에 남깁니다.', { map: listed(plan.peers.map((p) => p.name)) })}</p>
                <p>{tr('한쪽에서만 지운 기록은 다시 생길 수 있습니다. 따로 만든 같은 이름의 프로젝트는 합쳐지지 않습니다.')}</p>
              </>
            ) : <p>{tr('이 컴퓨터의 기록을 폴더에 올립니다. 그다음 다른 컴퓨터에서도 같은 폴더를 고르세요.')}</p>}
            {!plan.service && !plan.exists && <p className={s.warn}>{tr('동기화 프로그램이나 네트워크 폴더로 보이지 않습니다. 다른 컴퓨터에서도 이 폴더가 보이는지 확인하세요.')}</p>}
            <p className={s.muted}>{tr('시작하기 전에 지금 데이터를 백업합니다. 폴더에 올리는 파일은 암호화하지 않으므로, 폴더를 볼 수 있는 사람은 기록도 볼 수 있습니다.')}</p>
          </div>
        </Dialog>
      )}
      {leaving && <RemovePeer peer={leaving} onClose={() => setLeaving(null)} />}
      {off && (
        <Dialog
          title={tr('두 컴퓨터 맞추기를 끌까요?')}
          width={440}
          onClose={() => setOff(false)}
          footer={<><Button onClick={() => setOff(false)}>{tr('취소')}</Button><Button variant="primary" disabled={busy} onClick={() => void run(async () => { set(await api.sync.disable()); setOff(false) })}>{tr('끄기')}</Button></>}
        >
          <p>{tr('이 컴퓨터의 기록과 폴더에 올린 파일은 그대로 남습니다. 다시 켜면 그동안 바뀐 것부터 이어서 맞춥니다.')}</p>
        </Dialog>
      )}
    </div>
  )
}
