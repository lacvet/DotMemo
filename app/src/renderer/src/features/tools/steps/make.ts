/** 다듬은 단계를 그림과 함께 주 프로세스에 넘기고 기록으로 만든다 */
import type { MadeStep, StepDoc } from '../../../../../shared/tools/steps'
import { viewBox } from '../../../../../shared/tools/steps'
import { api } from '../../../lib/api'
import { flatten, merge } from '../common/annotate/flatten'
import { pack } from '../common/annotate/pack'
import { envOf } from '../common/annotate/paint'
import { toBytes } from '../common/picture'
import { shrunk } from './model'
import { readPicture } from './pictures'
import { ensure } from './store'

/** 기록에 넣는 그림의 가장 큰 폭. 배율이 큰 화면을 통째로 넣으면 첨부가 몇 배로 커진다 */
const WIDEST = 1920

export interface Made {
  png: Uint8Array<ArrayBuffer>
  layers: Uint8Array<ArrayBuffer> | null
}
/** 단계 하나의 그림. 가린 곳은 굳히고 보이는 곳 밖은 버린다. 다시 고칠 자료에도 남지 않는다 */
export async function renderStep(step: StepDoc['steps'][number]): Promise<Made> {
  const marks = await ensure(step.id)
  const picture = await readPicture(step.shot!.id)
  const drawn = flatten({ source: picture.source, bytes: picture.bytes, doc: { ...marks!, crop: viewBox(step) } }, envOf(marks!.unit))
  const { canvas, rest } = fit(drawn)
  const png = await toBytes(canvas, 'image/png')
  const layers = await pack(rest, 'image/png')
  canvas.width = canvas.height = drawn.canvas.width = drawn.canvas.height = 0
  picture.source.width = picture.source.height = 0
  return { png, layers }
}

/** 가린 곳을 굳힌 뒤에 줄인다. 다시 고칠 바탕과 레이어도 같은 비율이어야 한다 */
function fit(drawn: ReturnType<typeof flatten>): Pick<ReturnType<typeof flatten>, 'canvas' | 'rest'> {
  const { source } = drawn.rest
  const k = WIDEST / source.width
  if (k >= 1) return drawn
  const small = document.createElement('canvas')
  small.width = WIDEST
  small.height = Math.max(1, Math.round(source.height * k))
  const g = small.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(source, 0, 0, small.width, small.height)
  const rest = { source: small, bytes: null, doc: shrunk(drawn.rest.doc, k) }
  return { canvas: merge(rest, envOf(rest.doc.unit)), rest }
}

/** stopped: 그만두기를 눌렀다. 넘긴 그림을 치우고 null */
export async function makeRecord(
  doc: StepDoc, title: string, to: string | null, progress: (i: number, n: number) => void, stopped: () => boolean
): Promise<boolean> {
  const pictures = doc.steps.filter((s) => s.shot)
  const steps: MadeStep[] = []
  let n = 0
  for (const step of doc.steps) {
    if (stopped()) {
      await api.steps.unmake()
      return false
    }
    if (!step.shot) {
      steps.push({ text: step.text, picture: null })
      continue
    }
    progress(n + 1, pictures.length)
    const { png, layers } = await renderStep(step)
    await api.steps.made(n, png, layers)
    steps.push({ text: step.text, picture: n++ })
  }
  await api.steps.make({ title, to, steps })
  return true
}
