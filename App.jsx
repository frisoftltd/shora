import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  if (loading) return (
    <div className="loading-screen">
      <div className="loading-logo">
        <svg width="48" height="48" viewBox="0 0 100 100" fill="none">
          <rect width="100" height="100" rx="22" fill="#0F6E56"/>
          <rect x="19" y="57" width="16" height="23" rx="8" fill="white"/>
          <rect x="41" y="40" width="16" height="40" rx="8" fill="white"/>
          <rect x="63" y="24" width="16" height="56" rx="8" fill="white"/>
        </svg>
        <span>Shora</span>
      </div>
    </div>
  )

  return session ? <Dashboard session={session} /> : <Auth />
}
