import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { products as fallbackProducts } from '../data/products'
import { CatalogContext } from './CatalogContext'
import { CATALOG_CHANGED_EVENT, setCatalogProducts } from '../lib/catalog'
import { fetchPublicProducts } from '../services/products'
import { backendMode, supabase } from '../services/supabase/client'

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(backendMode !== 'supabase')
  const [version, setVersion] = useState(0)

  const refresh = useCallback(async () => {
    if (backendMode !== 'supabase') {
      setCatalogProducts(fallbackProducts)
      setVersion((current) => current + 1)
      return
    }

    try {
      const remoteProducts = await fetchPublicProducts()
      setCatalogProducts(remoteProducts)
    } catch {
      setCatalogProducts(fallbackProducts)
    } finally {
      setVersion((current) => current + 1)
      setReady(true)
    }
  }, [])

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => {
      void refresh()
    }, 0)

    function handleCatalogChanged() {
      void refresh()
    }

    window.addEventListener(CATALOG_CHANGED_EVENT, handleCatalogChanged)

    return () => {
      window.clearTimeout(initialRefresh)
      window.removeEventListener(CATALOG_CHANGED_EVENT, handleCatalogChanged)
    }
  }, [refresh])

  useEffect(() => {
    if (backendMode !== 'supabase' || !supabase) {
      return
    }

    const client = supabase
    const channel = client
      .channel('nahla-aya-products')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => {
          void refresh()
        },
      )
      .subscribe()

    return () => {
      void client.removeChannel(channel)
    }
  }, [refresh])

  useEffect(() => {
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') {
        void refresh()
      }
    }

    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)

    return () => {
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [refresh])

  const value = useMemo(() => ({ refresh, version }), [refresh, version])

  if (!ready) {
    return (
      <div className="catalog-loading" role="status">
        Carregando catálogo...
      </div>
    )
  }

  return (
    <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
  )
}
