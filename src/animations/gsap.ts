import * as gsapModule from 'gsap'
import type { gsap as gsapExport } from 'gsap'
import { useGSAP } from '@gsap/react'

type GsapInstance = typeof gsapExport
type GsapModule = typeof gsapModule & {
  default?: GsapInstance
  gsap?: GsapInstance
}

const gsap = ((gsapModule as GsapModule).gsap ??
  (gsapModule as GsapModule).default ??
  gsapModule) as GsapInstance

// Register the React integration plugin once, before any GSAP/useGSAP usage.
gsap.registerPlugin(useGSAP)

// Sensible global defaults: transform/opacity friendly easing & durations.
gsap.defaults({ ease: 'power2.out', duration: 0.35 })

export { gsap, useGSAP }
