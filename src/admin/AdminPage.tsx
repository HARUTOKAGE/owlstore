import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, Check, LogOut, PackagePlus, RefreshCw, Save, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { products as starterProducts, money, type Category } from '../products'
import { useCatalog } from '../data/CatalogProvider'

type ProductRow = { id: string; name: string; category: Category; price: number; old_price: number | null; image: string; color: string; badge: string | null; description: string; active: boolean }
type OrderRow = { id: string; order_number: string; customer_name: string; email: string; address: string; city: string; postal_code: string; total: number; status: string; created_at: string }
type OrderItem = { order_id: string; name: string; quantity: number; unit_price: number }
const categories: Category[] = ['Accessories', 'Electronics', 'Home', 'Essentials']
const statuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']
const blank = { id: '', name: '', category: 'Essentials' as Category, price: '', old_price: '', image: starterProducts[0].image, color: '#806b5a', badge: '', description: '', active: true }

export function AdminPage() {
  const { user, profile, loading } = useAuth()
  const { refresh: refreshCatalog } = useCatalog()
  const [products, setProducts] = useState<ProductRow[]>([])
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [items, setItems] = useState<OrderItem[]>([])
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    if (!supabase) return
    setBusy(true); setError('')
    const [productResult, orderResult, itemResult] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('id,order_number,customer_name,email,address,city,postal_code,total,status,created_at').order('created_at', { ascending: false }).limit(100),
      supabase.from('order_items').select('order_id,name,quantity,unit_price').order('name'),
    ])
    const failure = productResult.error || orderResult.error || itemResult.error
    if (failure) setError(failure.message)
    else { setProducts((productResult.data ?? []) as ProductRow[]); setOrders((orderResult.data ?? []) as OrderRow[]); setItems((itemResult.data ?? []) as OrderItem[]) }
    setBusy(false)
  }

  useEffect(() => { if (profile?.role === 'admin') void load() }, [profile?.role])

  if (loading) return <div className="page"><p className="auth-intro">Checking your admin access…</p></div>
  if (!user) return <Navigate to="/login?next=%2Fadmin" replace/>
  if (!profile || profile.role !== 'admin') return <div className="page auth-page"><div className="auth-card"><ShieldCheck size={28}/><span className="eyebrow">PRIVATE STORE AREA</span><h1>Admin access only.</h1><p className="auth-intro">This account does not have store administrator access. The owner can grant access using the secure setup instructions in the README.</p><Link className="button red" to="/account">Return to your account <ArrowRight size={16}/></Link></div></div>

  const startNew = () => { setForm(blank); setEditing(null); setError(''); setNotice('') }
  const editProduct = (product: ProductRow) => { setForm({ id: product.id, name: product.name, category: product.category, price: String(product.price), old_price: product.old_price == null ? '' : String(product.old_price), image: product.image, color: product.color, badge: product.badge ?? '', description: product.description, active: product.active }); setEditing(product.id); setNotice(''); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const submitProduct = async (event: FormEvent) => {
    event.preventDefault(); if (!supabase) return
    setError(''); setNotice('')
    const id = (editing || form.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!id) { setError('Enter a product name.'); return }
    setBusy(true)
    const payload = { id, name: form.name.trim(), category: form.category, price: Number(form.price), old_price: form.old_price ? Number(form.old_price) : null, image: form.image, color: form.color, badge: form.badge.trim() || null, description: form.description.trim(), active: form.active }
    const result = editing ? await supabase.from('products').update(payload).eq('id', editing) : await supabase.from('products').insert(payload)
    setBusy(false)
    if (result.error) { setError(result.error.message); return }
    setNotice(editing ? 'Product updated.' : 'Product added.'); startNew(); setNotice(editing ? 'Product updated.' : 'Product added.')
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
    <section className="admin-section"><div className="section-head"><div><span className="eyebrow">CATALOG MANAGEMENT</span><h2>{editing ? 'Edit a product' : 'Add a product'}</h2></div>{editing && <button className="button outline" onClick={startNew}>Cancel edit</button>}</div>
      <form className="admin-form" onSubmit={submitProduct}><label className="field">PRODUCT NAME<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="A considered object"/></label><label className="field">CATEGORY<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label className="field">PRICE (USD)<input required type="number" min="0.01" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="49"/></label><label className="field">OLD PRICE (OPTIONAL)<input type="number" min="0" step="0.01" value={form.old_price} onChange={(e) => setForm({ ...form, old_price: e.target.value })} placeholder="59"/></label><label className="field">PRODUCT PHOTO<select value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })}>{starterProducts.map((product) => <option key={product.image} value={product.image}>{product.name}</option>)}</select></label><label className="field">BADGE (OPTIONAL)<input value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} placeholder="NEW"/></label><label className="field admin-description">DESCRIPTION<textarea required minLength={10} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the product"/></label><label className="admin-check"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })}/> Show in the store</label><button className="button red" disabled={busy}><Save size={15}/>{busy ? 'Saving…' : editing ? 'Save product' : <><PackagePlus size={15}/> Add product</>}</button></form>
      <div className="table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Store status</th><th></th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td>{product.name}</td><td>{product.category}</td><td>{money(Number(product.price))}</td><td><span className={`status-pill ${product.active ? 'active' : ''}`}>{product.active ? 'Live' : 'Hidden'}</span></td><td><button className="table-action" onClick={() => editProduct(product)}>Edit</button></td></tr>)}</tbody></table>{!products.length && <p className="muted">No products yet. Run the included database setup SQL to add the starter collection.</p>}</div>
    </section>
    <section className="admin-section"><div className="section-head"><div><span className="eyebrow">CUSTOMER ORDERS</span><h2>Recent orders</h2></div></div>{!orders.length && !busy ? <p className="muted">Customer orders placed after setup will appear here.</p> : <div className="table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td>{order.order_number}</td><td><strong>{order.customer_name}</strong><small className="table-sub">{order.email}<br/>{order.address}, {order.city} {order.postal_code}</small></td><td>{new Date(order.created_at).toLocaleDateString()}</td><td>{items.filter((item) => item.order_id === order.id).map((item) => `${item.quantity} × ${item.name}`).join(', ') || '—'}</td><td>{money(Number(order.total))}</td><td><select className="status-select" aria-label={`Status for ${order.order_number}`} value={order.status} onChange={(e) => void updateStatus(order.id, e.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div>}</section>
  </div>
}
