import { type InputHTMLAttributes, type ReactElement, useEffect, useRef } from 'react'
import { cx } from '../lib/format'
import s from './checkbox.module.css'

export function Checkbox({ indeterminate, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { indeterminate?: boolean }): ReactElement {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!indeterminate }, [indeterminate])
  return <input ref={ref} type="checkbox" className={cx(s.check, className)} {...p} />
}
