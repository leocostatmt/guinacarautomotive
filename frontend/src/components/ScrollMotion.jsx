import { useEffect, useRef } from 'react'
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useInView,
  useReducedMotion,
  animate,
} from 'framer-motion'

// Curva editorial de alta precisão (inspirada em Apple / Porsche)
export const EDITORIAL_EASE = [0.16, 1, 0.3, 1]

// Linha de disparo ~25% acima da borda inferior da tela para o surgimento acontecer bem visível
export const REVEAL_VIEWPORT_MARGIN = '0px 0px -25% 0px'

/**
 * Barra ultrafina de telemetria de rolagem fixa logo abaixo da Navbar.
 * Usa apenas transform: scaleX (100% GPU, zero reflow).
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  })
  const prefersReduced = useReducedMotion()

  if (prefersReduced) return null

  return (
    <motion.div
      className="scroll-telemetry-bar"
      style={{ scaleX }}
      aria-hidden="true"
    />
  )
}

/**
 * Revelação limpa ao rolar (transform + opacity apenas — sem travamentos).
 */
export function Reveal({
  children,
  className = '',
  delay = 0,
  duration = 0.72,
  y = 40,
  x = 0,
  scale = 1,
  amount = 'some',
  margin = REVEAL_VIEWPORT_MARGIN,
}) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, x, scale }}
      whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      viewport={{ once: true, amount, margin }}
      transition={{ duration, delay, ease: EDITORIAL_EASE }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Linha divisória vermelha animada (expande horizontalmente ao entrar na tela).
 */
export function RevealAccentLine({
  className = '',
  delay = 0.1,
  margin = REVEAL_VIEWPORT_MARGIN,
}) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <span className={`reveal-accent-line ${className}`} aria-hidden="true" />
  }

  return (
    <motion.span
      className={`reveal-accent-line ${className}`}
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 'some', margin }}
      transition={{ duration: 0.85, delay, ease: EDITORIAL_EASE }}
      aria-hidden="true"
    />
  )
}

/**
 * Imagem com parallax suave atrelado à rolagem (estilo Tesla / Porsche / BMW).
 * Atualiza transform diretamente via MotionValue sem causar re-render do React.
 */
export function ParallaxImage({
  src,
  alt,
  className = '',
  wrapperClassName = '',
  yRange = ['-7%', '7%'],
  scaleRange = [1.08, 1.0],
  loading = 'lazy',
}) {
  const containerRef = useRef(null)
  const prefersReduced = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  })

  const y = useTransform(scrollYProgress, [0, 1], yRange)
  const scale = useTransform(scrollYProgress, [0, 1], scaleRange)

  return (
    <div ref={containerRef} className={`parallax-frame ${wrapperClassName}`}>
      <motion.img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        className={className}
        style={prefersReduced ? undefined : { y, scale }}
      />
    </div>
  )
}

/**
 * Contador numérico animado estilo painel de telemetria.
 * Escreve diretamente no DOM via ref durante a animação para garantir 60fps constantes
 * sem disparar re-renders do React a cada frame.
 */
export function AnimatedCounter({
  to,
  from = 0,
  prefix = '',
  suffix = '',
  duration = 1.7,
  delay = 0,
  decimals = 0,
  className = '',
  margin = REVEAL_VIEWPORT_MARGIN,
}) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 'some', margin })
  const prefersReduced = useReducedMotion()

  const formatNumber = (val) => {
    const formatted =
      decimals > 0
        ? val.toFixed(decimals).replace('.', ',')
        : Math.round(val).toLocaleString('pt-BR')
    return `${prefix}${formatted}${suffix}`
  }

  useEffect(() => {
    const node = ref.current
    if (!node) return

    if (prefersReduced) {
      node.textContent = formatNumber(to)
      return
    }

    if (!isInView) {
      node.textContent = formatNumber(from)
      return
    }

    const controls = animate(from, to, {
      duration,
      delay,
      ease: EDITORIAL_EASE,
      onUpdate: (latest) => {
        if (ref.current) {
          ref.current.textContent = formatNumber(latest)
        }
      },
      onComplete: () => {
        if (ref.current) {
          ref.current.textContent = formatNumber(to)
        }
      },
    })

    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInView, to, from, duration, delay, decimals, prefix, suffix, prefersReduced])

  return (
    <span ref={ref} className={`animated-counter ${className}`}>
      {formatNumber(prefersReduced ? to : from)}
    </span>
  )
}
