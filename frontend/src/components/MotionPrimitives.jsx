import { motion, AnimatePresence } from 'framer-motion'

export const EASE_AUTO = [0.22, 1, 0.36, 1]

export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.7,
}

export const SPRING_SMOOTH = {
  type: 'spring',
  stiffness: 300,
  damping: 28,
}

/**
 * Transição fluida de página (rota completa ou conteúdo interno)
 * Rápida e nítida para manter máxima agilidade operacional.
 */
export function PageTransition({ children, routeKey, className = '', style }) {
  return (
    <motion.div
      key={routeKey}
      className={className}
      style={style}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: EASE_AUTO }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Transição animada para troca de abas ou etapas de assistente (wizard).
 * direction: 1 (avançando) | -1 (voltando) | 0 (fade vertical suave)
 */
export function AnimatedSwitchPanel({ activeKey, direction = 0, children, className = '' }) {
  const xOffset = direction === 0 ? 0 : direction > 0 ? 22 : -22
  const yOffset = direction === 0 ? 10 : 0

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeKey}
        className={className}
        initial={{ opacity: 0, x: xOffset, y: yOffset }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        exit={{ opacity: 0, x: -xOffset * 0.6, y: -yOffset * 0.6 }}
        transition={{ duration: 0.22, ease: EASE_AUTO }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

const staggerContainerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
}

const staggerItemVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.3,
      ease: EASE_AUTO,
    },
  },
}

export function StaggerContainer({ children, className = '', style }) {
  return (
    <motion.div
      className={className}
      style={style}
      variants={staggerContainerVariants}
      initial="hidden"
      animate="show"
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = '', style, onClick }) {
  return (
    <motion.div
      className={className}
      style={style}
      variants={staggerItemVariants}
      onClick={onClick}
    >
      {children}
    </motion.div>
  )
}

/**
 * Expansão/recolhimento suave para filtros opcionais e menus recolhíveis.
 */
export function AnimatedCollapse({ open, children, className = '' }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className={className}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22, ease: EASE_AUTO }}
          style={{ overflow: 'hidden' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Lightbox animado com zoom elástico e fundo com blur suave.
 */
export function AnimatedLightbox({ url, onClose, alt = 'Foto ampliada' }) {
  return (
    <AnimatePresence>
      {url && (
        <motion.div
          className="admin-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 10 }}
            transition={SPRING_SMOOTH}
            style={{ maxWidth: '94vw', maxHeight: '90vh', position: 'relative' }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={url}
              alt={alt}
              style={{
                maxWidth: '90vw',
                maxHeight: '86vh',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
              }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ position: 'absolute', top: 12, right: 12 }}
              onClick={onClose}
            >
              ✕ Fechar
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
