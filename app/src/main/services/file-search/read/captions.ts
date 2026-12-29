/** 자막 모양의 글(vtt, srt). 회의 녹음의 받아쓴 글도 이 모양이다. 줄마다 시작하는 초를 시트의 행 번호 칸에 둔다 */
import { readCues } from '../../../../shared/tools/captions'
import { SECOND } from '../../../../shared/tools/video-project'
import { placed, type Reader } from './part'
import { readPlainText } from './plain'

export const readCaptions: Reader = async (file, out) => {
  const { text, cut } = await readPlainText(file)
  const chunks = placed(out, { place: 'time' })
  for (const cue of readCues(text))
    for (const line of cue.text.split('\n')) if (!chunks.line(line, Math.floor(cue.from / SECOND))) return cut
  chunks.end()
  return cut
}
