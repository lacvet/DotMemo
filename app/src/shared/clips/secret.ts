/**
 * 비밀번호나 열쇠로 보이는 글인가. 순수 함수. 모양만으로는 다 잡지 못하고(기호 없는 비밀번호는 절반쯤 지나간다),
 * 잘못 잡기도 한다. 그래서 잡은 것은 버리지 않고 잠깐 가려 둔다
 */

/** 어디에 있든 잡는다: 이름표가 붙은 값 */
const LABEL = String.raw`(?:비밀 ?번호|비번|패스워드|암호|\b(?:password|passwd|pwd|pw|secret|token|api[_ -]?key|access[_ -]?key))`
const LABELED = new RegExp(String.raw`${LABEL}\s*[:=]\s*[!-~]{4,}`, 'i')
/** ':'나 '=' 없이 빈칸만 있으면, 뒤의 덩어리에 숫자나 기호가 있을 때만. password reset은 두고 암호 view1234!는 잡는다 */
const SPACED = new RegExp(String.raw`${LABEL}[ \t]+(?=[!-~]*[\d!@#$%^&*~+=|\\])[!-~]{4,}(?!\S)`, 'i')
/** 개인 열쇠 묶음, 알려진 머리말의 열쇠, 이름과 비밀번호를 적은 주소, Bearer 값 */
const KEYS = [
  /-----BEGIN [A-Z0-9 ]{0,30}PRIVATE KEY(?: BLOCK)?-----/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{30}|github_pat_\w{30}|A[KS]IA[0-9A-Z]{16}|sk-[\w-]{20}|xox[abprs]-[\w-]{10}|AIza[\w-]{35}|glpat-[\w-]{20})/,
  /\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]/,
  /\bBearer\s+[\w.~+/-]{20}/
]

/** 앞머리가 글자 묶음이라 긴 글에서 느리다. '://'가 있을 때만 본다 */
const SIGNED = /\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s/:@]{1,100}:[^\s/@]{1,200}@/i

/** 빈칸 없는 한 덩어리의 글자만 모양을 본다 */
const WORD = /^[!-~]{6,64}$/
/** 모양이 비슷해도 비밀번호가 아닌 것 */
const PLAIN = [
  /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:)/i,
  /^[^@]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}$/,
  /^(?:[A-Za-z]:\\|\\\\|\.{0,2}\/|~\/)/,
  /\.(?:xlsx?|xlsm|docx?|pptx?|pdf|hwpx?|txt|csv|tsv|zip|png|jpe?g|gif|svg|md|json|xml|log|exe|dll|py|js|ts|html?)$/i,
  // 수식, 식과 값(Vd=5.1V), 칸 주소, 색
  /^=/,
  /^[A-Za-z_][\w.@()[\]/-]*[<>]?=[^=]*\d[A-Za-z%]{0,4}$/,
  /^\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?$/,
  /^#(?:[0-9a-fA-F]{3}){1,2}$/,
  // 숫자, 날짜, 시각, 치수와 범위(3*4mm, 10~20um)
  /^[\d.,:/+\-()%~]+[A-Za-z%]{0,4}$/,
  /^\d+(?:\.\d+)?[A-Za-z]{0,3}(?:[*x×+~:/-]\d+(?:\.\d+)?[A-Za-z%]{0,3})+$/,
  // 금액, MAC 주소(이름표가 있어도), 이름@버전(점이 든 버전만: admin@1234는 비밀번호일 때가 많다)
  /^[+-]?[$€£¥]\d[\d,]*(?:\.\d+)?[KMB]?(?:\/[A-Za-z]+)?$/,
  /(?:^|[:=])[0-9A-Fa-f]{2}([:-])(?:[0-9A-Fa-f]{2}\1){4}[0-9A-Fa-f]{2}$/,
  /^(?:@[\w.-]+\/)?[\w.-]+@[~^]?v?\d+(?:\.\d+)+(?:[-+][\w.]+)?$/,
  // 비밀번호 말이 아닌 이름의 이름:값. 비밀번호 말은 LABELED가 먼저 잡는다
  /^[A-Za-z][\w.-]{0,20}:[\w./%+-]+;?$/,
  // 대입과 첨자가 든 코드 조각(a[i]+=1; if(n==0){ count+=step;)
  /^[\w.$]+(?:\[[^[\]]*\]|\([^()]*\))+.*[;{]$/,
  /^[A-Za-z_][\w.]*(?:\[\w*\])*(?:[+\-*/%]=|[=!]=)[\w.]+;?$/,
  // 부르는 말(@kim01, #issue12)과 부르는 코드(rows[0], sum(a1))
  /^[@#][\w.-]+$/,
  /^[A-Za-z_]\w*(?:\.\w+)*(?:\[[^\]]*\]|\([^()]*\))+;?$/,
  /^[A-Za-z]+[!?.,;:]+$/
]
/** 6자씩 셋 넘게 이은 모양. 브라우저와 암호 앱이 만든다 */
const GROUPS = /^[A-Za-z0-9]{6}(?:-[A-Za-z0-9]{6}){2,}$/
/** 업무의 글에는 드문 기호. - _ . ( ) /는 품번과 파일 이름에 흔해 세지 않는다 */
const RARE = /[!@#$%^&*?~+=|;:<>{}[\]'"`\\,]/g
const classes = (s: string): number => (/[a-z]/.test(s) ? 1 : /[A-Z]/.test(s) ? 2 : /\d/.test(s) ? 3 : 4)

/** 낱말이 아니라 마구 섞은 것처럼 보이는가 */
function mixed(s: string): boolean {
  let turns = 0
  for (let i = 1; i < s.length; i++) if (classes(s[i]!) !== classes(s[i - 1]!)) turns++
  return turns >= s.length / 3 && !/[a-z]{4}/.test(s)
}

const count = (s: string, re: RegExp): number => s.match(re)?.length ?? 0

function shaped(word: string): boolean {
  if (PLAIN.some((re) => re.test(word))) return false
  // 끝의 %는 숫자 앞이 글자가 아닐 때 단위다(99.5%, P3_99.5%). Cloud414%의 %는 기호다
  const s = word.replace(/(?<=(?<![A-Za-z\d.])\d+(?:\.\d+)?)%$/, '')
  const [lower, upper, digit] = [/[a-z]/.test(s), /[A-Z]/.test(s), /\d/.test(s)]
  if (GROUPS.test(s)) return lower && (upper || digit)
  const rare = new Set(s.match(RARE))
  if (rare.size) {
    if (lower && (digit || upper)) return true
    if (upper && digit) return s.length >= 12
    return digit && rare.size >= 2 && s.length >= 8
  }
  if (!lower || !upper || !digit || s.length < 12) return false
  if (/[-_.]/.test(s)) {
    // 소문자가 하나뿐이면 섞인 품번이다(LTPO-TFT_v3.2)
    if (count(s, /[a-z]/g) < 2) return false
    if (/^[\w-]+$/.test(s) && count(s, /[A-Z]/g) >= 2 && count(s, /\d/g) >= 2) return true
  }
  return mixed(s)
}

export function looksSecret(text: string): boolean {
  if (LABELED.test(text) || SPACED.test(text) || KEYS.some((re) => re.test(text)) || (text.includes('://') && SIGNED.test(text))) return true
  // 긴 글은 다듬지 않는다
  if (text.length > 300) return false
  // 한두 줄 더 있어도 줄마다 한 덩어리면 줄마다 본다. 아이디와 비밀번호를 함께 복사하는 일이 많다
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  return lines.length <= 3 && lines.every((line) => !/\s/.test(line)) && lines.some((line) => WORD.test(line) && shaped(line))
}
