/** AI가 읽을 안내. 앱이 설치된 자리를 적는다 */
import { APP_NAME, OLD_NAME } from '../../../shared/app-name'

export const MARK = '<!-- DotMemo에서 만든 파일입니다. 고치면 다음에 넣을 때 바뀝니다. -->'
/** 앱의 예전 이름으로 넣은 파일도 우리가 만든 것이다 */
export const ours = (text: string): boolean => text.includes(MARK) || text.includes(MARK.replace(APP_NAME, OLD_NAME))
export const SKILL = 'snotion-record'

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

export const body = (at: Place): string => `# DotMemo에 기록과 일정 쓰기

마크다운 파일 하나를 만들어 DotMemo로 연다. 앱이 새 기록으로 가져온다. 인터넷은 쓰지 않는다.
글은 사용자가 쓰는 언어로 적는다. (Write the note in the user's language.)

## 차례

1. 쓸 내용을 모은다. "오늘 작업"이면 이 대화에서 한 일과 오늘의 \`git log --since=midnight --oneline\`을 본다. 하지 않은 일이나 확인하지 않은 결과를 했다고 적지 않는다.
2. 임시 폴더에 새 \`.md\` 파일을 UTF-8로 쓴다. 모양은 아래와 같다. 일정이 여럿이면 하나에 파일 하나씩 만든다.
3. 앱으로 연다: ${how(at)}
   그 자리에 앱이 없으면 열지 말고, DotMemo의 설정 → AI에서 안내를 다시 넣으라고 알린다.
4. 제목과 날짜, 넣은 프로젝트를 한 줄로 알린다. 파일은 앱이 읽을 때까지 남겨 둔다.

## 기록

\`\`\`markdown
---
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

## 일정

회의처럼 때가 있는 일은 \`date\`에 그날을, \`start\`와 \`end\`에 시각을 적는다. 달력에 시간과 함께 보인다.
출장처럼 며칠 이어지는 일은 \`date\`에 첫날을, \`until\`에 마지막 날을 적는다. 달력에 띠로 보인다.
언제까지 할 일은 일정이 아니라 할 일(\`- [ ] 이름 >기한\`)로 적는다. 그날의 달력과 할 일 화면에 보인다.

\`\`\`markdown
---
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
title: 부산 출장
date: 2027-01-04
until: 2027-01-06
---
- 묵는 곳과 만날 사람
\`\`\`

## 지킬 것

- 머리글에는 \`title\`, \`date\`, \`start\`, \`end\`, \`until\`, \`project\`, \`tags\`만 쓴다. 모르는 항목이 있으면 머리글이 본문에 그대로 남는다.
- \`date\`와 \`until\`은 \`YYYY-MM-DD\`, 시각은 24시간의 \`"HH:mm"\`. "내일", "다음 주 화요일"은 컴퓨터의 오늘 날짜에서 세어 적고, 헷갈리면 먼저 묻는다.
- \`project\`는 같은 이름이 있으면 거기에 들어가고 **없으면 새로 생긴다.** 이름을 모르면 이 줄을 빼고 사용자에게 알린다.
- 할 일은 \`- [ ] 이름 >기한\`, 끝낸 일은 \`- [x] 이름 ✅ 끝낸 날\`. 기한은 줄의 맨 끝에 쓴다.
- 그림이나 파일을 붙이려면 \`.md\`와 같은 폴더에 두고 \`![설명](그림.png)\`로 적는다. 앱이 복사한다.

## 하지 않는 것

- \`snotion.db\`를 직접 고치지 않는다. 앱이 켜져 있으면 기록과 검색이 어긋나고, 맞추기로 다른 컴퓨터까지 번진다.
- 이미 있는 기록과 일정은 고치거나 지우지 못한다. 고친 내용으로 다시 열면 하나 더 생기므로 한 번에 다 적는다. 똑같은 파일은 다시 열어도 늘지 않는다.
- 비밀번호, 토큰, 개인 정보를 적지 않는다.
`
export const skill = (at: Place): string => `---
name: ${SKILL}
description: DotMemo 앱에 기록이나 일정을 남긴다. "DotMemo(닷메모, 예전 이름 S-Notion·에스노션)에 오늘 작업 정리해서 써 줘", "작업 이력 남겨 줘", "내일 2시 회의 DotMemo에 넣어 줘"처럼 말하면 쓴다. Use to save a note, work log, task or calendar event to the DotMemo app.
---

${MARK}

${body(at)}`
