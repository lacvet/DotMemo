# 설치본 확인

설치 파일로 만든 앱을 앞 버전 앱과 함께 확인한다. 버전 번호는 앱에서 읽으므로 버전마다 고치지 않는다. macOS에서만 돌고, `app/`에서 실행한다.

```bash
node tests/packaged/run.mjs --app <새 DotMemo.app> --old <앞 버전 DotMemo.app>
node tests/packaged/start.mjs --app <새 앱> --old <앞 앱>
node tests/packaged/size.mjs --app <새 앱> --old <앞 앱> --release <설치 파일 폴더> --old-release <앞 폴더> --base <앞 버전 커밋>
node tests/packaged/e2e.mjs
```

| 파일 | 하는 일 |
|---|---|
| `run.mjs` | 확인 열다섯 가지: `lang` `days` `voice` `tools` `steps` `alone` `backup` `words` `files` `office` `clips` `hear` `polish` `lines` `leave`. 하나라도 틀리면 1 |
| `start.mjs` | 켜는 시간. 두 앱을 번갈아 아홉 번씩. 노는 프로세서가 70% 아래면 믿지 말라고, 부하가 코어 수보다 높으면 절대값은 믿지 말라고 알린다 |
| `size.mjs` | 설치 파일, 첫 화면 js, 움직이는 설명서, 1000줄이 넘는 파일. 한도를 넘으면 1 |
| `e2e.mjs` | 전체 화면 시험을 16조각으로 나누어 셋씩. `npx electron-vite build`를 먼저 한다 |

`run.mjs`의 선택: `--only lang,days`, `--verbose`(받은 값까지 보기), `--keep`(임시 폴더 남기기), `--shots <폴더>`(자막 화면), `--video <mp4>`(시험 영상 바꾸기),
`--expect-version 5.23.0`(다른 빌드를 잘못 주면 멈춘다).

- `hear`(받아쓰기, 5.27.0부터)는 진짜 엔진과 받아쓰기 파일(약 500MB)로 돈다. 2분 안팎이 걸리고, 부하가 높으면 더 걸린다. 파일이나 시험 소리가 없으면 까닭을 적고 건너뛴다. 자리는 `SNOTION_SPEECH_MODEL`(gguf), `SNOTION_SPEECH_AUDIO`(16kHz 모노 wav. 낱말은 `checks/hear.mjs`가 보는 대본에 맞춘 것)로 바꾼다. 둘을 주지 않으면 `SNOTION_WORK`(기본은 홈 폴더의 `SNotion-work`) 아래에서 찾는다. 따로 돌릴 때는 `--only hear`.
- `polish`(탭과 확인 창, 5.28.0부터)는 앞 버전이 만든 자료에 같은 탭을 쌓아 놓고 새 앱과 앞 버전으로 번갈아 열며, 지우는 확인 창에서 Enter를 누른 채로 둔다. 앞 버전은 5.27.0으로 준다. 5.28.0부터는 앞 버전도 같은 탭을 줄이므로, 그때는 줄인 것을 본다.
- `lines`(줄에 적은 프로젝트, 5.29.0부터)는 앞 버전과 번갈아 열기, 두 컴퓨터를 맞추며 이름 바꾸기, 저장한 검색, 밖에서 만든 마크다운 파일 열기를 본다.
- `leave`(연차와 저장, 5.30.0부터)는 연차와 여러 날 일정(5.31.0부터)을 넣은 자료를 앞 버전과 번갈아 열고, 저장 200번의 답을 받자마자 앱을 강제로 끈 뒤 두 버전으로 다시 연다. 정전은 흉내 내지 못한다.
- 진짜 사용자 자료는 쓰지 않는다. 자료는 임시 폴더에 만들고 `SNOTION_E2E=1`로 켠다. 끝나면 지운다. 소리와 키보드를 빼앗지 않는다.
- 시작하기 전에 `top -l 2 -n 0`(노는 프로세서가 확인은 50%, 켜는 시간은 70% 넘게)과 `pgrep -fl "playwright|electron-builder"`를 본다. 무거운 시험은 컴퓨터에서 한 번에 하나만 돌린다.
- 확인 하나는 6분을 넘기면 그 앱들과 함께 끝낸다.
- 새 확인은 `checks/<이름>.mjs`에 `title`과 `default async function (kit, t)`를 두고 `run.mjs`의 `CHECKS`에 한 줄을 더한다. 바라는 값은 `t.eq`, `t.ok`로 적는다. 눈으로만 볼 값은 `t.info`다.
