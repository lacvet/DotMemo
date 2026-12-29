/** 도구의 아이콘. 시작 메뉴와 작업 표시줄의 것과 같은 그림이다(build/tools/<id>.svg) */
const files = import.meta.glob<string>('../../../../../../build/tools/*.svg', { eager: true, query: '?url', import: 'default' })
const byId = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]))

/** 그림이 없으면 null */
export const iconOf = (id: string): string | null => byId.get(id) ?? null
