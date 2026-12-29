/** 부품 모음. 해시로 고른다: #picture(그림 편집의 판), #movie(동영상 편집의 판), #tools-4('도구' 화면과 도구 수), #strip-4(오늘 화면의 도구 띠). 값이 오간 것은 window.log에 남는다 */
import './bridge'
import {
  ArrowDown, ArrowUp, Blend, Brush, Circle, Copy, Crop, Eraser, Expand, EyeOff, Film, Hand,
  Image, Languages, Lasso, Move, PaintBucket, Palette, Pencil, Pipette, Play,
  Plus, Shapes, SkipBack, SkipForward, Sparkles, SquareDashed, Stamp, Trash2, Type, Volume2, WandSparkles, type LucideIcon
} from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { loadAppFont } from '../../../src/renderer/src/lib/app-font'
import { watchPointer } from '../../../src/renderer/src/lib/pointer'
import '../../../src/renderer/src/styles/themes.css'
import '../../../src/renderer/src/styles/base.css'
import { IconButton, TooltipProvider } from '../../../src/renderer/src/ui'
import {
  BarNote, Choice, ColorField, ColorPicker, FloatBar, Fold, NumberField, Panel, Slider, SliderRow, ToolBar, ToolButton, ToolDivider
} from '../../../src/renderer/src/ui/tool'
import s from './gallery.module.css'
import { Strip, Tools } from './tools'

const log = (name: string) => (v: unknown): void => { window.log.push([name, v]) }

const RAIL: readonly (readonly [string, LucideIcon, string])[][] = [
  [['사각 선택', SquareDashed, 'M'], ['타원 선택', Circle, 'Shift+M'], ['올가미', Lasso, 'L'], ['자르기', Crop, 'C'], ['요술봉', WandSparkles, 'W'], ['옮기기', Move, 'V']],
  [['붓', Brush, 'B'], ['연필', Pencil, 'P'], ['지우개', Eraser, 'E'], ['채우기', PaintBucket, 'G'], ['그러데이션', Blend, 'Shift+G'], ['도장', Stamp, 'S']],
  [['글', Type, 'T'], ['도형', Shapes, 'U'], ['색 집기', Pipette, 'I'], ['손', Hand, 'H']]
]
const BLENDS = [
  { group: '기본', options: [{ value: 'normal', label: '보통' }] },
  { group: '어둡게', options: [{ value: 'multiply', label: '곱하기' }, { value: 'darken', label: '어두운 색만' }, { value: 'burn', label: '색 진하게', disabled: true }] },
  { group: '밝게', options: [{ value: 'screen', label: '스크린' }, { value: 'lighten', label: '밝은 색만' }] },
  { group: '섞기', options: [{ value: 'overlay', label: '오버레이' }, { value: 'soft', label: '소프트 라이트' }] }
] as const

function Picture(): ReactElement {
  window.drawn++
  const [tool, setTool] = useState('사각 선택')
  const [color, setColor] = useState('#e5484d')
  const [blend, setBlend] = useState('normal')
  const [opacity, setOpacity] = useState(60)
  const [alpha, setAlpha] = useState(80)
  const [soft, setSoft] = useState(true)
  return (
    <div className={s.room}>
      <ToolBar label="도구" direction="column" columns={2} raised now={tool} className={s.rail}>
        {RAIL.flatMap((g, i) => [
          i > 0 && <ToolDivider key={`-${i}`} />,
          ...g.map(([label, icon, key]) => (
            <ToolButton
              key={label} icon={icon} label={label} shortcut={key} side="right" pressed={tool === label} more={label === '도형'}
              onClick={() => setTool(label)}
            />
          ))
        ])}
      </ToolBar>
      <main className={s.stage}>
        <div className={s.paper} />
        <FloatBar label="자주 하는 일">
          <ToolButton icon={Eraser} label="배경 지우기" text="beside" />
          <ToolButton icon={Expand} label="원근 바로잡기" text="beside" />
          <ToolButton icon={EyeOff} label="가리기" text="beside" disabled />
          <ToolDivider />
          <ToolButton icon={Sparkles} label="선명하게" text="beside" tone="soft" pressed={soft} onClick={() => setSoft(!soft)} />
        </FloatBar>
        <FloatBar label="안내" place="top"><BarNote sub="Enter로 자르고 Esc로 그만둡니다">모서리를 끌어 크기를 바꿉니다</BarNote></FloatBar>
      </main>
      <aside className={s.side}>
        <Panel title="색" icon={Palette}>
          <ColorPicker
            value={color} onChange={log('color')} onDone={(c) => { log('color!')(c); setColor(c) }}
            alpha={alpha} onAlpha={log('alpha')} onAlphaDone={(v) => { log('alpha!')(v); setAlpha(v) }}
            recent={['#3e63dd', '#12a594', '#d6409f']} onEyedropper={() => log('eyedropper')(true)}
          />
        </Panel>
        <Panel
          title="레이어" foldable actions={<IconButton size="sm" icon={Plus} label="새 레이어" />}
          foot={
            <ToolBar label="레이어 다루기">
              <ToolButton size="sm" icon={ArrowUp} label="위로" /><ToolButton size="sm" icon={ArrowDown} label="아래로" />
              <ToolButton size="sm" icon={Copy} label="복제" /><ToolButton size="sm" icon={Trash2} label="지우기" />
            </ToolBar>
          }
        >
          <div className={s.line}>
            <span>섞기</span>
            <Choice label="섞기" size="sm" value={blend} options={BLENDS} onPeek={log('peek')} onChange={(v) => { log('blend!')(v); setBlend(v) }} />
          </div>
          <SliderRow label="투명도" value={opacity} min={0} max={100} unit="%" reset={100} onChange={log('opacity')} onDone={(v) => { log('opacity!')(v); setOpacity(v) }} />
          <SliderRow label="번짐" value={0} min={0} max={50} unit="px" disabled />
        </Panel>
        <Panel title="크기" foldable defaultOpen={false}>
          <div className={s.pair}>
            <NumberField label="너비" prefix="너비" unit="px" value={1200} min={1} max={8000} />
            <NumberField label="높이" prefix="높이" unit="px" value={800} min={1} max={8000} />
          </div>
        </Panel>
      </aside>
    </div>
  )
}

const TABS: readonly (readonly [string, LucideIcon])[] = [['재료', Image], ['글', Type], ['자막', Languages],
  ['전환', Blend], ['강조', Sparkles], ['소리', Volume2]]
const SPEEDS = [{ value: '0.5', label: '0.5배', hint: '느리게' }, { value: '1', label: '1배' }, { value: '2', label: '2배', hint: '빠르게' }]
const START = { size: 30, bright: -20, contrast: 35, x: 1560, y: 760, len: 0.8 }
function Movie(): ReactElement {
  window.drawn++
  const [tab, setTab] = useState('전환')
  const [v, setV] = useState(START)
  const row = (key: keyof typeof v) => ({ value: v[key], onChange: log(key), onDone: (n: number): void => { log(`${key}!`)(n); setV({ ...v, [key]: n }) } })
  const [color, setColor] = useState('#30a46c')
  const [speed, setSpeed] = useState('1')
  return (
    <div className={s.room}>
      <ToolBar label="넣을 것" direction="column" raised now={tab} className={s.rail}>
        {TABS.map(([label, icon]) => <ToolButton key={label} icon={icon} label={label} text="below" pressed={tab === label} onClick={() => setTab(label)} />)}
      </ToolBar>
      <main className={s.stage}>
        <div className={s.paper} />
        <FloatBar label="재생">
          <ToolButton icon={SkipBack} label="처음으로" shortcut="Home" onClick={() => setV(START)} /><ToolButton icon={Play} label="재생" shortcut="Space" pressed />
          <ToolButton icon={SkipForward} label="끝으로" shortcut="End" />
          <ToolDivider />
          <div className={s.zoom}>
            <Slider label="타임라인 확대" min={0} max={1000} value={300} text={(n) => `${Math.round(n / 10)}%`} onChange={log('zoom')} onDone={log('zoom!')} />
          </div>
        </FloatBar>
      </main>
      <aside className={s.side}>
        <Panel title="창고 선반" icon={Film} actions={<IconButton size="sm" icon={Trash2} label="지우기" />}>
          <Fold title="자리와 크기">
            <SliderRow label="크기" min={1} max={400} unit="%" reset={100} after={<i className={s.key} data-on />} {...row('size')} />
            <SliderRow label="밝기" min={-100} max={100} origin={0} reset={0} after={<i className={s.key} />} {...row('bright')} />
            <SliderRow label="대비" min={-100} max={100} origin={0} reset={0} after={<i className={s.key} />} {...row('contrast')} />
            <SliderRow label="길이" min={0.1} max={5} step={0.1} unit="초" after={null} {...row('len')} />
            <div className={s.pair}><NumberField label="가로 자리" prefix="X" {...row('x')} /><NumberField label="세로 자리" prefix="Y" step={0.5} {...row('y')} /></div>
          </Fold>
          <Fold title="속도">
            <div className={s.line}><span>빠르기</span><Choice label="빠르기" size="sm" value={speed} options={SPEEDS} onChange={setSpeed} /></div>
          </Fold>
          <Fold title="한 색 지우기" defaultOpen={false}>
            <div className={s.line}><span>지울 색</span><ColorField label="지울 색" showCode value={color} onChange={log('key')} onDone={setColor} /></div>
          </Fold>
        </Panel>
      </aside>
    </div>
  )
}

const root = document.documentElement
const [view = '', theme = 'light', motion = 'off'] = location.hash.slice(1).split('/')
root.dataset['theme'] = theme
root.dataset['motion'] = motion
loadAppFont()
watchPointer()
const page = view.startsWith('strip') ? <Strip n={Number(view.split('-')[1])} /> : view.startsWith('tools') ? <Tools n={Number(view.split('-')[1])} /> : view === 'movie' ? <Movie /> : <Picture />
createRoot(document.getElementById('root')!).render(<TooltipProvider delayDuration={400}>{page}</TooltipProvider>)
