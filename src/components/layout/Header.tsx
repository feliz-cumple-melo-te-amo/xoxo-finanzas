import { useState } from 'react'
import { Bell, Eye, EyeOff, LogOut, Menu, Moon, Search, Settings, Sun, User } from 'lucide-react'
import { type ScreenId } from '@/config/navigation'
import NotificationsPanel from '@/components/layout/NotificationsPanel'
import type { NotificationsController } from '@/hooks/useNotifications'

export default function Header({
  onToggleSidebar,
  onOpenMenu,
  darkMode,
  onToggleDark,
  hideAmounts,
  onToggleHideAmounts,
  userName,
  userEmail,
  avatarUrl,
  onLogout,
  sidebarOffset = 0,
  notifs,
  onNavigate,
}: {
  onToggleSidebar: () => void
  onOpenMenu: () => void
  darkMode: boolean
  onToggleDark: () => void
  hideAmounts: boolean
  onToggleHideAmounts: () => void
  userName?: string
  userEmail?: string
  avatarUrl?: string | null
  onLogout?: () => void
  sidebarOffset?: number
  notifs: NotificationsController
  onNavigate: (screen: ScreenId) => void
}) {
  const [profileOpen, setProfileOpen] = useState(false)
  const initials = (userName || 'AG').slice(0, 2).toUpperCase()
  return (
    <header
      className="flex items-center gap-4 flex-shrink-0"
      style={{
        position: 'fixed',
        top: 0,
        left: sidebarOffset,
        right: 0,
        zIndex: 40,
        // Keep the 56px content row below the notch/status bar. Using only
        // `paddingTop` with a fixed height squeezed the buttons into the
        // unsafe area (BUG-05).
        height: 'calc(3.5rem + env(safe-area-inset-top))',
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'calc(1rem + env(safe-area-inset-left))',
        paddingRight: 'calc(1rem + env(safe-area-inset-right))',
        borderBottom: '1px solid var(--border)',
        background: 'var(--header-bg)',
        backdropFilter: 'blur(20px)',
        transition: 'left 0.3s ease, background 0.3s ease',
      }}
    >
      <button onClick={onOpenMenu} className="p-2 rounded-lg transition-colors hover:bg-white/10 sm:hidden flex items-center justify-center" aria-label="Menú">
        <Menu size={20} style={{ color: 'var(--text-2)' }} />
      </button>
      <button onClick={onToggleSidebar} className="p-2 rounded-lg transition-colors hover:bg-white/10 hidden sm:flex items-center justify-center">
        <Menu size={20} style={{ color: 'var(--text-2)' }} />
      </button>

      <div className="flex-1 hidden md:flex">
        <div className="relative w-64">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-3)' }} />
          <input
            type="text"
            placeholder="Buscar transacciones..."
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
          />
        </div>
      </div>

      <div className="flex-1 md:hidden" />

      <div className="flex items-center gap-2">
        <button
          onClick={onToggleHideAmounts}
          className="p-2 rounded-lg hover:bg-white/10 transition-colors"
          aria-label={hideAmounts ? 'Mostrar importes' : 'Ocultar importes'}
          aria-pressed={hideAmounts}
          title={hideAmounts ? 'Mostrar importes' : 'Ocultar importes'}
        >
          {hideAmounts ? (
            <EyeOff size={18} style={{ color: '#7C3AED' }} />
          ) : (
            <Eye size={18} style={{ color: 'var(--text-2)' }} />
          )}
        </button>
        <button onClick={onToggleDark} className="p-2 rounded-lg hover:bg-white/10 transition-colors">
          {darkMode ? <Sun size={18} style={{ color: '#F59E0B' }} /> : <Moon size={18} style={{ color: 'var(--text-2)' }} />}
        </button>
        <div className="relative">
          {notifs.open && (
            <div
              className="fixed inset-0 z-40"
              style={{ background: 'transparent' }}
              onClick={notifs.close}
              aria-hidden="true"
            />
          )}
          <button
            onClick={notifs.toggle}
            className="relative p-2 rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Notificaciones"
          >
            <Bell size={18} style={{ color: notifs.open ? '#7C3AED' : '#A0A0B8' }} />
            {notifs.enabled && notifs.unreadCount > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[10px] font-bold"
                style={{ background: '#EF4444', color: '#fff' }}
              >
                {notifs.unreadCount}
              </span>
            )}
          </button>
          <NotificationsPanel
            open={notifs.open}
            reminders={notifs.reminders}
            enabled={notifs.enabled}
            loading={notifs.loading}
            onClose={notifs.close}
            onNavigate={onNavigate}
            onMarkAllRead={notifs.markAllRead}
          />
        </div>
        <div className="relative">
          {profileOpen && (
            <div
              className="fixed inset-0 z-40"
              style={{ background: 'transparent' }}
              onClick={() => setProfileOpen(false)}
              aria-hidden="true"
            />
          )}
          <button
            onClick={() => setProfileOpen((v) => !v)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
            style={{
              background: 'linear-gradient(135deg,#7C3AED,#06D6A0)',
              color: '#fff',
              border: profileOpen ? '2px solid #7C3AED' : '2px solid transparent',
            }}
            title={userName}
            aria-label="Menú de perfil"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </button>

          {profileOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-60 rounded-2xl overflow-hidden animate-slide-up"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                boxShadow: '0 18px 40px rgba(0,0,0,0.35)',
                zIndex: 41,
              }}
              role="menu"
            >
              <div className="p-4 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold overflow-hidden flex-shrink-0"
                  style={{ background: 'linear-gradient(135deg,#7C3AED,#06D6A0)', color: '#fff' }}
                >
                  {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{userName || 'Usuario'}</p>
                  {userEmail && (
                    <p className="text-xs truncate" style={{ color: 'var(--text-3)' }}>{userEmail}</p>
                  )}
                </div>
              </div>
              <div className="p-2">
                <button
                  onClick={() => {
                    setProfileOpen(false)
                    onNavigate('settings')
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-left transition-colors hover:bg-white/10"
                  style={{ color: 'var(--text-1)' }}
                  role="menuitem"
                >
                  <User size={15} style={{ color: '#A78BFA' }} /> Ver mi perfil
                </button>
                <button
                  onClick={() => {
                    setProfileOpen(false)
                    onNavigate('settings')
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-left transition-colors hover:bg-white/10"
                  style={{ color: 'var(--text-1)' }}
                  role="menuitem"
                >
                  <Settings size={15} style={{ color: '#06D6A0' }} /> Personalizar perfil
                </button>
                {onLogout && (
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      onLogout()
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-left transition-colors hover:bg-white/10"
                    style={{ color: '#F87171' }}
                    role="menuitem"
                  >
                    <LogOut size={15} /> Cerrar sesión
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}