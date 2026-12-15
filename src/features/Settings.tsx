import { useEffect, useRef, useState } from 'react'
import { Bell, Bot, Camera, Download, FileText, Layers, LogOut, Save, Shield, Sparkles, Sun, Trash2, User, Wallet, X } from 'lucide-react'
import { changePassword, deleteAccount, fetchSettings, updateSettings } from '@/api/settings'
import { fetchTransactions } from '@/api/transactions'
import LegalModal from '@/components/ui/LegalModal'
import ChangelogList from '@/components/updates/ChangelogList'
import { TERMS_VERSION, TERMS_AND_CONDITIONS, PRIVACY_POLICY } from '@/data/legalTexts'
import { APP_VERSION, CHANGELOG_VERSION } from '@/data/changelog'
import { fileToAvatarDataUrl } from '@/utils/image'
import type { ShowToast } from '@/types'

const CURRENCIES = [
  { value: 'MXN', label: 'Peso Mexicano (MXN)' },
  { value: 'USD', label: 'Dólar (USD)' },
]

export default function SettingsScreen({
  darkMode,
  onToggleDark,
  onProfileChange,
  onLogout,
  showToast,
  focusSection,
  onFocusConsumed,
}: {
  darkMode: boolean
  onToggleDark: () => void
  onProfileChange?: (profile: { username: string; email: string; avatar_url?: string | null }) => void
  onLogout?: () => void
  showToast: ShowToast
  focusSection?: string
  onFocusConsumed?: () => void
}) {
  const [loading, setLoading] = useState(true)
  const changelogRef = useRef<HTMLDivElement>(null)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [monthlyIncome, setMonthlyIncome] = useState('')
  const [currency, setCurrency] = useState('MXN')
  const [notifications, setNotifications] = useState(true)
  const [saving, setSaving] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwSaving, setPwSaving] = useState(false)

  const [exporting, setExporting] = useState(false)

  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteEmail, setDeleteEmail] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [deleting, setDeleting] = useState(false)

  const [aiConsent, setAiConsent] = useState(true)
  const [autoConsolidate, setAutoConsolidate] = useState(true)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [termsVersion, setTermsVersion] = useState<string | null>(null)
  const [acceptedAt, setAcceptedAt] = useState<string | null>(null)
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const s = await fetchSettings()
      setUsername(s.username)
      setEmail(s.email)
      setMonthlyIncome(s.monthly_income != null ? s.monthly_income.toString() : '')
      setCurrency(s.currency || 'MXN')
      setNotifications(s.notifications_enabled)
      setAiConsent(s.ai_consent)
      setAutoConsolidate(s.auto_consolidate_transactions !== false)
      setAvatarUrl(s.avatar_url ?? null)
      setAcceptedTerms(s.accepted_terms)
      setTermsVersion(s.terms_version)
      setAcceptedAt(s.accepted_at)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar configuración', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    if (loading || focusSection !== 'changelog') return
    const t = window.setTimeout(() => {
      changelogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      onFocusConsumed?.()
    }, 120)
    return () => window.clearTimeout(t)
  }, [loading, focusSection])

  if (loading) {
    return (
      <div className="flex flex-col gap-5 pb-6">
        <h2 className="text-xl font-bold">Configuración</h2>
        <div className="py-16 flex justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-purple-600 animate-spin" />
        </div>
      </div>
    )
  }

  const handleSaveProfile = async () => {
    if (!username.trim()) {
      showToast('El nombre de usuario no puede estar vacío', 'error')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      showToast('Correo electrónico inválido', 'error')
      return
    }
    setSaving(true)
    try {
      const updated = await updateSettings({
        username: username.trim(),
        email: email.trim().toLowerCase(),
        monthly_income: monthlyIncome ? Number(monthlyIncome) : null,
        currency,
        notifications_enabled: notifications,
        avatar_url: avatarUrl,
      })
      setAvatarUrl(updated.avatar_url ?? null)
      onProfileChange?.({ username: updated.username, email: updated.email, avatar_url: updated.avatar_url ?? null })
      showToast('Configuración guardada', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarFile = async (file: File | null | undefined) => {
    if (!file) return
    setUploadingAvatar(true)
    try {
      const dataUrl = await fileToAvatarDataUrl(file)
      const updated = await updateSettings({ avatar_url: dataUrl })
      setAvatarUrl(updated.avatar_url ?? null)
      onProfileChange?.({ username: updated.username ?? username, email: updated.email ?? email, avatar_url: updated.avatar_url ?? null })
      showToast('Foto de perfil actualizada', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar la foto', 'error')
    } finally {
      setUploadingAvatar(false)
      if (avatarInputRef.current) avatarInputRef.current.value = ''
    }
  }

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true)
    try {
      const updated = await updateSettings({ avatar_url: null })
      setAvatarUrl(null)
      onProfileChange?.({ username: updated.username ?? username, email: updated.email ?? email, avatar_url: null })
      showToast('Foto de perfil eliminada', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al eliminar la foto', 'error')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleNotifications = async (value: boolean) => {
    setNotifications(value)
    try {
      await updateSettings({ notifications_enabled: value })
      showToast(value ? 'Notificaciones activadas' : 'Notificaciones desactivadas', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar', 'error')
      setNotifications(!value)
    }
  }

  const handleCurrency = async (value: string) => {
    setCurrency(value)
    try {
      await updateSettings({ currency: value })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar moneda', 'error')
    }
  }

  const handleAiConsent = async (value: boolean) => {
    setAiConsent(value)
    try {
      await updateSettings({ ai_consent: value })
      showToast(value ? 'Procesamiento de IA activado' : 'Procesamiento de IA desactivado', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar consentimiento', 'error')
      setAiConsent(!value)
    }
  }

  const handleAutoConsolidate = async (value: boolean) => {
    setAutoConsolidate(value)
    try {
      await updateSettings({ auto_consolidate_transactions: value })
      showToast(
        value ? 'Agrupación automática activada' : 'Agrupación automática desactivada',
        'success',
      )
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar agrupación', 'error')
      setAutoConsolidate(!value)
    }
  }

  const handlePassword = async () => {
    if (!currentPassword) {
      showToast('Indica tu contraseña actual', 'error')
      return
    }
    if (newPassword.length < 6) {
      showToast('La nueva contraseña debe tener al menos 6 caracteres', 'error')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('Las contraseñas no coinciden', 'error')
      return
    }
    setPwSaving(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast('Contraseña actualizada', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cambiar contraseña', 'error')
    } finally {
      setPwSaving(false)
    }
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const txns = await fetchTransactions()
      const header = 'id,fecha,descripcion,categoria,tipo,monto'
      const lines = txns.map(t =>
        [t.id, t.date ?? '', `"${(t.description || '').replace(/"/g, '""')}"`, t.category || '', t.type, t.amount].join(',')
      )
      const csv = [header, ...lines].join('\n')
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'transacciones.csv'
      a.click()
      URL.revokeObjectURL(url)
      showToast('Exportación lista', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al exportar', 'error')
    } finally {
      setExporting(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deleteEmail.trim().toLowerCase() !== email.toLowerCase()) {
      showToast('El correo no coincide', 'error')
      return
    }
    if (!deletePassword) {
      showToast('Ingresa tu contraseña', 'error')
      return
    }
    setDeleting(true)
    try {
      await deleteAccount(deletePassword)
      showToast('Cuenta eliminada', 'success')
      setDeleteModalOpen(false)
      onLogout?.()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al eliminar la cuenta', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const inputStyle = {
    background: 'var(--input-bg)',
    border: '1px solid var(--input-border)',
    color: 'var(--text-1)',
  }
  const labelStyle = { color: 'var(--text-2)' }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <h2 className="text-xl font-bold">Configuración</h2>

      {/* Modo oscuro */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sun size={16} style={{ color: '#F59E0B' }} />
            <div>
              <p className="text-sm font-medium">Modo Oscuro</p>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>Cambiar apariencia de la app</p>
            </div>
          </div>
          <button onClick={onToggleDark} className="w-10 h-6 rounded-full relative transition-all" style={{ background: darkMode ? '#7C3AED' : 'var(--toggle-off)' }}>
            <div className="absolute top-1 w-4 h-4 bg-white rounded-full transition-all" style={{ left: darkMode ? 22 : 2 }} />
          </button>
        </div>
      </div>

      {/* Perfil */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 mb-4">
          <User size={16} style={{ color: '#A78BFA' }} />
          <h3 className="text-sm font-semibold">Perfil</h3>
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0 text-lg font-bold"
            style={{ background: 'linear-gradient(135deg,#7C3AED,#06D6A0)', color: '#fff' }}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="Foto de perfil" className="w-full h-full object-cover" />
            ) : (
              (username || 'AG').slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium">Foto de perfil</p>
            <p className="text-xs mb-2" style={{ color: 'var(--text-3)' }}>
              JPG, PNG o WebP. Se recorta automáticamente a 256 px.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleAvatarFile(e.target.files?.[0])}
              />
              <button
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50"
                style={{ background: 'rgba(124,58,237,0.16)', color: '#C4B5FD' }}
              >
                <Camera size={13} />
                {uploadingAvatar ? 'Guardando…' : avatarUrl ? 'Cambiar foto' : 'Subir foto'}
              </button>
              {avatarUrl && (
                <button
                  onClick={() => void handleRemoveAvatar()}
                  disabled={uploadingAvatar}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50"
                  style={{ background: 'rgba(239,68,68,0.1)', color: '#F87171' }}
                >
                  <X size={13} /> Quitar
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Nombre de usuario</label>
            <input
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Correo electrónico</label>
            <input
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={inputStyle}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Ingreso mensual (MXN)</label>
            <input
              value={monthlyIncome}
              onChange={e => setMonthlyIncome(e.target.value)}
              type="number"
              min="0"
              placeholder="15000"
              className="w-full px-4 py-3 rounded-xl text-sm font-mono"
              style={inputStyle}
            />
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-3)' }}>Base para calcular los presupuestos 50/30/20</p>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Moneda</label>
            <select
              value={currency}
              onChange={e => handleCurrency(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
            >
              {CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
        </div>
        <button
          onClick={handleSaveProfile}
          disabled={saving}
          className="mt-4 flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"
          style={{ background: 'linear-gradient(135deg,#7C3AED,#5B21B6)', color: '#FFFFFF' }}
        >
          <Save size={14} />
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>

      {/* Notificaciones */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bell size={16} style={{ color: '#06D6A0' }} />
            <div>
              <p className="text-sm font-medium">Notificaciones</p>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>Recordatorios de cobros, metas y rendimientos</p>
            </div>
          </div>
          <button onClick={() => handleNotifications(!notifications)} className="w-10 h-6 rounded-full relative transition-all" style={{ background: notifications ? '#06D6A0' : 'var(--toggle-off)' }}>
            <div className="absolute top-1 w-4 h-4 bg-white rounded-full transition-all" style={{ left: notifications ? 22 : 2 }} />
          </button>
        </div>
      </div>

      {/* Agrupación automática de movimientos */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Layers size={16} style={{ color: '#7C3AED' }} />
            <div>
              <p className="text-sm font-medium">Agrupación automática</p>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                Suma los movimientos repetidos del mismo mes (misma cuenta, categoría y
                clasificación) en un solo registro con el historial de fechas. Desactívala para
                guardarlos por separado; siempre puedes agruparlos manualmente desde Transacciones.
              </p>
            </div>
          </div>
          <button
            onClick={() => handleAutoConsolidate(!autoConsolidate)}
            aria-label="Activar o desactivar la agrupación automática"
            className="w-10 h-6 rounded-full relative transition-all flex-shrink-0"
            // style={{ background: autoConsolidate ? '#7C3AED' : 'var(--toggle-off)' }}
            style={{ background: autoConsolidate ? '#908c96' : 'var(--toggle-off)' }}
            disabled
            cursor-not-allowed
          >
            <div className="absolute top-1 w-4 h-4 bg-white rounded-full transition-all" style={{ left: autoConsolidate ? 22 : 2 }} />
          </button>
        </div>
      </div>

      {/* Privacidad y Consentimiento */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 mb-4">
          <Shield size={16} style={{ color: '#06D6A0' }} />
          <h3 className="text-sm font-semibold">Privacidad y Consentimiento</h3>
        </div>

        {/* Estado de aceptación */}
        <div className="rounded-xl p-3 mb-4" style={{ background: 'rgba(6,214,160,0.08)', border: '1px solid rgba(6,214,160,0.2)' }}>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full" style={{ background: acceptedTerms ? '#06D6A0' : '#F87171' }} />
            <p className="text-xs font-medium" style={{ color: acceptedTerms ? '#06D6A0' : '#F87171' }}>
              {acceptedTerms ? 'Términos aceptados' : 'Términos no aceptados'}
            </p>
          </div>
          {acceptedTerms && (
            <div className="text-[11px] mt-1" style={{ color: 'var(--text-3)' }}>
              {termsVersion && <p>Versión: {termsVersion}</p>}
              {acceptedAt && <p>Aceptado el: {new Date(acceptedAt).toLocaleString('es-MX')}</p>}
            </div>
          )}
        </div>

        {/* Consentimiento de IA */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Bot size={16} style={{ color: '#7C3AED' }} />
            <div>
              <p className="text-sm font-medium">Procesamiento de datos con IA</p>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                Si desactivas esta opción, las funciones analíticas basadas en IA se pausarán o limitarán su precisión.
              </p>
            </div>
          </div>
          <button onClick={() => handleAiConsent(!aiConsent)} className="w-10 h-6 rounded-full relative transition-all flex-shrink-0" style={{ background: aiConsent ? '#7C3AED' : 'var(--toggle-off)' }}>
            <div className="absolute top-1 w-4 h-4 bg-white rounded-full transition-all" style={{ left: aiConsent ? 22 : 2 }} />
          </button>
        </div>

        {/* Enlaces a documentos legales */}
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setLegalDoc('terms')} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: 'var(--input-bg)', color: 'var(--text-2)', border: '1px solid var(--input-border)' }}>
            <FileText size={12} />
            Términos y Condiciones
          </button>
          <button onClick={() => setLegalDoc('privacy')} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: 'var(--input-bg)', color: 'var(--text-2)', border: '1px solid var(--input-border)' }}>
            <FileText size={12} />
            Política de Privacidad
          </button>
        </div>
      </div>

      <LegalModal
        open={legalDoc === 'terms'}
        title="Términos y Condiciones"
        content={TERMS_AND_CONDITIONS}
        onClose={() => setLegalDoc(null)}
      />
      <LegalModal
        open={legalDoc === 'privacy'}
        title="Política de Privacidad"
        content={PRIVACY_POLICY}
        onClose={() => setLegalDoc(null)}
      />

      {/* Seguridad */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 mb-4">
          <Wallet size={16} style={{ color: '#F59E0B' }} />
          <h3 className="text-sm font-semibold">Seguridad</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Contraseña actual</label>
            <input
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              type="password"
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Nueva contraseña</label>
            <input
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              type="password"
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={labelStyle}>Confirmar nueva</label>
            <input
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              type="password"
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={inputStyle}
            />
          </div>
        </div>
        <button
          onClick={handlePassword}
          disabled={pwSaving}
          className="mt-4 flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"
          style={{ background: 'rgba(245,158,11,0.15)', color: '#F59E0B', border: '1px solid rgba(245,158,11,0.3)' }}
        >
          <Save size={14} />
          {pwSaving ? 'Guardando…' : 'Cambiar contraseña'}
        </button>
      </div>

      {/* Exportar */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Download size={16} style={{ color: 'var(--text-2)' }} />
            <div>
              <p className="text-sm font-medium">Exportar Datos</p>
              <p className="text-xs" style={{ color: 'var(--text-3)' }}>Descarga tu historial de transacciones en CSV</p>
            </div>
          </div>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2"
            style={{ background: 'var(--input-bg)', color: 'var(--text-2)', border: '1px solid var(--input-border)' }}
          >
            <Download size={14} />
            {exporting ? 'Exportando…' : 'Exportar'}
          </button>
        </div>
      </div>

      <div className="glass rounded-2xl p-5" style={{ border: '1px solid var(--border)' }}>
        <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-2)' }}>VERSIÓN</p>
        <p className="text-sm">XOXO Finanzas v{APP_VERSION}</p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>Todos los derechos reservados © 2026</p>
      </div>

      {/* Novedades / Actualizaciones */}
      <div ref={changelogRef} className="glass rounded-2xl p-5 scroll-mt-24" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 mb-4">
          <Sparkles size={16} style={{ color: '#A78BFA' }} />
          <div>
            <h3 className="text-sm font-semibold">Novedades y actualizaciones</h3>
            <p className="text-xs" style={{ color: 'var(--text-3)' }}>
              Historial de mejoras y correcciones · versión actual {CHANGELOG_VERSION}
            </p>
          </div>
        </div>
        <ChangelogList />
      </div>

      {/* Zona de peligro */}
      <div className="glass rounded-2xl p-5" style={{ border: '1px solid rgba(239,68,68,0.25)' }}>
        <div className="flex items-center gap-3 mb-3">
          <Trash2 size={16} style={{ color: '#EF4444' }} />
          <h3 className="text-sm font-semibold" style={{ color: '#EF4444' }}>Zona de peligro</h3>
        </div>
        <p className="text-xs mb-4" style={{ color: 'var(--text-3)' }}>
          Eliminar tu cuenta borrará permanentemente toda tu información: cuentas, transacciones, presupuestos, metas, deudas e inversiones. Esta acción no se puede deshacer.
        </p>
        <button
          onClick={() => {
            setDeleteEmail('')
            setDeletePassword('')
            setDeleteModalOpen(true)
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"
          style={{ background: 'rgba(239,68,68,0.12)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)' }}
        >
          <Trash2 size={14} />
          Eliminar cuenta
        </button>
      </div>

      {/* Modal de confirmación de eliminación */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" style={{ background: 'var(--modal-backdrop)', backdropFilter: 'blur(8px)' }}>
          <div className="glass animate-slide-up rounded-2xl p-6 w-full max-w-md" style={{ border: '1px solid rgba(239,68,68,0.25)' }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.15)' }}>
                <LogOut size={20} style={{ color: '#EF4444' }} />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Eliminar cuenta</h3>
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>Esta acción es permanente e irreversible</p>
              </div>
            </div>

            <div className="rounded-xl p-3 mb-4" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <p className="text-xs" style={{ color: '#F87171' }}>
                Se eliminarán todos tus datos: cuentas, transacciones, presupuestos, metas de ahorro, deudas, inversiones y configuración.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-2)' }}>
                  Escribe tu correo para confirmar ({email})
                </label>
                <input
                  value={deleteEmail}
                  onChange={e => setDeleteEmail(e.target.value)}
                  placeholder={email}
                  type="email"
                  className="w-full px-4 py-3 rounded-xl text-sm"
                  style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-2)' }}>
                  Contraseña actual
                </label>
                <input
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                  type="password"
                  placeholder="Tu contraseña"
                  className="w-full px-4 py-3 rounded-xl text-sm"
                  style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
                />
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setDeleteModalOpen(false)}
                className="flex-1 py-3 rounded-xl text-sm font-medium"
                style={{ background: 'var(--input-bg)', color: 'var(--text-2)' }}
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting || deleteEmail.trim().toLowerCase() !== email.toLowerCase() || !deletePassword}
                className="flex-1 py-3 rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)' }}
              >
                {deleting ? 'Eliminando…' : 'Eliminar permanentemente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}