import { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useAuth } from './AuthContext'
import { API_BASE_URL } from '../services/api'

const CartContext = createContext(null)
const GUEST_CART_KEY = 'guinacar:cart:guest'
const LEGACY_CART_KEY = 'guinacar:cart'
const UNSELECTED_CART_KEY = 'guinacar:cart:unselected'

function readUnselectedIds() {
  try {
    const raw = sessionStorage.getItem(UNSELECTED_CART_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeUnselectedIds(ids) {
  try {
    sessionStorage.setItem(UNSELECTED_CART_KEY, JSON.stringify(ids))
  } catch {
    // ignore storage quota errors
  }
}

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeGuestCart(items) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
  } catch {
    // ignore storage quota errors
  }
}

function normalizeItems(list) {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    id: item.id,
    name: item.name,
    price: Number(item.price),
    image: item.image || '',
    quantity: Number(item.quantity) || 1,
  }))
}

function mergeCarts(serverItems, guestItems) {
  const map = new Map()
  for (const item of serverItems) {
    map.set(item.id, { ...item })
  }
  for (const item of guestItems) {
    const existing = map.get(item.id)
    if (existing) {
      map.set(item.id, { ...existing, quantity: existing.quantity + item.quantity })
    } else {
      map.set(item.id, { ...item })
    }
  }
  return Array.from(map.values())
}

export function CartProvider({ children }) {
  const { isLoggedIn, user } = useAuth()
  const [items, setItems] = useState(() => (isLoggedIn ? [] : readGuestCart()))
  const [unselectedIds, setUnselectedIds] = useState(() => readUnselectedIds())
  const itemsRef = useRef(items)
  const wasLoggedInRef = useRef(isLoggedIn)

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    writeUnselectedIds(unselectedIds)
  }, [unselectedIds])

  // Remove chave antiga compartilhada para evitar vazamento entre contas
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_CART_KEY)
    } catch {
      // ignore
    }
  }, [])

  const syncToServer = useCallback(async (nextItems) => {
    const token = localStorage.getItem('token')
    if (!token) return
    try {
      if (nextItems.length === 0) {
        await fetch(`${API_BASE_URL}/api/carrinho`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        })
      } else {
        const res = await fetch(`${API_BASE_URL}/api/carrinho`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(nextItems),
        })
        if (res.ok) {
          const synced = await res.json().catch(() => null)
          if (Array.isArray(synced)) {
            const normalized = normalizeItems(synced)
            itemsRef.current = normalized
            setItems(normalized)
          }
        }
      }
    } catch (err) {
      console.error('Erro ao sincronizar carrinho com o servidor:', err)
    }
  }, [])

  // Sincroniza ao logar e limpa o carrinho local ao deslogar (mantendo salvo no banco!)
  useEffect(() => {
    if (!isLoggedIn) {
      if (wasLoggedInRef.current) {
        // Acabou de deslogar: limpa a exibição do carrinho sem apagar o carrinho salvo na conta
        setItems([])
        writeGuestCart([])
      } else {
        setItems(readGuestCart())
      }
      wasLoggedInRef.current = false
      return
    }

    wasLoggedInRef.current = true
    const token = localStorage.getItem('token')
    if (!token) return

    let active = true
    const guestItems = readGuestCart()

    fetch(`${API_BASE_URL}/api/carrinho`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((serverData) => {
        if (!active) return
        const serverItems = normalizeItems(serverData)

        if (guestItems.length > 0) {
          const merged = mergeCarts(serverItems, normalizeItems(guestItems))
          writeGuestCart([])
          setItems(merged)
          syncToServer(merged)
        } else {
          setItems(serverItems)
        }
      })
      .catch((err) => {
        console.error('Erro ao carregar carrinho da conta:', err)
      })

    return () => {
      active = false
    }
  }, [isLoggedIn, user?.id, syncToServer])

  const commitItems = useCallback(
    (updater) => {
      const next = updater(itemsRef.current)
      itemsRef.current = next
      setItems(next)
      if (isLoggedIn) {
        syncToServer(next)
      } else {
        writeGuestCart(next)
      }
    },
    [isLoggedIn, syncToServer]
  )

  const addToCart = useCallback(
    (product, quantity = 1) => {
      setUnselectedIds((prev) => prev.filter((id) => id !== product.id))
      commitItems((prev) => {
        const existing = prev.find((item) => item.id === product.id)
        if (existing) {
          return prev.map((item) =>
            item.id === product.id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          )
        }
        return [
          ...prev,
          {
            id: product.id,
            name: product.name,
            price: Number(product.price),
            image: product.image || '',
            quantity,
          },
        ]
      })
    },
    [commitItems]
  )

  const removeFromCart = useCallback(
    (id) => {
      setUnselectedIds((prev) => prev.filter((itemId) => itemId !== id))
      commitItems((prev) => prev.filter((item) => item.id !== id))
    },
    [commitItems]
  )

  const removePurchasedItems = useCallback(
    (purchasedIds) => {
      const idSet = new Set(purchasedIds || [])
      if (idSet.size === 0) return
      setUnselectedIds((prev) => prev.filter((itemId) => !idSet.has(itemId)))
      commitItems((prev) => prev.filter((item) => !idSet.has(item.id)))
    },
    [commitItems]
  )

  const updateQuantity = useCallback(
    (id, quantity) => {
      if (quantity < 1) return
      commitItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantity } : item))
      )
    },
    [commitItems]
  )

  const clearCart = useCallback(() => {
    setUnselectedIds([])
    commitItems(() => [])
  }, [commitItems])

  const isItemSelected = useCallback(
    (id) => !unselectedIds.includes(id),
    [unselectedIds]
  )

  const toggleItemSelection = useCallback((id) => {
    setUnselectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    )
  }, [])

  const selectedItems = useMemo(
    () => items.filter((item) => !unselectedIds.includes(item.id)),
    [items, unselectedIds]
  )

  const allSelected = useMemo(
    () => items.length > 0 && selectedItems.length === items.length,
    [items.length, selectedItems.length]
  )

  const toggleSelectAll = useCallback(() => {
    if (allSelected) {
      setUnselectedIds(itemsRef.current.map((item) => item.id))
    } else {
      setUnselectedIds([])
    }
  }, [allSelected])

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  )

  const selectedSubtotal = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [selectedItems]
  )

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  )

  const selectedCount = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedItems]
  )

  const shipping = subtotal === 0 ? 0 : subtotal >= 300 ? 0 : 24.9
  const selectedShipping =
    selectedSubtotal === 0 ? 0 : selectedSubtotal >= 300 ? 0 : 24.9
  const total = subtotal + shipping

  const value = {
    items,
    selectedItems,
    addToCart,
    removeFromCart,
    removePurchasedItems,
    updateQuantity,
    clearCart,
    isItemSelected,
    toggleItemSelection,
    toggleSelectAll,
    allSelected,
    subtotal,
    selectedSubtotal,
    shipping,
    selectedShipping,
    total,
    itemCount,
    selectedCount,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart deve ser usado dentro de um CartProvider')
  return ctx
}
