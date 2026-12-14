import { useCallback, useEffect, useState } from 'react'
import AIChat from '@/components/ai/AIChat'
import LoginScreen from '@/components/auth/LoginScreen'
import ResetPasswordScreen from '@/components/auth/ResetPasswordScreen'
import Header from '@/components/layout/Header'
import MobileMenu from '@/components/layout/MobileMenu'
import MobileNav from '@/components/layout/MobileNav'
import Sidebar from '@/components/layout/Sidebar'
import Toast from '@/components/ui/Toast'
import { type ScreenId } from '@/config/navigation'
import {
  clearSession,
  getTokenExpiration,
  isTokenExpired,
  readSession,
  SESSION_EXPIRED_EVENT,
  SESSION_KEY,
  type ApiUser,
  type AuthResponse,
} from '@/api/auth'
import { acceptTerms, fetchSettings } from '@/api/settings'
import { TERMS_VERSION, TERMS_AND_CONDITIONS } from '@/data/legalTexts'
import AccountsScreen from '@/features/Accounts'
import BudgetsScreen from '@/features/Budgets'
import Dashboard from '@/features/Dashboard'
import DebtsScreen from '@/features/Debts'
import RecurringScreen from '@/features/Recurring'
import InvestmentsScreen from '@/features/Investments'
import SettingsScreen from '@/features/Settings'
import TransactionsScreen from '@/features/Transactions'
import GoalsScreen from '@/features/Goals'
import SharedScreen from '@/features/Shared'
import UpdateNotesModal from '@/components/updates/UpdateNotesModal'
import { CHANGELOG_VERSION } from '@/data/changelog'
import LegalModal from '@/components/ui/LegalModal'
import { useToasts } from '@/hooks/useToasts'
import { useNotifications } from '@/hooks/useNotifications'
import { setAmountsHidden } from '@/utils/format'

const SCREEN_PATH: Record<ScreenId, string> = {
  dashboard: '/',
  accounts: '/accounts',
  transactions: '/transactions',
  budgets: '/budgets',
  goals: '/goals',
  debts: '/debts',
  recurring: '/recurring',
  investments: '/investments',
  shared: '/shared',
  settings: '/settings',
  assistant: '/assistant',
}

const pathToScreen: Record<string, ScreenId> = {}
for (const [id, path] of Object.entries(SCREEN_PATH)) {
  pathToScreen[path] = id as ScreenId
}

const CHAT_RIPPLE = [
  { size: '24vmax', color: '#DDD6FE', delay: 0 },
  { size: '44vmax', color: '#C4B5FD', delay: 60 },
  { size: '70vmax', color: '#A78BFA', delay: 120 },
  { size: '100vmax', color: '#8B5CF6', delay: 180 },
  { size: '140vmax', color: '#7C3AED', delay: 240 },
]

const screenFromPath = (): ScreenId => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  return pathToScreen[path] ?? 'dashboard'
}

export default function App() {
  const [user, setUser] = useState<ApiUser | null>(() => {
    const session = readSession()
    if (!session || isTokenExpired(session.token)) return null
    return session.user
  })
  const [screen, setScreen] = useState<ScreenId>(screenFromPath)
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 768,
  )
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  )
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const stored = localStorage.getItem('financeai.darkMode')
      if (stored !== null) return stored === 'true'
    } catch { /* ignore */ }
    return true
  })
  const [hideAmounts, setHideAmounts] = useState(() => {
    try {
      const stored = localStorage.getItem('financeai.hideAmounts')
      if (stored !== null) {
        const hidden = stored === 'true'
        setAmountsHidden(hidden)
        return hidden
      }
    } catch { /* ignore */ }
    return false
  })
  const [chatMsg, setChatMsg] = useState('')
  const [reveal, setReveal] = useState<'idle' | 'expanding' | 'revealing'>('idle')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [acceptingTerms, setAcceptingTerms] = useState(false)
  const [showTermsModal, setShowTermsModal] = useState(false)
  const [showUpdateNotes, setShowUpdateNotes] = useState(false)
  const [settingsFocus, setSettingsFocus] = useState<string | undefined>(undefined)
  const { toasts, showToast, dismiss } = useToasts()

  const handleSessionExpired = useCallback(() => {
    clearSession()
    setUser(null)
    setScreen('dashboard')
    window.history.replaceState(null, '', SCREEN_PATH.dashboard)
    showToast('Tu sesión expiró. Inicia sesión de nuevo.', 'error')
  }, [showToast])

  // Si la sesión guardada ya expiró, no dejamos entrar con datos viejos:
  // limpiamos el token y avisamos al usuario en la pantalla de login.
  useEffect(() => {
    const session = readSession()
    if (session && isTokenExpired(session.token)) {
      handleSessionExpired()
    }
  }, [handleSessionExpired])

  // Cierra la sesión exactamente cuando vence el `exp` del JWT, sin esperar
  // a que la siguiente petición falle.
  useEffect(() => {
    if (!user) return

    const session = readSession()
    if (!session) return

    const expiresAt = getTokenExpiration(session.token)
    if (expiresAt === null) return

    let timer: number | undefined

    const check = () => {
      const remaining = expiresAt - Date.now()
      if (remaining <= 0) {
        handleSessionExpired()
        return
      }
      // `setTimeout` usa un entero de 32 bits; para expiraciones lejanas
      // revisamos por tramos en vez de disparar de inmediato.
      timer = window.setTimeout(check, Math.min(remaining, 2_147_483_647))
    }

    check()
    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [user, handleSessionExpired])

  // Los clientes API avisan por evento al recibir 401; también mantenemos
  // sincronizada la sesión entre pestañas. Se registra antes de los fetch
  // iniciales de las pantallas para no perder ningún aviso.
  useEffect(() => {
    const onExpired = () => handleSessionExpired()

    const onStorage = (event: StorageEvent) => {
      if (event.key !== SESSION_KEY || event.newValue !== null) return
      setUser(null)
      setScreen('dashboard')
      window.history.replaceState(null, '', SCREEN_PATH.dashboard)
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
      window.removeEventListener('storage', onStorage)
    }
  }, [handleSessionExpired])

  const notifs = useNotifications()

  // Handle /reset-password route — show reset password screen before any auth check
  if (window.location.pathname === '/reset-password' && new URLSearchParams(window.location.search).has('token')) {
    return (
      <>
        <ResetPasswordScreen />
        <Toast toasts={toasts} dismiss={dismiss} />
      </>
    )
  }

  const navigate = (next: ScreenId) => {
    if (next !== 'settings') setSettingsFocus(undefined)
    setScreen(next)
    const path = SCREEN_PATH[next]
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path)
    }
  }

  useEffect(() => {
    const onPop = () => setScreen(screenFromPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const handleLogin = (res: AuthResponse) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user: res.user, token: res.token }))
    setUser(res.user)
  }

  const selectFromMenu = (id: ScreenId) => {
    setMobileMenuOpen(false)
    navigate(id)
  }

  useEffect(() => {
    const root = document.documentElement
    if (darkMode) {
      root.classList.add('dark')
      root.classList.remove('light')
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
    }
    try {
      localStorage.setItem('financeai.darkMode', String(darkMode))
    } catch { /* ignore */ }
  }, [darkMode])

  useEffect(() => {
    try {
      localStorage.setItem('financeai.hideAmounts', String(hideAmounts))
    } catch { /* ignore */ }
  }, [hideAmounts])

  useEffect(() => {
    if (!user || !user.accepted_terms) return
    try {
      const seen = localStorage.getItem('financeai.updateNotesSeen')
      if (seen !== CHANGELOG_VERSION) setShowUpdateNotes(true)
    } catch { /* ignore */ }
  }, [user])

  // Sesiones antiguas no guardan `accepted_terms`; reconciliar contra el backend
  // para no volver a mostrar el gate de términos si ya fueron aceptados.
  useEffect(() => {
    if (!user || user.accepted_terms !== undefined) return
    let cancelled = false
    fetchSettings()
      .then(s => {
        if (cancelled) return
        setUser(prev => {
          if (!prev) return prev
          const updated = {
            ...prev,
            accepted_terms: s.accepted_terms,
            terms_version: s.terms_version,
            accepted_at: s.accepted_at,
          }
          try {
            const raw = localStorage.getItem(SESSION_KEY)
            if (raw) {
              const parsed = JSON.parse(raw)
              localStorage.setItem(SESSION_KEY, JSON.stringify({ ...parsed, user: updated }))
            }
          } catch { /* ignore */ }
          return updated
        })
      })
      .catch(() => { /* ignore */ })
    return () => { cancelled = true }
  }, [])

  const dismissUpdateNotes = () => {
    try {
      localStorage.setItem('financeai.updateNotesSeen', CHANGELOG_VERSION)
    } catch { /* ignore */ }
    setShowUpdateNotes(false)
  }

  const viewChangelogDetails = () => {
    dismissUpdateNotes()
    setSettingsFocus('changelog')
    navigate('settings')
  }

  const handleLogout = () => {
    clearSession()
    setUser(null)
    setScreen('dashboard')
    window.history.replaceState(null, '', SCREEN_PATH.dashboard)
  }

  const toggleHideAmounts = () => {
    const next = !hideAmounts
    setAmountsHidden(next)
    setHideAmounts(next)
  }

  const handleAcceptTerms = async () => {
    setAcceptingTerms(true)
    try {
      await acceptTerms(TERMS_VERSION)
      setUser(prev => {
        if (!prev) return prev
        const updated = { ...prev, accepted_terms: true, terms_version: TERMS_VERSION, accepted_at: new Date().toISOString() }
        try {
          const raw = localStorage.getItem(SESSION_KEY)
          if (raw) {
            const parsed = JSON.parse(raw)
            localStorage.setItem(SESSION_KEY, JSON.stringify({ ...parsed, user: updated }))
          }
        } catch { /* ignore */ }
        return updated
      })
      showToast('Términos y Condiciones aceptados', 'success')
    } catch {
      showToast('Error al aceptar los términos', 'error')
    } finally {
      setAcceptingTerms(false)
    }
  }

  const openChat = (msg?: string) => {
    setChatMsg(msg || '')
    if (screen !== 'assistant') {
      setReveal('expanding')
      navigate('assistant')
      window.setTimeout(() => setReveal('revealing'), 820)
      window.setTimeout(() => setReveal('idle'), 1400)
    }
  }

  const renderScreen = () => {
    switch (screen) {
      case 'dashboard':
        return (
          <Dashboard
            onOpenChat={openChat}
            showToast={showToast}
            onNavigate={navigate}
            userId={user?.id}
          />
        )
      case 'transactions':
        return <TransactionsScreen showToast={showToast} />
      case 'accounts':
        return <AccountsScreen showToast={showToast} />
      case 'budgets':
        return <BudgetsScreen />
      case 'goals':
        return <GoalsScreen showToast={showToast} />
      case 'debts':
        return <DebtsScreen showToast={showToast} />
      case 'recurring':
        return <RecurringScreen showToast={showToast} />
      case 'investments':
        return <InvestmentsScreen showToast={showToast} />
      case 'shared':
        return <SharedScreen showToast={showToast} currentUser={user} />
      case 'settings':
        return (
          <SettingsScreen
            darkMode={darkMode}
            onToggleDark={() => setDarkMode(v => !v)}
            showToast={showToast}
            onLogout={handleLogout}
            focusSection={settingsFocus}
            onFocusConsumed={() => setSettingsFocus(undefined)}
            onProfileChange={(profile) => {
              setUser(prev => prev ? { ...prev, ...profile } : prev)
              try {
                const raw = localStorage.getItem(SESSION_KEY)
                if (raw) {
                  const parsed = JSON.parse(raw)
                  localStorage.setItem(SESSION_KEY, JSON.stringify({ ...parsed, user: { ...parsed.user, ...profile } }))
                }
              } catch { /* ignore */ }
            }}
          />
        )
    }
  }

  useEffect(() => {
    // Responsive: collapse sidebar on mobile and avoid the initial 220px
    // offset that pushed the content off-screen on phones (BUG-05).
    const check = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      if (mobile) setSidebarOpen(false)
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  if (!user) return (
    <>
      <LoginScreen onLogin={handleLogin} showToast={showToast} />
      <Toast toasts={toasts} dismiss={dismiss} />
    </>
  )

  const needsTermsAcceptance = !user.accepted_terms

  if (needsTermsAcceptance) {
    return (
      <div className="min-h-screen flex items-center justify-center relative overflow-hidden" style={{ background: 'var(--bg)' }}>
        <div className="nebula" style={{ width: 500, height: 500, top: '-100px', left: '-100px', background: 'var(--nebula-1)' }} />
        <div className="nebula" style={{ width: 400, height: 400, bottom: '-80px', right: '-80px', background: 'var(--nebula-2)' }} />

        <div className="glass-light rounded-2xl p-8 w-full max-w-lg relative z-10 animate-slide-up max-h-[90vh] flex flex-col" style={{ border: '1px solid rgba(124,58,237,0.2)' }}>
          <h2 className="text-xl font-bold mb-2">Aceptación de Términos</h2>
          <p className="text-sm mb-4" style={{ color: 'var(--text-2)' }}>
            Para continuar, debes aceptar nuestros Términos y Condiciones y Política de Privacidad.
          </p>

          <div className="flex-1 overflow-y-auto rounded-xl p-4 mb-4 text-xs leading-relaxed whitespace-pre-wrap" style={{ background: 'var(--card-subtle)', color: 'var(--text-2)', maxHeight: '50vh' }}>
            {TERMS_AND_CONDITIONS}
          </div>

          <p className="text-[11px] mb-4" style={{ color: 'var(--text-3)' }}>
            Al presionar "Acepto", confirms que has leído y aceptas los{' '}
            <button onClick={() => setShowTermsModal(true)} className="underline" style={{ color: '#7C3AED' }}>Términos y Condiciones</button>
            {' '}completos y la{' '}
            <button onClick={() => setShowTermsModal(true)} className="underline" style={{ color: '#7C3AED' }}>Política de Privacidad</button>.
          </p>

          <button
            onClick={handleAcceptTerms}
            disabled={acceptingTerms}
            className="btn-primary w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
          >
            {acceptingTerms ? (
              <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            ) : 'Acepto los Términos y Condiciones'}
          </button>

          <button
            onClick={handleLogout}
            className="w-full py-2 mt-2 rounded-xl text-xs font-medium"
            style={{ color: 'var(--text-3)' }}
          >
            Cerrar sesión
          </button>
        </div>

        <LegalModal
          open={showTermsModal}
          title="Términos y Condiciones"
          content={TERMS_AND_CONDITIONS}
          onClose={() => setShowTermsModal(false)}
        />
        <Toast toasts={toasts} dismiss={dismiss} />
      </div>
    )
  }

  // Calcular el offset del sidebar para el header y el contenido
  const sidebarWidth = !isMobile && sidebarOpen ? 220 : 0

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Nebula decorations */}
      <div className="nebula" style={{ width: 600, height: 600, top: -200, left: -200, background: 'var(--nebula-1)' }} />
      <div className="nebula" style={{ width: 400, height: 400, bottom: 100, right: -100, background: 'var(--nebula-2)' }} />

      <div className="flex flex-col" style={{ minHeight: '100vh' }}>
        {/* Header - se mueve con el sidebar */}
        <Header 
          onToggleSidebar={() => setSidebarOpen(v => !v)} 
          onOpenMenu={() => setMobileMenuOpen(true)} 
          darkMode={darkMode} 
          onToggleDark={() => setDarkMode(v => !v)} 
          hideAmounts={hideAmounts}
          onToggleHideAmounts={toggleHideAmounts}
          userName={user?.username}
          userEmail={user?.email}
          avatarUrl={user?.avatar_url ?? null}
          onLogout={handleLogout}
          sidebarOffset={sidebarWidth}
          notifs={notifs}
          onNavigate={(screen) => { notifs.close(); navigate(screen) }}
        />

        <div className="flex flex-1" style={{ paddingTop: 'calc(56px + env(safe-area-inset-top))' }}>
          {/* Sidebar — fijo, ocupando toda la altura */}
          <div 
            className="hidden sm:block"
            style={{
              position: 'fixed',
              top: 0, // Empieza desde el tope
              left: 0,
              bottom: 0,
              zIndex: 39, // Un nivel menos que el header (40)
              flexShrink: 0,
            }}
          >
            <Sidebar 
              active={screen} 
              setActive={navigate} 
              onLogout={handleLogout} 
              collapsed={!sidebarOpen}
            />
          </div>

          {/* Main content con margen para el sidebar */}
          <main 
            className="app-main flex-1 overflow-y-auto p-4 sm:p-6 relative" 
            style={{ 
              paddingBottom: 'calc(80px + env(safe-area-inset-bottom))',
              marginLeft: sidebarWidth,
              transition: 'margin-left 0.3s ease',
              minHeight: 'calc(100dvh - 56px - env(safe-area-inset-top))',
              width: '100%',
              maxWidth: '100%',
            }}
          >
            <div className="w-full max-w-7xl mx-auto px-2 sm:px-4">
              {renderScreen()}
              <AIChat initialMsg={chatMsg} visible={screen === 'assistant' && reveal !== 'expanding'} />
            </div>
          </main>
        </div>
      </div>

      {/* Mobile nav */}
      <MobileNav active={screen} setActive={navigate} />

      {/* Mobile hamburger menu */}
      <MobileMenu
        open={mobileMenuOpen}
        active={screen}
        onSelect={selectFromMenu}
        onClose={() => setMobileMenuOpen(false)}
        onLogout={() => { setMobileMenuOpen(false); handleLogout() }}
        userName={user?.username}
      />

      {/* Chat transition */}
      {reveal !== 'idle' && (
        <div className="fixed inset-0 z-50 pointer-events-none" style={{ overflow: 'hidden' }}>
          {CHAT_RIPPLE.map((c, i) => (
            <div
              key={i}
              className="chat-circle"
              style={{
                width: c.size,
                height: c.size,
                background: c.color,
                opacity: 0,
                transform: 'translate(-50%, -50%) scale(0)',
                animationDelay: `${c.delay}ms`,
              }}
            />
          ))}
        </div>
      )}

      {/* Notas de actualización al iniciar sesión */}
      <UpdateNotesModal
        open={showUpdateNotes}
        onClose={dismissUpdateNotes}
        onViewMore={viewChangelogDetails}
      />

      {/* Toasts */}
      <Toast toasts={toasts} dismiss={dismiss} />
    </div>
  )
}