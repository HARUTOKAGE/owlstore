import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { products as starterProducts, type Product } from '../products'
import { supabase } from '../lib/supabase'

type CatalogValue = { products: Product[]; refresh: () => Promise<void>; loading: boolean }
const CatalogContext = createContext<CatalogValue>({ products: starterProducts, refresh: async () => {}, loading: false })

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState(starterProducts)
  const [loading, setLoading] = useState(Boolean(supabase))

  const refresh = async () => {
    if (!supabase) return
    setLoading(true)
    const { data, error } = await supabase.from('products').select('id,name,category,price,old_price,image,color,badge,description').eq('active', true).order('name')
    if (!error && data) setProducts(data.map((row) => ({
      id: row.id, name: row.name, category: row.category, price: Number(row.price),
      oldPrice: row.old_price == null ? undefined : Number(row.old_price), image: row.image,
      color: row.color, badge: row.badge ?? undefined, description: row.description,
    })) as Product[])
    setLoading(false)
  }

  useEffect(() => { void refresh() }, [])
  const value = useMemo(() => ({ products, refresh, loading }), [products, loading])
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export const useCatalog = () => useContext(CatalogContext)
