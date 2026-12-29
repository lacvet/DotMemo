/**
 * media 폴더의 파일을 쓰는 동영상 프로젝트. 기록에 붙이거나 휴지통으로 보내기 전에 본다. 지우면 프로젝트가 원본을 잃는다.
 * 동영상 편집을 끈 회사에도 앞서 만든 프로젝트는 남아 있으므로, 그 도구에 묻지 않고 파일에서 읽는다.
 */
import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { InUse } from '../../../shared/tools/record'
import { alike, type MediaFiles } from './media-files'
import { tr } from '../../../shared/i18n'

export const PROJECTS = 'video'
export const PROJECT_FILE = 'project.json'
export const PROJECT_COPY = /^copy-(\d+)\.json$/
/** 프로젝트마다 하나인 폴더의 이름 */
export const PROJECT_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

interface Read {
  name: string
  /** 원본의 파일 이름 */
  files: Set<string>
}
/** 모양을 다 확인하지 않는다. 더 새로운 앱이 만든 프로젝트의 원본도 지켜야 한다. 읽을 수 없으면 던진다 */
async function read(path: string): Promise<Read> {
  const x = JSON.parse(await readFile(path, 'utf8')) as { project: string; places: Record<string, { path: string }> }
  const files = new Set(Object.values(x.places).map((s) => alike(s.path.split(/[\\/]/).at(-1)!)))
  return { name: String((JSON.parse(x.project) as { name?: unknown }).name ?? ''), files }
}
/** 없거나 폴더가 아니다. 그 밖의 까닭으로 읽지 못한 것은 비었다고 여기지 않는다 */
const absent = (e: unknown): boolean => ['ENOENT', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '')

/** 이름만 견준다. 다른 폴더에 이름이 같은 파일을 쓰는 프로젝트가 있으면 지우지 않을 뿐이다 */
export async function inUse(files: MediaFiles, name: string): Promise<InUse> {
  const dir = join(files.dir, PROJECTS)
  const out: InUse = { projects: [], unsure: false }
  // 훑는 사이에 편집기가 새 프로젝트를 저장하고 닫을 수 있다. 훑기 전과 뒤에 모두 본다
  const held = files.isHeld(basename(name))
  const add = (x: Read): void => { if (x.files.has(alike(name)) && !out.projects.includes(x.name)) out.projects.push(x.name) }
  const namesIn = (path: string): Promise<string[]> => readdir(path).catch((e: unknown) => {
    if (!absent(e)) out.unsure = true
    return []
  })
  for (const id of await namesIn(dir)) {
    const inside = await namesIn(join(dir, id))
    const copies = inside.filter((n) => PROJECT_COPY.test(n))
    if (!inside.includes(PROJECT_FILE) && !copies.length) continue
    try {
      add(await read(join(dir, id, PROJECT_FILE)))
    } catch (e) {
      // 상했거나 없으면 남겨 둔 벌로 열린다. 그것이 쓰는 원본도 지킨다
      const got = await Promise.all(copies.map((n) => read(join(dir, id, n)).catch(() => null)))
      for (const x of got) if (x) add(x)
      // 상한 것이 무엇을 썼는지는 알 수 없다. 없어진 것뿐이면 남은 벌이 전부다
      if (!absent(e) || !got.some((x) => x)) out.unsure = true
    }
  }
  if (!out.projects.length && (held || files.isHeld(basename(name)))) out.projects.push(tr('지금 편집하는 동영상'))
  return out
}
