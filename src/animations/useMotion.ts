import { useEffect, useState } from 'react'
import { useGameStore } from '../store/useGameStore'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Whether rich GSAP animation should run right now.
 * False when the user enabled Performance Mode OR the OS asks for reduced motion.
 * Reactive to both signals.
 */
export function useMotionEnabled(): boolean {
  const perf = useGameStore((s) => s.game?.performanceMode ?? false)
  const [reduced, setReduced] = useState(prefersReducedMotion)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return !perf && !reduced
}
