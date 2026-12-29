# 다른 AI가 S-Notion에 기록을 쓰게 하기

Claude Code나 Codex에 "S-Notion에 오늘 작업 정리해서 써 줘", "내일 2시 회의 넣어 줘"라고 하면 새 기록, 일정, 할 일이 생긴다. S-Notion이 원래 하던 '마크다운 파일 열기'를 쓴다.

## 한 번만 할 일

S-Notion 5.33.0부터는 **설정 → AI → AI 도구에 안내 넣기**에서 쓰는 도구의 ‘안내 넣기’를 누른다. 쓸 파일의 자리를 먼저 보여 주고, 설치된 앱의 자리를 안내에 적어 준다. ‘빼기’를 누르면 넣은 것만 지운다.

| 도구 | 쓰는 파일 |
|---|---|
| Claude Code | `~/.claude/skills/snotion-record/SKILL.md` |
| Codex | `~/.agents/skills/snotion-record/SKILL.md`와 `~/.codex/AGENTS.md`의 끝에 한 묶음 |

`CLAUDE_CONFIG_DIR`이나 `CODEX_HOME`을 정했으면 그 폴더에 쓴다. 같은 이름의 다른 안내가 이미 있으면 지우지 않고 옆에 `SKILL.md.bak`으로 남긴다.

### 직접 넣기

5.32.0 이하이거나 단추를 쓸 수 없으면 저장소 폴더에서 실행한다. 지시의 본은 [snotion-record/SKILL.md](snotion-record/SKILL.md)에 있다.

Claude Code:

```bash
mkdir -p ~/.claude/skills && cp -R Docs/ai/snotion-record ~/.claude/skills/
```

Codex(`~/.codex/AGENTS.md`의 끝에 한 줄을 더한다):

```bash
mkdir -p ~/.codex && cp Docs/ai/snotion-record/SKILL.md ~/.codex/snotion-record.md && printf '\nS-Notion에 기록을 남기라고 하면 ~/.codex/snotion-record.md를 읽고 그대로 한다.\n' >> ~/.codex/AGENTS.md
```

새 대화부터 읽는다. 다른 AI에는 SKILL.md의 글을 그대로 지시로 준다.

## 알아 둘 것

- 맥에서 설치 파일로 만든 5.29.0으로 확인했다. 보고 있던 창을 가리지 않고 뒤에서 들어간다. 윈도우에서는 확인하지 않았다. 설치한 자리가 다르면 AI에 S-Notion.exe의 자리를 알려 준다.
- 새 기록만 만든다. 있는 기록이나 그날의 일지에 이어 쓰지는 못한다.
- 앱이 꺼져 있으면 켜지고, 잠겨 있으면 잠금을 푼 뒤에 들어온다.
- 파일을 읽고 명령을 실행할 수 있는 AI에서만 된다. 웹의 대화창에서는 `.md`로 받아 앱에서 연다.
- 기록에는 AI가 쓴 글이 그대로 들어가니 한 번 읽어 본다.
