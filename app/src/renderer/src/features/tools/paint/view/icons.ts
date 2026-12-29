/** 되돌리기 목록의 그림. 작업자는 이름만 보낸다 */
import {
  ArrowLeftRight, Blend, Brush, Columns2, Contrast, Copy, Crop, Eraser, Eye, EyeOff, FilePlus, FlipHorizontal2, FlipVertical2, Image, Layers, Lock,
  type LucideIcon, Merge, Move, PaintBucket, Pencil, Plus, RotateCw, Scan, Shapes, SlidersHorizontal, Sparkles, SquareDashed, SquareDashedMousePointer, Stamp,
  Trash2, Type, WandSparkles, X
} from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  'arrow-left-right': ArrowLeftRight, blend: Blend, brush: Brush, 'columns-2': Columns2, contrast: Contrast, copy: Copy, crop: Crop, eraser: Eraser, eye: Eye,
  'eye-off': EyeOff, 'file-plus': FilePlus, 'flip-h': FlipHorizontal2, 'flip-v': FlipVertical2,
  image: Image, layers: Layers, lock: Lock, merge: Merge, move: Move,
  'paint-bucket': PaintBucket, pencil: Pencil, plus: Plus, 'rotate-cw': RotateCw, scan: Scan, shapes: Shapes, sliders: SlidersHorizontal, sparkles: Sparkles,
  'square-dashed': SquareDashed, 'move-edge': SquareDashedMousePointer, stamp: Stamp, trash: Trash2, type: Type, wand: WandSparkles, x: X
}
export const iconOf = (name: string): LucideIcon => ICONS[name] ?? Brush
