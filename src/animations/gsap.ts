import * as gsapModule from 'gsap'
import type { gsap as gsapExport } from 'gsap'
import { useGSAP } from '@gsap/react'

type GsapInstance = typeof gsapExport
type GsapModule = typeof gsapModule & {
  default?: GsapInstance
  gsap?: GsapInstance
}

type GsapCandidate = Partial<GsapInstance> & {
  default?: GsapCandidate
  gsap?: GsapInstance
}

const resolveGsap = (module: GsapModule): GsapInstance => {
  const mod = module as GsapCandidate
  const candidates = [mod.gsap, mod.default, mod.default?.gsap, mod]
  const instance = candidates.find((candidate) => typeof candidate?.registerPlugin === 'function')

  if (!instance) {
    throw new Error('Unable to resolve GSAP runtime instance')
  }

  return instance as GsapInstance
}

const gsap = resolveGsap(gsapModule as GsapModule)

// Register the React integration plugin once, before any GSAP/useGSAP usage.
gsap.registerPlugin(useGSAP)

// Sensible global defaults: transform/opacity friendly easing & durations.
gsap.defaults({ ease: 'power2.out', duration: 0.35 })

export { gsap, useGSAP }
