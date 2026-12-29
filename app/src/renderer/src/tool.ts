/** 도구 창의 시작점. 주소의 해시 '<도구>/<화면>'에 맞는 화면 하나만 읽는다 */
import './styles/themes.css'
import './styles/base.css'
import type { Pack } from '../../../build/texts/packs'
import { loadTexts, watchLang } from './lib/lang'

const pages = import.meta.glob<{ mount(root: HTMLElement): void }>('./features/tools/*/windows/*.{ts,tsx}')
const [tool, page] = location.hash.slice(1).split('/')
const load = pages[`./features/tools/${tool}/windows/${page}.tsx`] ?? pages[`./features/tools/${tool}/windows/${page}.ts`]
watchLang()
if (load) void Promise.all([load(), loadTexts(tool as Pack)]).then(([m]) => m.mount(document.getElementById('root')!))
