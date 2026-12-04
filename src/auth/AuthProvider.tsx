import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type UserProfile = { id: string; full_name: string; role: 'customer' | 'admin' }
type AuthValue = { user: User | null; profile: UserProfile | null; loading: boolean; refreshProfile: () => Promise<void> }
const AuthContext = createContext<AuthValue>({ user: null, profile: null, loading: false, refreshProfile: async () => {} })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [initialized, setInitialized] = useState(!supabase)
  const [profileReadyFor, setProfileReadyFor] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setSession(data.session); setInitialized(true) }
    }).catch(() => { if (alive) setInitialized(true) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setInitialized(true)
      if (!next) { setProfile(null); setProfileReadyFor(null) }
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    let alive = true
    if (!supabase || !session?.user) { setProfile(null); setProfileReadyFor(null); return }
    setProfileReadyFor(null)
    void supabase.from('profiles').select('id,full_name,role').eq('id', session.user.id).maybeSingle()
      .then(({ data }) => { if (alive) { setProfile(data as UserProfile | null); setProfileReadyFor(session.user.id) } }, () => { if (alive) setProfileReadyFor(session.user.id) })
    return () => { alive = false }
  }, [session?.user?.id])

  const refreshProfile = async () => {
    if (!supabase || !session?.user) { setProfile(null); setProfileReadyFor(null); return }
    const { data } = await supabase.from('profiles').select('id,full_name,role').eq('id', session.user.id).maybeSingle()
    setProfile(data as UserProfile | null)
    setProfileReadyFor(session.user.id)
  }
  const loading = !initialized || Boolean(session?.user && profileReadyFor !== session.user.id)
  const value = useMemo(() => ({ user: session?.user ?? null, profile, loading, refreshProfile }), [session?.user, profile, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
