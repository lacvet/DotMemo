/** 칸 글의 줄들을 Markdown 표로. 첫 줄이 머리글이다 */
export function csvToTable(rows: string[][]): string {
  const cols = Math.max(1, ...rows.map((r) => r.length))
  const line = (r: string[]): string => `| ${Array.from({ length: cols }, (_, i) => (r[i] ?? '').trim().replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')).join(' | ')} |`
  return [line(rows[0] ?? []), `|${' --- |'.repeat(cols)}`, ...rows.slice(1).map(line)].join('\n')
}
