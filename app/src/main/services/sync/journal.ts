/** 두 컴퓨터가 같은 날의 일지를 각자 만들었을 때 합칠 글 */
import { todaySeed } from '../../repos/entries'

type Form = 'ko' | 'iso'
/** 일지의 제목 줄. same: 앱이 넣은 그대로다 */
interface Head { form: Form | null; at: number; same: boolean }

/**
 * 앱이 넣은 줄이 그대로 있으면 그것이고, 없으면 날짜가 든 첫 제목이다. 사람이 그 위에 `# 2026-12-23 업무 일지`처럼 적은 것을 앱이 넣은 줄로 보면 안 된다.
 * 기록의 제목이 `2026년 12월 23일`이면 한국어 화면에서 만든 일지다. 거기에 있는 `# 2026-12-23`은 사람이 고친 것이다
 */
function headOf({ title, text }: Side, titles: Record<Form, string>): Head {
  // 코드 안의 주석은 제목이 아니다. 자리는 그대로 두고 지워서 찾는다
  const bare = text.replace(/^(```|~~~)[\s\S]*?(?:^\1|$(?![\s\S]))/gm, (x) => x.replace(/[^\r\n]/g, ' '))
  for (const form of title === titles.ko ? (['ko'] as const) : (['ko', 'iso'] as const)) {
    const m = new RegExp(`^# ${titles[form]}$`, 'm').exec(bare)
    if (m) return { form, at: m.index, same: true }
  }
  for (const m of bare.matchAll(/^#{1,6} [^\r\n]*/gm)) {
    const form = m[0].includes(titles.ko) ? 'ko' : m[0].includes(titles.iso) ? 'iso' : null
    if (form) return { form, at: m.index, same: false }
  }
  return { form: null, at: 0, same: false }
}
/** 두 쪽을 견줄 모양. 한쪽만 고쳤으면 그쪽의 모양이고, 둘 다 그대로면 하나라도 `2026-12-23`일 때 그 모양이다 */
function formOf(a: Head, b: Head): Form {
  if (a.same && b.same) return a.form === 'ko' && b.form === 'ko' ? 'ko' : 'iso'
  // 둘 다 고쳤으면 5.21까지의 앱과 똑같이 합친다. 두 앱이 동시에 다르게 합치면 글이 되풀이된다
  if (!a.same && !b.same) return 'ko'
  return (a.same ? (b.form ?? a.form) : (a.form ?? b.form))!
}

/** 한쪽의 일지. title은 기록의 제목이다 */
export interface Side { title: unknown; text: string }
/**
 * 화면의 언어가 다르면 첫 줄만 다르다: `# 2026년 12월 23일`과 `# 2026-12-23`. 그 차이를 서로 다르게 고친 것으로 보면 사본이 생긴다.
 * 그래서 기준과 고치지 않은 첫 줄을 한 모양으로 맞춘 뒤 합친다. 사람이 고친 첫 줄은 바꾸지 않는다.
 * 한국어 화면끼리는 5.21까지의 앱과 똑같이 합친다.
 */
export function journalTexts(date: string, a: Side, b: Side): [base: string, a: string, b: string] {
  const seeds = { ko: todaySeed(date, 'ko'), iso: todaySeed(date, 'en') }
  const titles = { ko: seeds.ko.title, iso: seeds.iso.title }
  const heads = [headOf(a, titles), headOf(b, titles)] as const
  const form = formOf(...heads)
  const to = ({ text }: Side, h: Head): string =>
    h.same && h.form !== form ? `${text.slice(0, h.at)}# ${titles[form]}${text.slice(h.at + 2 + titles[h.form!].length)}` : text
  return [seeds[form].content, to(a, heads[0]), to(b, heads[1])]
}
