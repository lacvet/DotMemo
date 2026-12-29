/** AI가 읽을 안내. 앱이 설치된 자리를 적는다 */
import { createHash } from 'node:crypto'
import { AGENT_SKILL } from '../../../shared/agent-guide'
import { APP_NAME, OLD_NAME } from '../../../shared/app-name'

export const MARK = '<!-- DotMemo에서 만든 파일입니다. 고치면 다음에 넣을 때 바뀝니다. -->'
/** 앱의 예전 이름으로 넣은 파일도 우리가 만든 것이다 */
export const ours = (text: string): boolean => text.includes(MARK) || text.includes(MARK.replace(APP_NAME, OLD_NAME))
export const SKILL = AGENT_SKILL
/** 1.3.0까지의 스킬 이름. 다시 넣을 때 치운다 */
export const OLD_SKILL = 'snotion-record'
/** 저장소의 Docs/ai에서 손으로 복사해 넣던 안내(표시가 없다). 한 글자도 고치지 않은 것만 우리 것으로 본다 */
const COPIED: ReadonlySet<string> = new Set([
  '0f02481c51219616248216fd0195a578079c325c5b14b9dc6785c2121afd1471', 'f09cd6137010b047720e99a2e64a6b9846248c5dfa3aecd5242cc54460a0480f',
  '757a582ef435af1bd74019b12ea9b5d6d4a45c744fd9c93817ac3053e4579e97'
])
const sha = (text: string): string => createHash('sha256').update(text).digest('hex')
export const copied = (text: string): boolean => COPIED.has(sha(text))
/** 5.33.0부터 1.3.0까지 앱이 쓴 두 판. 앱의 자리를 적은 줄을 뺀 글로 센다 */
const WROTE: ReadonlySet<string> = new Set([
  'b8536f9db1f907906fb2d2ed8ccb20001ec9907bff29d76a3dcd96bba7fb1593', '5a3cf9a18a5aea9c873caf68583b0c702b691d0091c2cc12b3a4b590ce52316f'
])
/** 1.4.0부터는 맨 끝에 글의 지문을 적어, 다음 버전이 사용자가 고쳤는지 안다 */
const SUM = /\n<!-- dotmemo:sum ([0-9a-f]{16}) -->\n$/
const seal = (text: string): string => `${text}\n<!-- dotmemo:sum ${sha(text).slice(0, 16)} -->\n`
/** 우리가 쓴 뒤 한 글자도 바뀌지 않았다. 묻지 않고 바꾸거나 지워도 되는 것은 이것뿐이다 */
export const untouched = (text: string): boolean => {
  const sum = SUM.exec(text)
  return sum ? sha(text.slice(0, sum.index)).startsWith(sum[1]!) : copied(text) || (ours(text) && WROTE.has(sha(placed(text).rest)))
}

export interface Place {
  platform: NodeJS.Platform
  /** 맥은 .app, 윈도우는 .exe의 자리 */
  app: string
}
const how = ({ platform, app }: Place): string => platform === 'darwin'
  ? `\`open -g -a "${app}" "<파일의 전체 경로>"\`. 보고 있던 창을 가리지 않는다.`
  : platform === 'win32'
    ? `PowerShell에서 \`Start-Process -FilePath '${app.replace(/'/g, "''")}' -ArgumentList '"<파일의 전체 경로>"'\``
    : `\`"${app}" "<파일의 전체 경로>"\``

/** 안내에 적힌 앱의 자리. 자리만 다르고 글이 같은지 볼 때 쓴다 */
export const placed = (text: string): { app: string | null; rest: string } => {
  const line = /^3\. 앱으로 연다: .*$/m.exec(text)?.[0] ?? ''
  const app = /-a "([^"]+)"/.exec(line)?.[1] ?? /-FilePath '((?:[^']|'')+)'/.exec(line)?.[1]?.replace(/''/g, "'") ?? /`"([^"]+)"/.exec(line)?.[1] ?? null
  return { app, rest: text.replace(SUM, '').replace(line, '') }
}

export const body = (at: Place): string => `# DotMemo에 기록, 일정, 할 일, 일지, 연차 넣기

마크다운 파일을 만들어 DotMemo로 연다. 앱이 머리글의 \`dotmemo:\`를 보고 알맞은 곳에 넣는다. 인터넷은 쓰지 않는다.
글은 사용자가 쓰는 언어로 적는다. (Write the note in the user's language.)

| 사용자가 바라는 것 | \`dotmemo:\` |
|---|---|
| 작업 정리, 회의 내용, 메모를 새 기록으로 | \`note\` |
| 회의, 약속, 출장처럼 달력에 보일 것 | \`event\` |
| 할 일, 그날 일지에 덧붙일 글 | \`journal\` |
| 연차, 반차, 반반차 | \`leave\` |

## 차례

1. 쓸 내용을 모은다. "오늘 작업"이면 이 대화에서 한 일과 오늘의 \`git log --since=midnight --oneline\`을 본다. 하지 않은 일이나 확인하지 않은 결과를 했다고 적지 않는다.
2. 임시 폴더에 새 \`.md\` 파일을 UTF-8로 쓴다. 기록, 일정, 연차는 파일 하나에 하나씩 넣는다. 일정이 셋이면 파일도 셋이다. 일지에는 할 일과 글 여러 줄을 한 번에 넣어도 된다.
3. 앱으로 연다: ${how(at)}
   그 자리에 앱이 없으면 열지 말고, DotMemo의 설정 → AI에서 안내를 다시 넣으라고 알린다.
4. 파일 옆에 생기는 \`<파일 이름>.md.result.txt\`를 10초까지 기다려 읽는다. 첫 줄이 \`OK\`면 넣은 것이고, \`ERROR\`면 아무것도 넣지 않은 것이다. 까닭을 고쳐 새 파일로 다시 한다.
   생기지 않으면 앱이 잠겨 있거나 아직 켜지는 중이다. 넣었다고 말하지 말고, 앱을 열어 확인해 달라고 한다.
5. 결과에 적힌 제목과 날짜, 프로젝트를 한 줄로 알린다. 새 프로젝트가 생겼으면 그것도 알린다.

## 기록 — note

\`\`\`markdown
---
dotmemo: note
title: 작업 정리 - 로그인 오류 고침
date: 2026-12-27
project: 고객 포털
tags: [작업기록, 개발]
---
## 한 일
- 로그인이 두 번 되던 오류를 고쳤다. 원인은 버튼을 빨리 두 번 누를 때였다.

## 정한 것
- 버튼은 응답이 올 때까지 누를 수 없게 한다.

## 할 일
- [x] 로그인 버튼 고치기 ✅ 2026-12-27
- [ ] 회원 가입 화면도 같은지 보기 >2026-12-29
- [ ] 배포 날짜 정하기
\`\`\`

\`정한 것\`이라는 제목 아래의 목록은 앱의 ‘정한 것’ 화면에, 할 일은 ‘할 일’ 화면에 모인다.

## 일정 — event

시각이 있으면 \`start\`와 \`end\`를, 며칠 이어지면 \`until\`에 마지막 날을 적는다. 둘 다 없으면 하루 종일이다. 적을 말이 없으면 머리글만 둔다.

\`\`\`markdown
---
dotmemo: event
title: 설비 점검 회의
date: 2026-12-30
start: "14:00"
end: "15:30"
project: 고객 포털
---
## 이야기할 것
- 점검 순서
\`\`\`

\`\`\`markdown
---
dotmemo: event
title: 부산 출장
date: 2027-01-04
until: 2027-01-06
---
- 묵는 곳과 만날 사람
\`\`\`

## 할 일과 일지 — journal

그날 일지의 끝에 덧붙인다. 적혀 있던 글은 바뀌지 않는다. \`date\`를 빼면 오늘이다. 언제까지 할 일은 일정이 아니라 여기에 할 일로 넣는다.

\`\`\`markdown
---
dotmemo: journal
date: 2026-12-29
---
- [ ] 견적서 보내기 >2026-12-31
- [ ] 업체 전화 @정서연 14:00-15:00 >2026-12-30
- [ ] 주간 보고 (매주 금) >2027-01-01
- 오후에 점검 결과를 받았다.
\`\`\`

- 할 일의 차례는 \`- [ ] 이름 @맡은사람 시각 (반복) >기한\`이다. 필요한 것만 적고 기한은 줄의 맨 끝에 쓴다. 시각은 \`14:00\`이나 \`14:00-15:00\`이다. 끝낸 일은 \`- [x] 이름 ✅ 끝낸 날\`이다.
- 반복은 한국어로 이 가운데 하나를 적는다: \`매일\`, \`평일마다\`, \`매주 월·수\`, \`2주마다\`, \`매달 15일\`, \`매달 말일\`, \`매년\`. 반복에는 기한이 있어야 한다.

## 연차 — leave

\`leave\`는 \`연차\`, \`오전 반차\`, \`오후 반차\`, \`반반차\` 가운데 하나다. 여러 날이면 \`until\`을 적는다. 주말과 공휴일은 앱이 뺀다.

\`\`\`markdown
---
dotmemo: leave
leave: 연차
date: 2027-01-11
until: 2027-01-12
memo: 이사
---
\`\`\`

## 읽기 좋게 쓰기

사용자는 바쁘다. 처음 다섯 줄만 읽어도 무슨 일인지 알게 쓴다. 짧은 메모, 할 일, 일정에는 이 틀을 쓰지 않고 한두 줄로 적는다.

- **결론을 맨 앞에** 한두 문장으로 적는다. 그 아래에 까닭과 자세한 것을 둔다.
- 제목은 \`##\`부터 쓰고 3~5개로 나눈다. \`title\`은 앱이 따로 보여 주니 본문에 되풀이하지 않는다. 쓸 것이 없는 제목은 뺀다.
- 목록 한 줄에는 한 가지만 적고, 한 묶음은 7줄 안으로 한다. 꼭 볼 낱말만 굵게 한다.
- 둘 이상을 견주거나 값이 여럿이면 표로 쓴다. 열은 4개 안으로 한다.
- 놓치면 안 되는 것 하나는 \`> [!WARNING] 제목\` 아래 \`> 내용\`으로 적는다. \`NOTE\`, \`TIP\`, \`IMPORTANT\`, \`SUCCESS\`도 된다. 한 기록에 두 개를 넘기지 않는다.
- 명령, 로그, 코드는 코드 블록에 넣고, 길면 \`<details><summary>로그</summary>\`로 접는다.
- 숫자, 날짜, 파일 이름은 정확히 적는다. 확인하지 않은 것은 확인하지 않았다고 적는다. 사용자가 말하지 않은 할 일이나 결정을 지어내지 않는다.
- 이모지와 장식 줄을 넣지 않는다.

차례의 본: 작업 정리는 결론 → 한 일 → 정한 것 → 확인하지 못한 것 → 할 일. 회의는 결론 → 이야기한 것 → 정한 것 → 할 일. 보고서는 요약 → 구성이나 흐름(그림) → 결과(표) → 위험 → 할 일.

### 구성도와 흐름도

구조, 흐름, 주고받는 차례는 글보다 그림이 낫다. \`mermaid\` 코드 블록을 쓰면 앱이 그림으로 보여 주고, 사용자가 나중에 고칠 수 있다.

\`\`\`\`markdown
---
dotmemo: note
title: 고객 포털 구성 보고
date: 2026-12-29
tags: [보고서]
---
요청은 웹 서버를 거쳐 API 서버로 가고, 자료는 사내망의 DB 한 곳에만 있다. 느린 곳은 API와 DB 사이다.

## 구성

\`\`\`mermaid
flowchart LR
  user["사용자 PC"] --> web["웹 서버"]
  web --> api
  subgraph inside["사내망"]
    api["API 서버"] --> db[("DB")]
  end
\`\`\`

## 결과

| 구간 | 전 | 뒤 |
|---|---|---|
| 웹 → API | 40 ms | 38 ms |
| API → DB | 900 ms | 120 ms |

> [!WARNING] 아직 보지 않은 것
> 사용자가 많은 아침 9시에는 재지 않았다.

## 할 일
- [ ] 아침 9시에 다시 재기 >2026-12-30
\`\`\`\`

- 구성과 흐름은 \`flowchart\`, 주고받는 차례는 \`sequenceDiagram\`, 기간은 \`gantt\`로 그린다. 상자는 12개 안으로 하고, 넘으면 그림을 나눈다. 묶음(\`subgraph\`) 안의 줄에는 그 안에 들 상자만 적는다.
- 상자의 이름은 \`id["이름"]\`처럼 따옴표로 감싼다. 색은 정하지 않는다. 앱이 밝은 화면과 어두운 화면에 맞춘다. 문법이 틀리면 그림 대신 오류가 보이니 단순하게 쓴다.
- Mermaid로 안 되는 그림은 \`.md\` 옆에 \`.svg\` 파일을 만들어 \`![구성도](구성도.svg)\`로 넣는다. \`width\`, \`height\`, \`viewBox\`를 적고 흰 바탕의 사각형을 먼저 깐다. 스크립트와 바깥 글꼴, 바깥 그림은 쓰지 않는다.
- HTML은 앱이 그림으로 그리지 않고 글자로 보여 준다. 본문에 쓰지 않는다.

## 더 적을 수 있는 것 (note와 event)

- \`status\`: \`진행\`, \`대기\`, \`완료\`, \`보류\`. \`priority\`: \`낮음\`, \`보통\`, \`높음\`, \`긴급\`.
- \`remind: "2026-12-30 13:50"\`: 그때 이 컴퓨터에 알림이 뜬다. 앞으로 올 때만 적는다. 사용자가 알려 달라고 했을 때만 쓴다.
- 그림이나 파일은 \`.md\`와 같은 폴더에 두고 \`![설명](그림.png)\`로 적는다. 앱이 복사한다.

## 지킬 것

- 위에 없는 항목을 머리글에 적으면 아무것도 넣지 않고 \`ERROR\`를 남긴다.
- 날짜는 \`YYYY-MM-DD\`, 시각은 24시간의 \`"HH:mm"\`. "내일", "다음 주 화요일"은 컴퓨터의 오늘 날짜에서 세어 적고, 헷갈리면 먼저 묻는다.
- \`project\`는 같은 이름이 있으면 거기에 들어가고 **없으면 새로 생긴다.** 이름을 모르면 이 줄을 빼고 사용자에게 알린다.

## 하지 못하는 것과 하지 않는 것

- 이미 있는 기록, 일정, 할 일, 연차를 찾거나 고치거나 지우지 못한다. 앱에서 직접 해 달라고 한다. 고친 내용으로 다시 열면 하나 더 생긴다. 똑같은 것은 다시 열어도 늘지 않는다.
- \`snotion.db\`를 직접 읽거나 고치지 않는다. 앱이 켜져 있으면 기록과 검색이 어긋나고, 맞추기로 다른 컴퓨터까지 번진다.
- 비밀번호, 토큰, 개인 정보를 적지 않는다.
`
export const skill = (at: Place): string => seal(`---
name: ${SKILL}
description: DotMemo 앱에 기록, 일정, 할 일, 일지, 연차를 넣는다. "DotMemo(닷메모, 예전 이름 S-Notion·에스노션)에 오늘 작업 정리해서 써 줘", "내일 2시 회의 넣어 줘", "금요일까지 견적서 보내기 할 일로 넣어 줘", "일지에 적어 줘", "다음 주 월요일 연차 넣어 줘", "구성도 그려서 보고서로 정리해 줘"처럼 말하면 쓴다. Use to save a note, work log, task, journal line, calendar event or day off to the DotMemo app.
---

${MARK}

${body(at)}`)
