import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { products as starterProducts, defaultCategories, type Product } from '../products'
import { supabase } from '../lib/supabase'

type CatalogValue = { products: Product[]; categories: string[]; refresh: () => Promise<void>; loading: boolean }
const CatalogContext = createContext<CatalogValue>({ products: starterProducts, categories: defaultCategories, refresh: async () => {}, loading: false })

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState(starterProducts)
  const [categories, setCategories] = useState(defaultCategories)
  const [loading, setLoading] = useState(Boolean(supabase))

  const refresh = async () => {
    if (!supabase) return
    setLoading(true)
    const [productResult, categoryResult] = await Promise.all([
      supabase.from('products').select('id,name,category,price,old_price,image,color,badge,description,sold_out').eq('active', true).order('name'),
      supabase.from('categories').select('name').order('name'),
    ])
    if (!productResult.error && productResult.data) setProducts(productResult.data.map((row) => ({
      id: row.id, name: row.name, category: row.category, price: Number(row.price),
      oldPrice: row.old_price == null ? undefined : Number(row.old_price), image: row.image,
      color: row.color, badge: row.badge ?? undefined, description: row.description, soldOut: row.sold_out ?? false,
    })) as Product[])
    if (!categoryResult.error && categoryResult.data) setCategories(categoryResult.data.map((row) => row.name))
    setLoading(false)
  }

  useEffect(() => { void refresh() }, [])
  const value = useMemo(() => ({ products, categories, refresh, loading }), [products, categories, loading])
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export const useCatalog = () => useContext(CatalogContext)
