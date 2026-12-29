/** 처음 받아쓸 때 한 번의 안내: 오래 걸리고, 틀린 글이 멀쩡하게 읽히고, 글도 첨부로 남는다 */
import { Ear, FileText, Hourglass } from 'lucide-react'
import type { ReactElement } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { voiceLong } from '../../../../../../shared/tools/voice'
import { Button, Dialog } from '../../../../ui'
import { iconOf } from '../../home/icons'
import s from '../ask.module.css'
import own from './ask.module.css'

/** 녹음 길이의 1배와 4배를 5분 단위로 올린다 */
const about = (ms: number): string => voiceLong(Math.ceil(ms / 300_000) * 300_000)
/** 짧은 녹음은 1배와 4배가 같은 값이 되어 하나만 적는다 */
function long(duration: number): string {
  const [from, to] = [about(duration), about(duration * 4)]
  const x = { length: voiceLong(duration), from, to }
  return from === to
    ? tr('컴퓨터에 따라 녹음 길이의 1~4배입니다. 이 녹음({length})이면 {to}쯤 걸립니다. 그동안 다른 일을 하거나 앱을 꺼도 됩니다. 다시 켜면 이어서 합니다.', x)
    : tr(
        '컴퓨터에 따라 녹음 길이의 1~4배입니다. 이 녹음({length})이면 {from}에서 {to}쯤 걸립니다. 그동안 다른 일을 하거나 앱을 꺼도 됩니다. 다시 켜면 이어서 합니다.',
        x
      )
}

export default function AskText({ duration, go, quit }: { duration: number; go(): void; quit(): void }): ReactElement {
  return (
    <Dialog title={tr('녹음에서 말 찾기')} width={480} bare onClose={quit} className={s.ask}>
      <header>
        <img src={iconOf('voice') ?? undefined} alt="" width={48} height={48} draggable={false} />
        <div>
          <h2>{tr('녹음에서 말 찾기')}</h2>
          <p>{tr('이 컴퓨터에서 처음 한 번만 알립니다.')}</p>
        </div>
      </header>
      <ul>
        <li>
          <Hourglass size={18} />
          <b>{tr('오래 걸립니다')}</b>
          <p>{long(duration)}</p>
        </li>
        <li>
          <Ear size={18} />
          <b>{tr('틀린 글이 멀쩡하게 읽힙니다')}</b>
          <p>{tr('회의록으로 쓰지 말고, 그 말을 언제 했는지 찾아 다시 듣는 데 쓰세요.')}</p>
          <dl className={own.pair} lang="ko">
            <dt>{tr('한 말')}</dt>
            <dd>
              설비 점검은 <em>23일 오전</em>으로 옮겼습니다.
            </dd>
            <dt>{tr('받아쓴 글')}</dt>
            <dd>
              설비 점검은 <em>2025년</em>으로 옮겼습니다.
            </dd>
          </dl>
        </li>
        <li>
          <FileText size={18} />
          <b>{tr('글도 이 기록에 첨부 파일로 남습니다')}</b>
          <p>
            {tr('인터넷으로 보내지 않습니다. 녹음처럼 백업에 들어가고, 맞추기를 켜면 맞추기 폴더에도 들어갑니다. 그 폴더를 함께 보는 사람도 읽을 수 있습니다.')}
          </p>
        </li>
      </ul>
      <footer>
        <Button onClick={quit}>{tr('취소')}</Button>
        <Button variant="primary" autoFocus onClick={go}>
          {tr('받아쓰기 시작')}
        </Button>
      </footer>
    </Dialog>
  )
}
