/** scheduled_tasks에 담는 줄을 본문에서 읽는다 */
import { readDone } from '../../shared/task-done'

/** 구버전 문법: `- [ ] 할 일 >2026-04-10` (대문자 X, 들여쓰기, *,+와 번호 목록까지 확장) */
const TASK_RE = /^[ \t]*(?:[-*+]|\d+[.)]) \[( |x|X)\]\s+(.+?)\s+>(\d{4}-\d{2}-\d{2})[ \t]*$/gm

/** 끝낸 날을 뺀 할 일 글. scheduled_tasks의 글에는 끝낸 날이 함께 적혀 있다 */
export const taskText = (text: string): string => readDone(text).text

/**
 * text는 끝낸 날을 뺀 글, saved는 scheduled_tasks에 적는 글이다.
 * 표에는 구버전처럼 끝낸 날까지 적는다. 구버전은 표의 글로 본문의 줄을 찾아서, 떼고 적으면 완료를 취소하지 못한다
 */
export function parseTasks(content: string): { text: string; saved: string; due: string; done: boolean; index: number }[] {
  return [...content.replace(/\r\n/g, '\n').matchAll(TASK_RE)].map((m) => {
    const saved = m[2]!.trim()
    return { text: taskText(saved), saved, due: m[3]!, done: m[1] !== ' ', index: m.index }
  })
}
