/**
 * 설정의 '상태 확인'. 화면에 보이는 줄과 복사하는 글을 같은 함수로 만든다.
 * 다른 사람에게 보낼 수 있는 글이므로 기록 제목, 본문, 프로젝트·사용자·컴퓨터 이름, 폴더 경로를 넣지 않는다.
 */
import type { Msg } from './i18n'
import type { AppStatus, BackupStatus, SyncState } from './types'
import { tr, trLater } from './i18n'

export interface StatusInput {
  app: AppStatus
  backup: Pick<BackupStatus, 'lastAt' | 'lastKind' | 'failedAt' | 'warning' | 'second'>
  sync: Pick<SyncState, 'status' | 'lastAt' | 'pending' | 'waiting' | 'held' | 'peers'>
  /** 앱에 든 글꼴. other: 다른 글꼴을 골라 읽지 않았다 */
  font: 'ok' | 'failed' | 'other'
}
export interface StatusLine { label: string; value: string; bad?: boolean }

const INSTALL: Record<AppStatus['install'], Msg> = { installed: trLater('설치'), portable: trLater('무설치'), zip: trLater('zip을 풀어서 실행'), mac: trLater('설치'), dev: trLater('개발 실행') }
const BACKUP: Record<NonNullable<BackupStatus['lastKind']>, Msg> = { manual: trLater('직접'), auto: trLater('자동'), migration: trLater('업데이트 전'), safety: trLater('안전') }
export const WRONG_CHIP = trLater('이 컴퓨터에는 Apple 칩용(arm64) 파일이 훨씬 빠릅니다.')
export function statusTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? tr('알 수 없음') : tr('{month}월 {day}일 {hour}:{minute}', { month: d.getMonth() + 1, day: d.getDate(), hour: String(d.getHours()).padStart(2, '0'), minute: String(d.getMinutes()).padStart(2, '0') })
}

export function statusLines({ app, backup, sync, font }: StatusInput): StatusLine[] {
  const note = app.notification
  const failed = !!backup.warning || (!!backup.failedAt && backup.failedAt > (backup.lastAt ?? ''))
  const syncing = { off: tr('끔'), ok: tr('정상'), syncing: tr('맞추는 중'), error: tr('맞추지 못함'), paused: tr('멈춤@@상태') }[sync.status]
  return [
    { label: tr('앱'), value: `${app.version} · ${tr(INSTALL[app.install])}` },
    { label: tr('운영체제'), value: app.os },
    ...(app.translated ? [{ label: tr('맞지 않는 파일'), value: tr(WRONG_CHIP), bad: true }] : []),
    { label: tr('켜는 데 걸린 시간'), value: app.startupMs === null ? tr('알 수 없음') : app.install === 'portable' ? tr('{n}초 (압축 푸는 시간 제외)', { n: (app.startupMs / 1000).toFixed(1) }) : tr('{n}초', { n: (app.startupMs / 1000).toFixed(1) }) },
    { label: tr('글꼴'), value: { ok: tr('읽음'), failed: tr('읽지 못함'), other: tr('다른 글꼴 사용') }[font], bad: font === 'failed' },
    ...app.shortcuts.map((k) => ({ label: tr('{name} 단축키', { name: k.name }), value: k.error ? tr('등록하지 못함') : k.keys ? tr('등록함 ({keys})', { keys: k.keys }) : tr('끔'), bad: !!k.error })),
    { label: tr('마지막 알림'), value: note ? `${{ sent: tr('보냄, 응답 없음'), shown: tr('띄움'), failed: tr('실패') }[note.state]} · ${statusTime(note.at)}` : tr('이번 실행에서는 없음'), bad: note?.state === 'failed' },
    ...(app.startMenu === 'none' ? [] : [{ label: tr('시작 메뉴 바로가기'), value: app.startMenu === 'made' ? tr('있음') : tr('없음 (알림이 뜨지 않을 수 있음)'), bad: app.startMenu === 'missing' }]),
    { label: tr('마지막 백업'), value: `${backup.lastAt ? `${backup.lastKind ? `${tr(BACKUP[backup.lastKind])} · ` : ''}${statusTime(backup.lastAt)}` : tr('없음')}${failed ? tr(' · 최근에 실패') : ''}`, bad: failed },
    {
      label: tr('두 컴퓨터 맞추기'), bad: sync.status === 'error' || sync.status === 'paused',
      value: sync.status === 'off' ? syncing : [syncing, sync.lastAt && statusTime(sync.lastAt), sync.waiting && tr('파일을 기다리는 중'), sync.held && tr('미룬 첨부가 있음'), sync.pending > 0 && tr('올릴 변경 {pending}건', { pending: sync.pending }), tr('다른 컴퓨터 {n}대', { n: sync.peers.length })].filter(Boolean).join(' · ')
    }
  ]
}
/** 오류 한 건. 설명은 경로나 제목이 섞일 수 있어 남기지 않는다 */
export const errorLine = (e: AppStatus['errors'][number]): string => [statusTime(e.at), e.where, e.kind, ...e.places].filter(Boolean).join(' · ')
export function statusText(x: StatusInput): string {
  const { errors } = x.app
  return [tr('DotMemo 상태'), ...statusLines(x).map((l) => `${l.label}: ${l.value}`), `${tr('최근 오류: ')}${errors.length ? '' : tr('없음')}`, ...errors.map((e) => `- ${errorLine(e)}`)].join('\n').replace(/: $/m, ':')
}
