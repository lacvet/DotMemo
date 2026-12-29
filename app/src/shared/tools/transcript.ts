/**
 * 받아쓴 글: 낱말을 줄로 나누고, 녹음 곁의 .vtt로 적고 읽는다.
 * 앱이 없어도 열리는 표준 자막 형식이다. 날짜, 컴퓨터, 기록의 제목은 적지 않아 같은 글이면 어디서 만들어도 바이트까지 같다
 */
import { readCues, writeCues } from './captions'
import { SPEECH_MODEL, type SpeechGap, type Word } from './speech'
import { SECOND } from './video-project'

/** 시각은 ms */
export interface Line {
  from: number
  to: number
  text: string
}
export interface Gap {
  kind: SpeechGap
  from: number
  to: number
}
export interface Transcript {
  lines: Line[]
  gaps: Gap[]
}

/** 쉰 시간(ms). 초의 소수는 셈하면 어긋나 ms로 견준다 */
const PAUSE = 1200
const LONG = 80
const END = /[.?!。？！]$/
/** 낱말 사이를 띄지 않는 글자: 한자, 가나와 그 문장부호 */
const TIGHT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー、。，；：？！「」『』（）]/u
const HANGUL = /\p{Script=Hangul}/u
/** 쉼표에서도 나눌 만큼 길다. 일본어와 중국어는 낱말마다 끊을 곳이 없어 이것이 없으면 말 가운데에서 끊긴다 */
const ENOUGH = 50
const COMMA = /[、，；,;：:]$/

/** 앞뒤 글자를 보고 띄어 잇는다. 한글과 만나는 자리는 늘 띈다 */
function join(words: readonly Word[]): string {
  let out = ''
  for (const { text } of words) {
    const [a, b] = [[...out].at(-1) ?? '', [...text][0] ?? '']
    const tight = (TIGHT.test(a) || TIGHT.test(b)) && !HANGUL.test(a) && !HANGUL.test(b)
    out += out && !tight ? ` ${text}` : text
  }
  return out
}

/** 문장 끝에서, 1.2초 넘게 쉬면, 80자를 넘으면 나눈다. 한국어에서는 잴 때 쓴 것(speech-bench/split_lines.py)과 같다 */
export function splitWords(words: readonly Word[]): Line[] {
  const out: Line[] = []
  let line: Word[] = []
  let length = 0
  const push = (): void => {
    if (!line.length) return
    out.push({ from: Math.round(line[0]!.start * 1000), to: Math.round(line.at(-1)!.end * 1000), text: join(line) })
    line = []
    length = 0
  }
  for (const word of words) {
    if (line.length && (Math.round((word.start - line.at(-1)!.end) * 1000) > PAUSE || length > LONG)) push()
    line.push(word)
    length += [...word.text].length + 1
    if (END.test(word.text) || (length > ENOUGH && COMMA.test(word.text) && line.some((w) => TIGHT.test(w.text[0] ?? '')))) push()
  }
  push()
  return out
}

const two = (n: number): string => String(n).padStart(2, '0')
const clock = (ms: number): string =>
  `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)}.${String(Math.floor(ms % 1000)).padStart(3, '0')}`
const ticks = (ms: number): number => ms * (SECOND / 1000)
const HEAD = 'WEBVTT\n\n'
const GAP = /^NOTE sntn-gap (quiet|unheard) (\d+):(\d\d):(\d\d)\.(\d{3}) (\d+):(\d\d):(\d\d)\.(\d{3})\s*$/gm

export function writeTranscript({ lines, gaps }: Transcript): string {
  // 빈 곳은 자막이 아니라 메모로 적는다. 화면이 말로 보이고 찾기에는 걸리지 않는다
  const notes = [`NOTE sntn-transcript 1\nmodel: ${SPEECH_MODEL.label}\n`, ...gaps.map((g) => `NOTE sntn-gap ${g.kind} ${clock(g.from)} ${clock(g.to)}\n`)]
  const cues = writeCues(lines.map((l) => ({ from: ticks(l.from), to: ticks(l.to), text: l.text })), 'vtt').slice(HEAD.length)
  return `${HEAD}${notes.join('\n')}${cues ? `\n${cues}` : ''}`
}

const msOf = (h: string, m: string, s: string, f: string): number => (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000 + Number(f)

/** 깨진 파일은 읽을 수 있는 만큼만 준다 */
export function readTranscript(file: string): Transcript {
  const text = file.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
  return {
    lines: readCues(text).map((c) => ({ from: Math.round(c.from / (SECOND / 1000)), to: Math.round(c.to / (SECOND / 1000)), text: c.text })),
    gaps: [...text.matchAll(GAP)].map((g) => ({ kind: g[1] as SpeechGap, from: msOf(g[2]!, g[3]!, g[4]!, g[5]!), to: msOf(g[6]!, g[7]!, g[8]!, g[9]!) }))
  }
}

/** 녹음과 확장자만 다른 이름이 그 녹음의 글이다 */
export const transcriptName = (voice: string): string => voice.replace(/\.m4a$/i, '.vtt')
export const isTranscriptName = (name: string): boolean => /^voice_\d{8}_\d{6}_[0-9a-f]{8}(?:[ _(\d).]*|_[0-9a-f]{8})\.vtt$/i.test(name)
/** 같은 녹음에서 나온 이름들이 함께 가지는 앞부분 */
export const recordingKey = (name: string): string => name.slice(0, 'voice_00000000_000000_00000000'.length).toLowerCase()
