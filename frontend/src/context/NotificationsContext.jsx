import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import {
  fetchNotifications,
  fetchUnreadNotificationsCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearReadNotifications,
  refreshPersonalizedOffers,
} from '../services/userActivityApi'

const NotificationsContext = createContext(null)

export function NotificationsProvider({ children }) {
  const { isLoggedIn } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const refreshUnreadCount = useCallback(async () => {
    if (!isLoggedIn) {
      setUnreadCount(0)
      return
    }
    try {
      const count = await fetchUnreadNotificationsCount()
      setUnreadCount(count)
    } catch {
      // Silencioso em polling de fundo
    }
  }, [isLoggedIn])

  const loadNotifications = useCallback(
    async (tipo = 'TODAS') => {
      if (!isLoggedIn) {
        setNotifications([])
        setUnreadCount(0)
        return []
      }
      setLoading(true)
      try {
        const res = await fetchNotifications(tipo)
        const list = Array.isArray(res?.itens) ? res.itens : []
        setNotifications(list)
        setUnreadCount(typeof res?.naoLidas === 'number' ? res.naoLidas : 0)
        return list
      } catch {
        return []
      } finally {
        setLoading(false)
      }
    },
    [isLoggedIn]
  )

  useEffect(() => {
    if (!isLoggedIn) {
      setNotifications([])
      setUnreadCount(0)
      return
    }
    loadNotifications('TODAS')
    const interval = setInterval(refreshUnreadCount, 45000)
    const onFocus = () => refreshUnreadCount()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [isLoggedIn, loadNotifications, refreshUnreadCount])

  const markAsRead = useCallback(async (id) => {
    try {
      await markNotificationRead(id)
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id)
        if (target && !target.lida) {
          setUnreadCount((c) => Math.max(0, c - 1))
        }
        return prev.map((n) => (n.id === id ? { ...n, lida: true } : n))
      })
    } catch {
      // ignore
    }
  }, [])

  const markAllAsRead = useCallback(async () => {
    try {
      await markAllNotificationsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, lida: true })))
      setUnreadCount(0)
    } catch {
      // ignore
    }
  }, [])

  const removeOne = useCallback(async (id) => {
    try {
      await deleteNotification(id)
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id)
        if (target && !target.lida) {
          setUnreadCount((c) => Math.max(0, c - 1))
        }
        return prev.filter((n) => n.id !== id)
      })
    } catch {
      // ignore
    }
  }, [])

  const clearRead = useCallback(async () => {
    try {
      await clearReadNotifications()
      setNotifications((prev) => prev.filter((n) => !n.lida))
    } catch {
      // ignore
    }
  }, [])

  const generateFreshOffers = useCallback(async () => {
    const res = await refreshPersonalizedOffers()
    await loadNotifications('TODAS')
    return res?.geradas || 0
  }, [loadNotifications])

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        loadNotifications,
        refreshUnreadCount,
        markAsRead,
        markAllAsRead,
        removeOne,
        clearRead,
        generateFreshOffers,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext)
  if (!ctx) {
    return {
      notifications: [],
      unreadCount: 0,
      loading: false,
      loadNotifications: async () => [],
      refreshUnreadCount: async () => {},
      markAsRead: async () => {},
      markAllAsRead: async () => {},
      removeOne: async () => {},
      clearRead: async () => {},
      generateFreshOffers: async () => 0,
    }
  }
  return ctx
}
