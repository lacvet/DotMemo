**English** | [한국어](Docs/readme/README.ko.md) | [日本語](Docs/readme/README.ja.md) | [简体中文](Docs/readme/README.zh-CN.md) | [Tiếng Việt](Docs/readme/README.vi.md)

# DotMemo

**macOS** · **Windows** · 5 languages · light and dark · MIT

**Everyday office work in one app: notes, tasks and calendar, screen capture and recording, image and video editing — with a fully offline mode.**

<img src="Docs/readme/en-hero.webp" alt="The Today screen with a daily note and today's tasks" width="100%">

- **Works offline.** No account and no internet connection needed. The app blocks its own outgoing connections, except to an AI server or Google Calendar you connect yourself.
- **Your data stays on your computer.** Notes live in a local database and attachments in a local folder.
- **Optional AI on your own server.** Connect a vLLM server you choose, or leave AI off.

[Download](#download) · [Quick start](#quick-start) · [Privacy](#privacy) · [AI setup](#ai-setup) · [Known limits](#known-limits)

## Features

### Daily notes and writing

<img src="Docs/readme/en-write.webp" alt="The editor with a checklist, a table and backlinks" width="100%">

- A daily note for each day, saved as Markdown
- `/` menu for headings, tables, checklists, callouts, math and code
- `[[` links between entries, backlinks, hover preview and a graph view
- Search across titles, bodies and text inside attachments (PDF, Word, Excel, PowerPoint, images)
- Templates, tags, version history and trash

### Tasks, projects and calendar

<img src="Docs/readme/en-calendar.webp" alt="A month calendar with tasks, a multi-day event and a leave day" width="100%">

<img src="Docs/readme/en-board.webp" alt="The board view with cards grouped by status" width="100%">

- Checklists from all your entries gathered by due date, with repeats and reminders
- Projects, with list, table, board, calendar, gallery and timeline views
- Today's plan, weekly timetable, meeting notes and recorded decisions
- Leave days (full, half, quarter) with used and remaining counts, company days off and working days, with the public holidays of South Korea, Japan, China, Vietnam or the United States
- Your Google Calendar events alongside, read-only (optional)

### Capture, recording and editing

<img src="Docs/readme/en-tools.webp" alt="The Tools page: capture and edit pictures and videos, record meetings and steps" width="100%">

- Screen capture (area, window, full screen, freeform, scrolling) and copying text from the screen
- Screen recording to MP4, and a video editor with cuts, masking, titles and subtitles
- Layered image editor with annotation and irreversible masking
- Step recording: turn a procedure into a numbered guide with screenshots

### Meetings and clipboard

- Record a meeting while you write; click a line to hear what was said then
- On-device transcription in Korean, English, Japanese, Chinese and Vietnamese to find words in a recording (needs a separate model file, about 504 MB, that you add yourself)
- Clipboard history for text, tables and images (off until you turn it on)

### Reports, AI and exchange

<img src="Docs/readme/en-report.webp" alt="A weekly report draft next to the options for what to include" width="100%">

- Weekly, monthly, quarterly and yearly report drafts; fill your own `.docx` template
- Optional AI: summarize, extract tasks, polish, make tables, translate
- **AI**: Write "meeting Tuesday 3 pm, business trip Thursday for three days", or capture a picture of a schedule, and get event and task cards to confirm. Text is read from pictures on your computer; the picture itself is not sent
- **AI**: Ask your notes and keep asking; draft meeting minutes from a transcript, and a summary of your day or week
- **AI**: Put up to three summary lines at the top of a report, each with the notes it is based on; lines without a confirmed source are left out. No server? Copy the prompt to Claude or Codex and paste the answer back
- **AI**: Let Claude Code or Codex on your computer add notes, events, tasks, journal lines and days off, find and edit an existing note, or write a report with diagrams, in the tone you choose. Projects, tags and related notes are matched to what you already have. Add the guide in **Settings → AI**
- Import from and export to Obsidian, Notion, Logseq, Joplin and Evernote formats
- Export to Markdown, PDF, Word, HTML, PNG, text, CSV and Excel; import Excel/CSV tables

Obsidian, Notion, Logseq, Joplin and Evernote are trademarks of their respective owners. This project is not affiliated with them.

### Sync, backup and control

<img src="Docs/readme/en-plan-dark.webp" alt="Today's schedule view in the dark theme" width="100%">

- Sync two computers through a folder both can reach (NAS, USB drive, synced drive)
- Daily automatic backups, selective restore and password-protected backups
- Company mode, an administrator policy file and a personal-data check before exporting
- Interface in Korean, English, Japanese, Simplified Chinese and Vietnamese; light and dark themes

The detailed guide (sync rules, company mode, administrator policy file) is [in Korean](Docs/readme/guide.ko.md).

<sub>All names and content in the pictures are made up.</sub>

## Download

Get the file from [Releases](../../releases). Version numbers follow [SemVer](https://semver.org), and [CHANGELOG.md](CHANGELOG.md) lists what changed.

| Computer | File |
|---|---|
| macOS 13 or later, Apple Silicon | `DotMemo-<version>-mac-arm64.dmg` |
| macOS 13 or later, Intel | `DotMemo-<version>-mac-x64.dmg` |
| Windows 64-bit, installer | `DotMemo-<version>-win-x64.exe` |
| Windows 64-bit, portable | `DotMemo-<version>-win-x64-portable.exe` |
| Windows 64-bit, zip (if the others are blocked) | `DotMemo-<version>-win-x64.zip` |

> **The builds are not code-signed**, so your system warns you the first time.
> macOS says the developer cannot be verified: open **System Settings → Privacy & Security** and choose **Open Anyway**.
> Windows SmartScreen shows "Windows protected your PC": choose **More info → Run anyway**.
> Your organization's security software may block unsigned apps altogether.

There is no auto-update. To upgrade, download the new file and install it.

### Coming from S-Notion

DotMemo is the new name of S-Notion. It uses the same data folder (`SNotion`), so there is nothing to move. Make a backup in **Settings → Data** first.

- On Windows, run the installer: it replaces S-Notion 5 with DotMemo.
- On a Mac, put `DotMemo.app` in Applications, open it, and delete `S-Notion.app` once you see your notes.
- Do not run the two apps at the same time.

## Quick start

1. Install and open the app. It starts in your computer's language if it is one of the five.
2. Write in today's note. Type `/` for blocks and `[[` to link another entry.
3. Add `- [ ] Send the estimate >2027-01-15` to create a task with a due date.
4. Open **Settings** to pick a theme, set up backup, or sync with a second computer.

## Privacy

By default **nothing leaves your computer**: no account, no usage statistics, no auto-update check. The app blocks web requests, TCP, UDP, DNS and WebRTC, and lists anything it blocked in settings.

Data leaves, or can be read elsewhere, only in these cases:

| When | What |
|---|---|
| You connect an AI server and check the connection or run an AI action | Sent only to the address you entered: the instruction and the text involved (your selection or entry, matching passages for questions, or report content), plus your API key if you set one. You can mask personal data before sending, and exclude tags from questions and reports. |
| You connect Google Calendar | The app signs in with Google and asks for your calendar list and events. It only reads them; none of your notes are sent. Company mode or policy blocks this. |
| You turn on sync | Entries and attachments are written, **unencrypted**, to the folder you choose. If another service copies that folder, your data goes with it. |
| You click a web or mail link | Your browser or mail app opens it. Company mode or policy can restrict this. |
| You export, share or back up | Files go where you save them. |
| You copy a prompt for Claude or Codex | The app only puts the text on your clipboard. What you paste goes to that provider, under its terms. |
| You add the optional guide for an AI assistant on your computer | What you tell that assistant is handled by the assistant's provider, under its terms. |

Data folder: `~/Library/Application Support/SNotion` (macOS), `%AppData%\SNotion` (Windows). The app lock hides the screen but does not encrypt your files. Only password-protected backups are encrypted by password; clipboard history is stored encrypted.

The built-in blocking guards against accidents. If you need a guarantee, block the app with your firewall.

## AI setup

The app contains no language model and no AI server.

1. Run a [vLLM](https://docs.vllm.ai) server (or one with a compatible OpenAI-style API).
2. In **Settings → AI**, enter its address, for example `http://your-server:8000`, and an API key if the server requires one.
3. Check the connection, pick a model and save.

The app asks for confirmation if the address may be outside your private network. Results are shown to you first and go into an entry only when you accept them.

## Build from source

Requires Node.js and [pnpm](https://pnpm.io) 10. Setup and packaging need internet access to fetch dependencies.

```bash
git clone https://github.com/lacvet/DotMemo.git
cd DotMemo/app
pnpm run setup                                  # once
SNOTION_DATA_DIR="$(mktemp -d)" pnpm dev        # use a temporary data folder
pnpm check                                      # types, lint, unit tests
pnpm build && pnpm test:e2e                     # UI tests
pnpm dist:mac                                   # macOS packages in app/release/
pnpm dist:win                                   # Windows packages in app/release/
```

Without `SNOTION_DATA_DIR`, a development build opens your real data.

## Contributing

Issues and pull requests are welcome.

- Run `pnpm check` and the UI tests before opening a pull request.
- The app must keep working with no internet connection.
- Look for an existing open-source library first; no GPL, AGPL, non-commercial or unlicensed code.
- Keep files around 500 lines and never over 1,000.
- Much of the code commentary and design documentation is in Korean.

## License

[MIT](LICENSE). Bundled libraries, fonts and models keep their own licenses; the full texts are in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) and in the app's open-source licenses screen.

## Known limits

- **On a real Windows PC, only an earlier version, S-Notion 5.30.0, has been used** (installing and everyday use, by one person). DotMemo 1.x has not been checked on Windows yet. The automated tests run on macOS, where the Windows builds are also made.
- **AI has been tested mostly against a fake test server.** Report summaries were also measured with one real model (Qwen 35B on Ollama, made-up reports). A real vLLM server has not been checked.
- **Google Calendar has been tested only against a fake Google server**, not with a real Google account.
- Import and export were tested with files made from the published formats, not with real exports from those apps.
- Transcription accuracy was measured only with computer-generated speech, and transcripts contain mistakes.
- Screen recording, step recording and scrolling capture were tested mostly with simulated screens and devices.
- Saved Excel and filled Word files have not been opened in Excel or Word.
- Sync was checked by automated tests only, not with two real computers and a real sync service.
- The Intel Mac build was checked only under emulation on Apple Silicon.
- The animated guide is in Korean only.
- Public holidays are calculated, so days a government sets each year, such as make-up working days in China, are not included.
- The other four interface languages were translated by AI and not reviewed by native speakers.
- Text in images is read for Korean, English, Japanese, Chinese and digits; Vietnamese is often wrong.
- Installing over S-Notion on a real Windows PC has not been checked yet. Back up first.
