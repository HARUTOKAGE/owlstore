import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { freeShippingThreshold, money, shippingFee, type Product } from '../products'
const imageFiles = import.meta.glob('../assets/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const imageFor = (image: string) => /^https?:\/\//i.test(image) ? image : imageFiles[`../assets/${image}.jpg`]

type Line = { productId: string; quantity: number; product: Product }
type SavedOrder = { order_number: string; total: number }
export function CheckoutPage({ lines, subtotal, setCart }: { lines: Line[]; subtotal: number; setCart: (lines: { productId: string; quantity: number }[]) => void }) {
  const { user, profile, loading } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [zip, setZip] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [order, setOrder] = useState<SavedOrder | null>(null)
  const [email, setEmail] = useState('')
  const shipping = subtotal >= freeShippingThreshold ? 0 : shippingFee
  const hasSoldOut = lines.some((line) => line.product.soldOut)

  useEffect(() => { if (user) { setEmail(user.email ?? ''); setName(profile?.full_name ?? '') } }, [user?.id, profile?.full_name])
  if (loading) return <div className="page"><p className="auth-intro">Checking your account…</p></div>
  if (!user) return <Navigate to="/login?next=%2Fcheckout" replace/>
  if (order) return <div className="page confirmation"><div className="confirm-icon"><Check size={28}/></div><span className="eyebrow">ORDER RECEIVED</span><h1>Thank you, {name.split(' ')[0] || 'there'}.</h1><p>Your order is saved to your account and the store’s order list. No payment was collected.</p><div className="confirm-box"><small>ORDER REFERENCE</small><strong>{order.order_number}</strong><span>{lines.reduce((count, line) => count + line.quantity, 0)} pieces · {money(Number(order.total))}</span></div><button className="button red" onClick={() => navigate('/account')}>View your account <ArrowRight size={16}/></button></div>

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('')
    if (!supabase || !isSupabaseConfigured) { setError('Online checkout is not configured yet. Follow the setup guide in the README.'); return }
    if (!lines.length) return
    if (hasSoldOut) { setError('Remove sold-out products from your bag before placing this order.'); return }
    setBusy(true)
    const { data, error: rpcError } = await supabase.rpc('place_order', {
      p_customer_name: name.trim(), p_email: email.trim(), p_address: address.trim(), p_city: city.trim(), p_postal_code: zip.trim(),
      p_items: lines.map((line) => ({ product_id: line.productId, quantity: line.quantity })),
    })
    setBusy(false)
    if (rpcError) { setError(rpcError.message); return }
    const result = Array.isArray(data) ? data[0] : data
    if (!result?.order_number) { setError('The order could not be confirmed. Please try again.'); return }
    setOrder({ order_number: result.order_number, total: Number(result.total) })
    setCart([])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (!lines.length) return <div className="page checkout-page"><div className="empty-cart"><h2>Your bag is empty.</h2><Link className="button red" to="/shop">Browse the collection</Link></div></div>
  return <div className="page checkout-page"><div className="crumb"><Link to="/">Home</Link><span>/</span><span>Checkout</span></div><span className="eyebrow">A FEW LAST DETAILS</span><h1>Checkout</h1><div className="checkout-layout"><form onSubmit={submit} className="checkout-form">{hasSoldOut&&<div className="errors" role="alert">Your bag contains a sold-out product. <Link to="/cart">Return to your bag and remove it.</Link></div>}<div className="form-heading"><span>01</span><div><h2>Delivery details</h2><p>Your order will be saved to your account.</p></div></div>
    <label className="field">EMAIL ADDRESS<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}/></label>
    <label className="field">FULL NAME<input required autoComplete="name" minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name"/></label>
    <label className="field">ADDRESS<input required autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Street and number"/></label>
    <div className="field-row"><label className="field">CITY<input required autoComplete="address-level2" value={city} onChange={(event) => setCity(event.target.value)} placeholder="City"/></label><label className="field">POSTAL CODE<input required autoComplete="postal-code" value={zip} onChange={(event) => setZip(event.target.value)} placeholder="Postal code"/></label></div>
    <div className="demo-note"><b>PAYMENT</b><p>This store records orders but does not collect payments. Never enter card details here.</p></div>
    {error && <div className="errors" role="alert">{error}</div>}<button className="button red place-order" disabled={busy||hasSoldOut}>{hasSoldOut?'Remove sold-out items first':busy?'Saving order…':'Place order'} <ArrowRight size={16}/></button>
  </form><aside className="checkout-summary"><span className="eyebrow">YOUR SELECTION</span>{lines.map(({ product, quantity }) => <div className="mini-line" key={product.id}><div className="mini-image"><div className="product-image"><img src={imageFor(product.image)} alt={product.name}/></div><b>{quantity}</b></div><span>{product.name}</span><strong>{money(product.price * quantity)}</strong></div>)}<div className="summary-row"><span>Subtotal</span><span>{money(subtotal)}</span></div><div className="summary-row"><span>Shipping</span><span>{shipping ? money(shipping) : 'Complimentary'}</span></div><div className="summary-total"><span>Total</span><strong>{money(subtotal + shipping)}</strong></div></aside></div></div>
}
