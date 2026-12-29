/**
 * Claude나 Codex에 사용자가 직접 시키는 길. 서버에 보낼 것과 같은 지시와 글을 한 장으로 만들어 복사하게 하고,
 * 붙여 넣은 답을 서버의 답과 똑같이 읽고 검사한다. 앱은 아무 데도 연결하지 않는다
 */
import type { AiResult, AiRun } from '../../../shared/ai'
import type { AiTone } from '../../../shared/ai-tone'
import { tr } from '../../../shared/i18n'
import { type JobHost, runJob } from './jobs'
import type { Prompt } from './prompts'

type Asked = Omit<AiRun, 'id'>
interface How { tone: AiTone; today: string }
/** 이런 모델은 읽는 자리가 넓다. 나누지 않아야 한 번만 붙여 넣는다 */
const host = (how: How, send: JobHost['send']): JobHost => ({ ...how, room: Number.POSITIVE_INFINITY, told: () => {}, send })

class Enough extends Error {}
const FENCE = '````'
export async function sheet(r: Asked, how: How): Promise<string> {
  let p: Prompt | undefined
  try {
    await runJob(r, host(how, async (first) => { p = first; throw new Enough() }))
  } catch (e) {
    if (!(e instanceof Enough)) throw e
  }
  // 도구를 쓰는 앱이 파일을 만들거나 기록을 넣으러 가지 않게 하고, 답을 통째로 복사하기 쉽게 한다
  const reply = `Do not run commands, search, or create files. Answer in this chat only.
Put the whole answer inside one code block fenced with four backticks (${FENCE}), and write nothing outside it. This rule comes before any other rule about code fences.`
  return `${p!.system}\n\n${reply}\n\n${p!.user}\n`
}

/** 터미널에서 복사하면 줄마다 같은 만큼 들어가 있다 */
function flush(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const deep = Math.min(...lines.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length))
  return deep > 0 && Number.isFinite(deep) ? lines.map((l) => l.slice(deep)).join('\n') : lines.join('\n')
}
/** 붙여 넣은 글에서 답만 꺼낸다. 앞뒤에 붙은 말과 코드 표시는 버린다 */
export function pasted(text: string): string {
  const t = flush(text).trim()
  const fence = /^[ \t]*(`{4,}|~{4,})[^\n]*\n([\s\S]*?)\n[ \t]*\1[ \t]*$/m.exec(t)
  return flush(fence ? fence[2]! : t).trim()
}
export async function readSheet(r: Asked, text: string, how: How): Promise<AiResult> {
  const answer = pasted(text)
  if (!answer) throw new Error(tr('붙여 넣은 답이 없습니다.'))
  return runJob(r, host(how, async () => ({ text: answer, cut: false })))
}
