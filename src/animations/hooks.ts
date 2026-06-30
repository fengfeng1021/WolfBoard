import { useRef, type RefObject } from 'react'
import { gsap, useGSAP } from './gsap'
import { useMotionEnabled } from './useMotion'

type Ref = RefObject<HTMLElement | null>

/**
 * Mount enter animation — fade + slight upward slide.
 * Transform/opacity only. No-op (element stays visible) when motion is off.
 */
export function useEnterTween(ref: Ref, fromY = 10) {
  const enabled = useMotionEnabled()
  useGSAP(
    () => {
      if (!enabled || !ref.current) return
      gsap.from(ref.current, { autoAlpha: 0, y: fromY, duration: 0.32 })
    },
    // revertOnUpdate so toggling motion off reverts any in-flight tween + inline styles.
    { dependencies: [enabled], scope: ref, revertOnUpdate: true },
  )
}

/** Selection pulse — quick scale up & return when `active` becomes true. */
export function useSelectPulse(ref: Ref, active: boolean) {
  const enabled = useMotionEnabled()
  useGSAP(
    () => {
      if (!enabled || !active || !ref.current) return
      gsap.fromTo(
        ref.current,
        { scale: 1 },
        { scale: 1.07, duration: 0.13, yoyo: true, repeat: 1, ease: 'power2.inOut' },
      )
    },
    // Only react to selection changes — NOT to `enabled` — so toggling motion
    // while a card is selected does not re-fire the pulse.
    { dependencies: [active], scope: ref },
  )
}

/** One-shot shake (e.g. risk warning). Never loops. */
export function useShakeOnce(ref: Ref, trigger: number) {
  const enabled = useMotionEnabled()
  useGSAP(
    () => {
      if (!enabled || !ref.current || trigger <= 0) return
      gsap.fromTo(
        ref.current,
        { x: 0 },
        {
          keyframes: { x: [-8, 8, -6, 6, -3, 0] },
          duration: 0.5,
          ease: 'power2.out',
        },
      )
    },
    { dependencies: [trigger], scope: ref },
  )
}

/** Brief warm highlight: scale pop on the element + glow overlay opacity flash. */
export function usePopHighlight(ref: Ref, glowRef: Ref, depKey: string | number) {
  const enabled = useMotionEnabled()
  useGSAP(
    () => {
      if (!enabled) return
      if (ref.current) {
        gsap.fromTo(
          ref.current,
          { scale: 0.86 },
          { scale: 1, duration: 0.4, ease: 'back.out(2.2)' },
        )
      }
      if (glowRef.current) {
        gsap.fromTo(
          glowRef.current,
          { autoAlpha: 0.9 },
          { autoAlpha: 0, duration: 0.7, ease: 'power2.out' },
        )
      }
    },
    { dependencies: [depKey, enabled], scope: ref, revertOnUpdate: true },
  )
}

/** Swap-in: new content fades/slides in when `depKey` changes. */
export function useSwapIn(ref: Ref, depKey: string | number) {
  const enabled = useMotionEnabled()
  useGSAP(
    () => {
      if (!enabled || !ref.current) return
      gsap.fromTo(
        ref.current,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out' },
      )
    },
    { dependencies: [depKey, enabled], scope: ref, revertOnUpdate: true },
  )
}

/** Glow flash on an overlay element when `trigger` changes (drop feedback). */
export function useFlashGlow(glowRef: Ref, trigger: number) {
  const enabled = useMotionEnabled()
  useGSAP(
    () => {
      if (!enabled || !glowRef.current || trigger <= 0) return
      gsap.fromTo(
        glowRef.current,
        { autoAlpha: 0.8, scale: 0.9 },
        { autoAlpha: 0, scale: 1.05, duration: 0.5, ease: 'power2.out' },
      )
    },
    { dependencies: [trigger, enabled], scope: glowRef, revertOnUpdate: true },
  )
}

/** Convenience: a counter ref + bump fn to drive one-shot trigger animations. */
export function useTrigger(): [RefObject<number>, () => number] {
  const ref = useRef(0)
  const bump = () => {
    ref.current += 1
    return ref.current
  }
  return [ref, bump]
}
