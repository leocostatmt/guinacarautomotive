import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE_AUTO } from '../MotionPrimitives'
import ChatPanel from './ChatPanel'
import './ChatWidget.css'

export default function ChatModal({
  open,
  onClose,
  contextoTipo,
  contextoId,
  conversaId,
  perspective = 'CLIENTE',
  onConversationUpdated,
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="gc-chat-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.()
          }}
        >
          <motion.div
            className="gc-chat-modal-drawer"
            initial={{ x: 42, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 42, opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_AUTO }}
          >
            <ChatPanel
              contextoTipo={contextoTipo}
              contextoId={contextoId}
              conversaId={conversaId}
              perspective={perspective}
              onClose={onClose}
              onConversationUpdated={onConversationUpdated}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
