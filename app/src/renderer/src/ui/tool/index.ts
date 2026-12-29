/**
 * 편집기가 함께 쓰는 부품. 첫 화면이 읽는 ../index에는 넣지 않는다. 도구의 창에서만 불러 쓴다:
 *   import { Panel, SliderRow, ToolBar } from '../../../ui/tool'
 *
 * 값이 바뀌는 것은 모두 같은 방식이다.
 * - onChange: 끄는 동안. 한 프레임에 한 번만 온다. 그림에 비춰 볼 때 쓴다.
 * - onDone: 손을 떼거나, Enter를 누르거나, 키를 한 번 누를 때. 되돌리기 한 단계로 적을 때 쓴다.
 * - 끌다가 놓치면(펜과 터치를 운영체제가 가로챌 때) onDone 없이 onChange로 처음 값이 온다. 제자리에 놓은 것도 같다.
 * 끄는 동안 부품은 스스로 따라오므로 value를 바로 바꾸지 않아도 된다. 화면 전체를 다시 그리는 상태에 onChange를 잇지 않는다.
 * 화살표처럼 부품이 쓰는 키는 바깥으로 나가지 않는다. 그 밖의 키(도구의 글쇠, Ctrl+Z)는 그대로 나간다.
 */
export { Choice, type ChoiceGroup, type ChoiceOption, type ChoiceProps } from './Choice'
export { ColorField, ColorPicker, type ColorFieldProps, type ColorPickerProps } from './Color'
export { readHex, SWATCHES, toHex, toHsv, type Hsv, type Swatch } from './hex'
export { NumberField, type NumberFieldProps } from './NumberField'
export { Fold, Panel, type PanelProps } from './Panel'
export { Slider, SliderRow, type SliderProps, type SliderRowProps } from './Slider'
export { BarNote, FloatBar, ToolBar, ToolButton, ToolDivider, type ToolBarProps, type ToolButtonProps } from './ToolBar'
