import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'

// Register the React integration plugin once, before any GSAP/useGSAP usage.
gsap.registerPlugin(useGSAP)

// Sensible global defaults: transform/opacity friendly easing & durations.
gsap.defaults({ ease: 'power2.out', duration: 0.35 })

export { gsap, useGSAP }
