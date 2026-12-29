/** 모델에게 시키는 말투와, 기계가 쓴 티가 나지 않게 쓰는 법 */
import type { AiTone } from '../../../shared/ai-tone'

const TONE: Record<Exclude<AiTone, 'keep'>, string> = {
  formal: 'formal and polite. In Korean end every sentence with -습니다/-합니다 (점검했습니다. 확인이 필요합니다.); in Japanese use です・ます; in other languages write full, courteous business sentences.',
  polite: 'friendly and polite. In Korean end every sentence with -아요/-어요/-해요 (점검했어요. 확인이 필요해요.); in Japanese use soft です・ます; in other languages write warm, simple sentences.',
  plain: 'plain written style. In Korean end every sentence with -다 (점검했다. 확인이 필요하다.); in Japanese use だ・である; in other languages write neutral, direct sentences.',
  brief: 'short report style. Write phrases, not full sentences, one fact per bullet line. In Korean end with a noun or -함/-됨/-임 (점검 완료. 2호기 압력 초과. 재점검 필요함.) and never with -다 or -요; in Japanese use 体言止め; in other languages use concise note phrases.'
}
export const toneRule = (tone: AiTone, unless = ''): string => tone === 'keep' ? '' :
  `\nTone${unless}: ${TONE[tone]} Use this one tone from start to end, even where the source is written differently. It applies to sentences only: headings, table cells, tasks, code, names and words quoted from someone stay as they are. Never change a fact to fit the tone.`

/** 기계가 쓴 티를 덜어 낸다. 사실과 확신의 정도는 그대로 둔다 */
export const NATURAL = `
Write the way a careful colleague would. Say who did what with active verbs, keep one idea in a sentence, and mix short and longer sentences. Leave out filler, praise and stock openings or closings. In Korean avoid translated phrasing (repeated ~에 대해, ~를 통해, ~에 있어서, ~되어지다, ~에 의해), stock phrases (결론적으로, 이를 통해, ~할 때입니다) and starting sentence after sentence with 또한 or 따라서. Keep how certain the text is: never turn a guess, a possibility or a duty into a plain fact.`
