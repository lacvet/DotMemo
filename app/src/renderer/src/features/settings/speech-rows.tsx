/** 설정의 '도구' 쪽에 있는 받아쓰기 파일. 앱은 내려받지 않는다. 받는 곳은 글로만 보이고, 옮겨 온 파일을 고른다 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert } from 'lucide-react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { tr, trLater } from '../../../../shared/i18n'
import { SPEECH_MODEL, type SpeechModel } from '../../../../shared/tools/speech'
import { api } from '../../lib/api'
import { fileSize } from '../../lib/format'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm } from '../../ui'
import type { ClipRowView } from './clips-rows'
import { SPEECH_FROM } from './speech-from'
import s from './speech.module.css'

const QUERY = ['speech-settings']

type SpeechRow = ClipRowView & { block?: ReactNode }

export function useSpeechRows(): SpeechRow[] {
  const client = useQueryClient()
  const { data: model } = useQuery({
    queryKey: [...QUERY, 'model'],
    queryFn: () => api.voice.model(),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    // 복사하는 동안에는 얼마나 했는지 본다
    refetchInterval: (q) => (q.state.data?.copied != null ? 300 : false)
  })
  const { data: hearing } = useQuery({
    queryKey: [...QUERY, 'hearing'],
    queryFn: () => api.voice.hearing(),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always'
  })
  const run = (work: () => Promise<unknown>): void =>
    void work()
      .catch(toastError)
      .finally(() => client.invalidateQueries({ queryKey: QUERY }))
  const words = trLater('회의 녹음 받아쓰기 음성 인식 모델 파일 말 찾기')
  const first: SpeechRow = { head: tr('녹음에서 말 찾기'), spot: 'transcribe', label: tr('받아쓰기 파일'), words }
  if (!model) return [{ ...first, control: <span data-wait /> }]
  return [{ ...first, ...view(model, !!hearing?.unsupported, run) }]
}

function view(m: SpeechModel, unsupported: boolean, run: (work: () => Promise<unknown>) => void): Pick<SpeechRow, 'desc' | 'control' | 'block'> {
  if (m.off) return { desc: tr('회사 정책이 받아쓰기를 껐습니다. 이미 받아쓴 글은 볼 수 있습니다.') }
  const size = fileSize(m.size)
  const pick = (): void => {
    // 고른 뒤 복사하는 동안 얼마나 했는지 보이게 곧바로 다시 읽는다
    run(() => api.voice.pickModel())
  }
  const erase = async (): Promise<void> => {
    const message = tr('새로 받아쓸 수 없습니다. 이미 받아쓴 글은 남아 있고 찾을 수 있습니다. 다시 쓰려면 파일을 다시 골라야 합니다.')
    if (await confirm({ title: tr('받아쓰기 파일을 지울까요?'), message, confirmLabel: tr('파일 지우기'), danger: true }))
      await api.voice.removeModel()
  }
  if (m.copied !== null) {
    const percent = Math.floor((m.copied / m.size) * 100)
    return {
      desc: tr('파일을 복사하며 맞는지 확인하는 중입니다 · {percent}%', { percent }),
      block: (
        <div className={s.copy}>
          <div
            className={s.bar}
            role="progressbar"
            aria-label={tr('받아쓰기 파일')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            style={{ '--p': m.copied / m.size } as CSSProperties}
          >
            <i />
          </div>
          <Button onClick={() => run(() => api.voice.cancelModel())}>{tr('그만두기')}</Button>
        </div>
      )
    }
  }
  if (m.ready && !m.fail) {
    const have = tr('{size}를 쓰고 있습니다. 이 컴퓨터에만 두고 백업과 맞추기에는 넣지 않습니다.', { size })
    return {
      desc: unsupported ? `${tr('메모리가 모자라 이 컴퓨터에서는 쓸 수 없습니다.')} ${have}` : have,
      control: (
        <>
          {unsupported && <Button onClick={() => run(() => api.voice.hear(null, 'retry'))}>{tr('다시 해 보기')}</Button>}
          <Button onClick={() => run(erase)}>{tr('파일 지우기…')}</Button>
        </>
      )
    }
  }
  const got = fileSize(m.got ?? 0)
  const bad =
    m.fail &&
    {
      size: tr('다른 파일입니다. {want}여야 하는데 고른 파일은 {got}입니다.', { want: size, got }),
      hash: tr('크기는 맞지만 내용이 다릅니다. 받거나 옮기다가 깨졌을 수 있으니 다시 받으세요.'),
      space: tr('디스크에 자리가 모자랍니다. {want}가 필요한데 {got}만 남았습니다.', { want: size, got }),
      read: tr('고른 파일을 읽지 못했습니다. 다시 고르세요.'),
      write: tr('파일을 이 컴퓨터에 두지 못했습니다. 다시 고르세요.')
    }[m.fail]
  return {
    ...(!bad && {
      desc: tr(
        '이 파일을 넣으면 녹음을 글로 받아써, 그 말을 언제 했는지 찾아 다시 들을 수 있습니다. DotMemo는 인터넷을 쓰지 않으므로 인터넷이 되는 컴퓨터에서 받아 옮겨야 합니다.'
      )
    }),
    block: (
      <>
        {bad && (
          <p className={s.bad} role="alert">
            <CircleAlert size={15} />
            {bad}
          </p>
        )}
        {m.fail !== 'space' && <Card size={size} />}
        <div>
          <Button variant={m.fail === 'space' ? undefined : 'primary'} onClick={pick}>
            {m.fail ? tr('다시 고르기…') : tr('파일 고르기…')}
          </Button>
        </div>
      </>
    )
  }
}

function Card({ size }: { size: string }): ReactElement {
  const copy = async (): Promise<void> => {
    await api.clipboard.write({ text: `https://${SPEECH_FROM}` })
    toast(tr('주소를 복사했습니다.'))
  }
  return (
    <dl className={s.card}>
      <dt>{tr('파일 이름')}</dt>
      <dd>
        <code>{SPEECH_MODEL.file}</code>
      </dd>
      <dt>{tr('크기')}</dt>
      <dd>{size}</dd>
      <dt>{tr('받는 곳')}</dt>
      <dd data-act>
        <code>{SPEECH_FROM}</code>
      </dd>
      <Button size="sm" onClick={() => void copy().catch(toastError)}>
        {tr('주소 복사')}
      </Button>
    </dl>
  )
}
