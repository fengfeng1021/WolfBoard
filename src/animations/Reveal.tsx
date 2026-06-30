import { useRef, type ReactNode } from 'react'
import { useEnterTween } from './hooks'

interface RevealProps {
  children: ReactNode
  className?: string
  fromY?: number
}

/** Wrapper that fades + slides its children in on mount (motion-aware). */
export function Reveal({ children, className, fromY = 10 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEnterTween(ref, fromY)
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
