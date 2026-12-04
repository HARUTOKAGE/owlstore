import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, LogOut } from 'lucide-react'
import { useAuth } from './AuthProvider'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { money } from '../products'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const next = params.get('next') || '/account'

  useEffect(() => { if (user) navigate(next, { replace: true }) }, [user, next, navigate])

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setMessage('')
    if (!supabase) return
    setBusy(true)
    try {
      if (mode === 'register') {
        const { data, error: authError } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
        })
        if (authError) throw authError
        if (data.session) navigate(next, { replace: true })
        else setMessage('Account created. Check your email to confirm your address, then sign in.')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) throw authError
        navigate(next, { replace: true })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not complete that request. Please try again.')
    } finally { setBusy(false) }
  }

  return <div className="page auth-page"><div className="auth-card">
    <span className="eyebrow">{mode === 'register' ? 'MAKE YOURSELF AT HOME' : 'WELCOME BACK'}</span>
    <h1>{mode === 'register' ? 'Create your account.' : 'Sign in.'}</h1>
    <p className="auth-intro">{mode === 'register' ? 'Keep track of your orders and make your next visit feel familiar.' : 'Sign in to see your account and orders.'}</p>
    {!isSupabaseConfigured && <div className="setup-callout" role="status"><b>One-time setup needed</b><span>Add the Supabase project URL and publishable key to the deployment settings. Follow the “Online accounts setup” section in the README.</span></div>}
    {message && <div className="success-message" role="status"><Check size={16}/>{message}</div>}
    {error && <div className="errors" role="alert">{error}</div>}
    <form className="auth-form" onSubmit={submit}>
      {mode === 'register' && <label className="field">FULL NAME<input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} placeholder="Your name"/></label>}
      <label className="field">EMAIL ADDRESS<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <label className="field">PASSWORD<input required type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} placeholder="At least 8 characters"/></label>
      <button className="button red auth-submit" disabled={!isSupabaseConfigured || busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'} <ArrowRight size={16}/></button>
    </form>
    <div className="auth-switch">{mode === 'register' ? <>Already have an account? <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></> : <>New to OWL STORE? <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></>}</div>
  </div></div>
}

type OrderRow = { id: string; order_number: string; total: number; status: string; created_at: string }

export function AccountPage() {
  const { user, profile, loading } = useAuth()
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!user || !supabase) return
    setBusy(true)
    supabase.from('orders').select('id,order_number,total,status,created_at').order('created_at', { ascending: false })
      .then(({ data, error: queryError }) => { if (queryError) setError(queryError.message); else setOrders((data ?? []) as OrderRow[]); setBusy(false) }, (queryError: Error) => { setError(queryError.message); setBusy(false) })
  }, [user?.id])
  if (loading) return <div className="page"><p className="auth-intro">Loading your account…</p></div>
  if (!user) return <Navigate to="/login?next=%2Faccount" replace/>
  return <div className="page account-page"><span className="eyebrow">YOUR OWL STORE ACCOUNT</span><h1>Hello, {(profile?.full_name || user.email || 'there').split(' ')[0]}.</h1><p className="auth-intro">Signed in as {user.email}</p>
    <div className="account-actions">{profile?.role === 'admin' && <Link className="button red" to="/admin">Open store admin <ArrowRight size={16}/></Link>}<button className="button outline" onClick={() => void supabase?.auth.signOut()}><LogOut size={15}/> Sign out</button></div>
    <section className="account-orders"><div className="section-head"><div><span className="eyebrow">YOUR PURCHASES</span><h2>Order history</h2></div></div>
      {error && <div className="errors" role="alert">{error}</div>}{busy ? <p className="muted">Loading orders…</p> : orders.length ? <div className="table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td>{order.order_number}</td><td>{new Date(order.created_at).toLocaleDateString()}</td><td><span className="status-pill">{order.status}</span></td><td>{money(Number(order.total))}</td></tr>)}</tbody></table></div> : <div className="empty-account"><h3>No orders yet.</h3><p>Your confirmed orders will appear here.</p><Link className="text-link" to="/shop">Explore the collection <ArrowRight size={15}/></Link></div>}
    </section>
  </div>
}
