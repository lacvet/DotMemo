/** 다 찍은 뒤: 설명서를 묶고 임시 자료를 치운다 */
import { rmSync } from 'node:fs'
import { BUILD, WORK } from './places'
import { writePage } from './page'

export default async function finish(): Promise<void> {
  const report = await writePage()
  if (!process.env['GUIDE_KEEP']) for (const d of [BUILD, WORK]) rmSync(d, { recursive: true, force: true })
  console.log(`\n${report.join('\n')}`)
}
