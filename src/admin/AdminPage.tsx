import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, Check, LogOut, PackagePlus, RefreshCw, Save, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { defaultCategories, products as starterProducts, money, type Category } from '../products'
import { useCatalog } from '../data/CatalogProvider'

type ProductRow = { id: string; name: string; category: Category; price: number; old_price: number | null; image: string; color: string; badge: string | null; description: string; active: boolean; sold_out: boolean }
type OrderRow = { id: string; order_number: string; customer_name: string; email: string; address: string; city: string; postal_code: string; total: number; status: string; created_at: string }
type OrderItem = { order_id: string; name: string; quantity: number; unit_price: number }
const statuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']
const makeBlank = (category = 'Essentials') => ({ id: '', name: '', category: category as Category, price: '', old_price: '', image: starterProducts[0].image, color: '#806b5a', badge: '', description: '', active: true, sold_out: false })
const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp']

export function AdminPage() {
  const { user, profile, loading } = useAuth()
  const { refresh: refreshCatalog } = useCatalog()
  const [products, setProducts] = useState<ProductRow[]>([])
  const [categories, setCategories] = useState<Category[]>(defaultCategories)
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [items, setItems] = useState<OrderItem[]>([])
  const [form, setForm] = useState(makeBlank())
  const [categoryInput, setCategoryInput] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageInputKey, setImageInputKey] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    if (!supabase) return
    setBusy(true)
    setError('')
    const [productResult, categoryResult, orderResult, itemResult] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('name').order('name'),
      supabase.from('orders').select('id,order_number,customer_name,email,address,city,postal_code,total,status,created_at').order('created_at', { ascending: false }).limit(100),
      supabase.from('order_items').select('order_id,name,quantity,unit_price').order('name'),
    ])
    const failure = productResult.error || orderResult.error || itemResult.error
    if (failure) setError(failure.message)
    else {
      setProducts((productResult.data ?? []) as ProductRow[])
      setOrders((orderResult.data ?? []) as OrderRow[])
      setItems((itemResult.data ?? []) as OrderItem[])
      if (!categoryResult.error && categoryResult.data) setCategories(categoryResult.data.map((row) => row.name))
      else setError('Category management needs the latest database setup. Run the catalog update SQL from the project’s Supabase folder.')
    }
    setBusy(false)
  }

  useEffect(() => { if (profile?.role === 'admin') void load() }, [profile?.role])

  if (loading) return <div className="page"><p className="auth-intro">Checking your admin access…</p></div>
  if (!user) return <Navigate to="/login?next=%2Fadmin" replace/>
  if (!profile || profile.role !== 'admin') return <div className="page auth-page"><div className="auth-card"><ShieldCheck size={28}/><span className="eyebrow">PRIVATE STORE AREA</span><h1>Admin access only.</h1><p className="auth-intro">This account does not have store administrator access. The owner can grant access using the secure setup instructions in the README.</p><Link className="button red" to="/account">Return to your account <ArrowRight size={16}/></Link></div></div>

  const startNew = () => { setForm(makeBlank(categories[0] ?? 'Essentials')); setEditing(null); setImageFile(null); setImageInputKey((key) => key + 1); setError(''); setNotice('') }
  const editProduct = (product: ProductRow) => { setForm({ id: product.id, name: product.name, category: product.category, price: String(product.price), old_price: product.old_price == null ? '' : String(product.old_price), image: product.image, color: product.color, badge: product.badge ?? '', description: product.description, active: product.active, sold_out: product.sold_out }); setEditing(product.id); setImageFile(null); setImageInputKey((key) => key + 1); setNotice(''); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  const addCategory = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    const name = categoryInput.trim().replace(/\s+/g, ' ')
    if (name.length < 2 || name.length > 40) { setError('Category names must be 2 to 40 characters.'); return }
    if (categories.some((category) => category.toLowerCase() === name.toLowerCase())) { setError('That category already exists.'); return }
    setBusy(true); setError(''); setNotice('')
    const { error: insertError } = await supabase.from('categories').insert({ name })
    setBusy(false)
    if (insertError) { setError(insertError.message); return }
    setCategoryInput(''); setNotice(`Category “${name}” added.`)
    await Promise.all([load(), refreshCatalog()])
  }

  const removeCategory = async (name: string) => {
    if (!supabase) return
    if (categories.length <= 1) { setError('Keep at least one category in the store.'); return }
    setBusy(true); setError(''); setNotice('')
    const { count, error: countError } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('category', name)
    if (countError) { setBusy(false); setError(countError.message); return }
    if ((count ?? 0) > 0) { setBusy(false); setError(`Move or remove the ${(count ?? 0)} product(s) in “${name}” before removing this category.`); return }
    const { error: deleteError } = await supabase.from('categories').delete().eq('name', name)
    setBusy(false)
    if (deleteError) { setError(deleteError.message); return }
    setNotice(`Category “${name}” removed.`)
    await Promise.all([load(), refreshCatalog()])
  }

  const submitProduct = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setError(''); setNotice('')
    const id = (editing || form.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!id) { setError('Enter a product name.'); return }
    const price = Number(form.price)
    if (!Number.isFinite(price) || price <= 0) { setError('Enter a product price greater than zero in EGP.'); return }
    if (imageFile && (!allowedImageTypes.includes(imageFile.type) || imageFile.size > MAX_IMAGE_SIZE)) { setError('Choose a JPG, PNG, or WebP image up to 5 MB.'); return }
    setBusy(true)
    let image = form.image
    let uploadedPath: string | null = null
    if (imageFile) {
      const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const path = `${crypto.randomUUID()}-${safeName}`
      const { data: uploaded, error: uploadError } = await supabase.storage.from('product-images').upload(path, imageFile, { cacheControl: '3600', contentType: imageFile.type, upsert: false })
      if (uploadError || !uploaded) { setBusy(false); setError(`Image upload failed: ${uploadError?.message ?? 'Please try again.'}`); return }
      uploadedPath = uploaded.path
      image = supabase.storage.from('product-images').getPublicUrl(uploaded.path).data.publicUrl
    }
    const payload = { id, name: form.name.trim(), category: form.category, price, old_price: form.old_price ? Number(form.old_price) : null, image, color: form.color, badge: form.badge.trim() || null, description: form.description.trim(), active: form.active, sold_out: form.sold_out }
    const result = editing ? await supabase.from('products').update(payload).eq('id', editing) : await supabase.from('products').insert(payload)
    setBusy(false)
    if (result.error) {
      if (uploadedPath) await supabase.storage.from('product-images').remove([uploadedPath])
      setError(result.error.message)
      return
    }
    const savedNotice = editing ? 'Product updated.' : 'Product added.'
    startNew(); setNotice(savedNotice)
    await Promise.all([load(), refreshCatalog()])
  }

  const toggleAvailability = async (product: ProductRow) => {
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    const nextValue = !product.sold_out
    const { error: updateError } = await supabase.from('products').update({ sold_out: nextValue }).eq('id', product.id)
    setBusy(false)
    if (updateError) { setError(updateError.message); return }
    setNotice(nextValue ? 'Product marked sold out.' : 'Product marked in stock.')
    await Promise.all([load(), refreshCatalog()])
  }

  const removeProduct = async (product: ProductRow) => {
    if (!supabase || !window.confirm(`Permanently remove “${product.name}” from the catalog? Existing order history will be kept.`)) return
    setBusy(true); setError(''); setNotice('')
    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id)
    setBusy(false)
    if (deleteError) { setError(deleteError.message); return }
    const storageMarker = '/storage/v1/object/public/product-images/'
    if (product.image.includes(storageMarker)) {
      const imagePath = decodeURIComponent(product.image.split(storageMarker)[1])
      await supabase.storage.from('product-images').remove([imagePath])
    }
    setNotice('Product permanently removed. Existing order records were kept.')
    await Promise.all([load(), refreshCatalog()])
  }

  const updateStatus = async (orderId: string, status: string) => {
    if (!supabase) return
    const { error: updateError } = await supabase.from('orders').update({ status }).eq('id', orderId)
    if (updateError) setError(updateError.message)
    else { setOrders((current) => current.map((order) => order.id === orderId ? { ...order, status } : order)); setNotice('Order status updated.') }
  }

  return <div className="page admin-page"><div className="admin-top"><div><span className="eyebrow">OWL STORE · CONTROL ROOM</span><h1>Store admin.</h1><p>Signed in as {user.email}</p></div><div className="account-actions"><button className="button outline" onClick={() => void load()} disabled={busy}><RefreshCw size={14}/> Refresh</button><button className="button outline" onClick={() => void supabase?.auth.signOut()}><LogOut size={15}/> Sign out</button></div></div>
    {notice && <div className="success-message" role="status"><Check size={16}/>{notice}</div>}{error && <div className="errors" role="alert">{error}</div>}
    <div className="admin-stats"><div><span>PRODUCTS</span><strong>{products.filter((product) => product.active).length}</strong></div><div><span>ORDERS</span><strong>{orders.length}</strong></div><div><span>NEEDS ATTENTION</span><strong>{orders.filter((order) => order.status === 'pending').length}</strong></div></div>
    <section className="admin-section"><div className="section-head"><div><span className="eyebrow">STORE ORGANIZATION</span><h2>Categories</h2></div></div><form className="category-add-form" onSubmit={addCategory}><label className="field">NEW CATEGORY<input required minLength={2} maxLength={40} value={categoryInput} onChange={(event) => setCategoryInput(event.target.value)} placeholder="For example, Lighting"/></label><button className="button red" disabled={busy}><PackagePlus size={15}/> Add category</button></form><div className="admin-categories">{categories.map((category) => <div className="admin-category" key={category}><span>{category}</span><button className="table-action danger-action" disabled={busy || categories.length <= 1} onClick={() => void removeCategory(category)}><Trash2 size={13}/> Remove</button></div>)}</div><p className="muted">A category can be removed after all its products have been moved to another category or deleted.</p></section>
    <section className="admin-section"><div className="section-head"><div><span className="eyebrow">CATALOG MANAGEMENT</span><h2>{editing ? 'Edit a product' : 'Add a product'}</h2></div>{editing && <button className="button outline" onClick={startNew}>Cancel edit</button>}</div>
      <form className="admin-form" onSubmit={submitProduct}><label className="field">PRODUCT NAME<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="A considered object"/></label><label className="field">CATEGORY<select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label className="field">PRICE (EGP)<input required type="number" min="1" step="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="2,500"/></label><label className="field">OLD PRICE (OPTIONAL, EGP)<input type="number" min="0" step="1" value={form.old_price} onChange={(event) => setForm({ ...form, old_price: event.target.value })} placeholder="2,900"/></label><label className="field admin-photo-field">PRODUCT IMAGE<input key={imageInputKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}/><small>{imageFile ? `${imageFile.name} selected` : editing ? 'Choose a new JPG, PNG, or WebP image to replace this product photo (up to 5 MB).' : 'Choose a JPG, PNG, or WebP image (up to 5 MB). If you leave this empty, the starter photo is used.'}</small></label><label className="field">BADGE (OPTIONAL)<input value={form.badge} onChange={(event) => setForm({ ...form, badge: event.target.value })} placeholder="NEW"/></label><label className="field admin-description">DESCRIPTION<textarea required minLength={10} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the product"/></label><label className="admin-check"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })}/> Show in the store</label><label className="admin-check"><input type="checkbox" checked={form.sold_out} onChange={(event) => setForm({ ...form, sold_out: event.target.checked })}/> Mark as sold out</label><button className="button red" disabled={busy}><Save size={15}/>{busy ? 'Saving…' : editing ? 'Save product' : <><Upload size={15}/> Add product</>}</button></form>
      <div className="table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Store status</th><th>Actions</th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{product.category}</td><td>{money(Number(product.price))}</td><td><span className={`status-pill ${product.active && !product.sold_out ? 'active' : product.sold_out ? 'sold-out' : ''}`}>{!product.active ? 'Hidden' : product.sold_out ? 'Sold out' : 'Live'}</span></td><td><div className="admin-product-actions"><button className="table-action" disabled={busy} onClick={() => editProduct(product)}>Edit</button><button className="table-action" disabled={busy} onClick={() => void toggleAvailability(product)}>{product.sold_out ? 'Mark in stock' : 'Mark sold out'}</button><button className="table-action danger-action" disabled={busy} onClick={() => void removeProduct(product)}>Remove product</button></div></td></tr>)}</tbody></table>{!products.length && <p className="muted">No products yet. Run the included database setup SQL to add the starter collection.</p>}</div>
    </section>
    <section className="admin-section"><div className="section-head"><div><span className="eyebrow">CUSTOMER ORDERS</span><h2>Recent orders</h2></div></div>{!orders.length && !busy ? <p className="muted">Customer orders placed after setup will appear here.</p> : <div className="table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td>{order.order_number}</td><td><strong>{order.customer_name}</strong><small className="table-sub">{order.email}<br/>{order.address}, {order.city} {order.postal_code}</small></td><td>{new Date(order.created_at).toLocaleDateString()}</td><td>{items.filter((item) => item.order_id === order.id).map((item) => `${item.quantity} × ${item.name}`).join(', ') || '—'}</td><td>{money(Number(order.total))}</td><td><select className="status-select" aria-label={`Status for ${order.order_number}`} value={order.status} onChange={(event) => void updateStatus(order.id, event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div>}</section>
  </div>
}
