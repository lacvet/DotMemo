/** 덮는 창의 아이콘. lucide-react를 쓰면 React가 함께 와서, 선만 있는 lucide를 쓴다 */
import {
  AppWindow, ChevronUp, Clock, Eye, GripVertical, History, LassoSelect, LayoutGrid, Monitor, MousePointer2, RefreshCw, SquareDashed, UnfoldVertical, X
} from 'lucide'
import { svg } from './dom'

const ICONS = {
  region: SquareDashed, window: AppWindow, screen: Monitor, scroll: UnfoldVertical, free: LassoSelect, last: History, delay: Clock, cursor: MousePointer2, app: Eye, close: X, grip: GripVertical,
  up: ChevronUp, all: LayoutGrid, again: RefreshCw
}
export type IconName = keyof typeof ICONS

export const icon = (name: IconName, size = 20): SVGElement =>
  svg('svg', {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round',
    'stroke-linejoin': 'round', 'aria-hidden': 'true'
  }, ...ICONS[name].map(([tag, attrs]) => svg(tag, attrs)))
