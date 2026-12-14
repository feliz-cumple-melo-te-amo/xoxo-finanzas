import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Layers, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import AddTransactionModal from '@/components/transactions/AddTransactionModal'
import ConsolidateModal from '@/components/transactions/ConsolidateModal'
import { fetchTransactions, deleteTransaction, type ApiTransaction } from '@/api/transactions'
import { fetchAccounts, type ApiAccount } from '@/api/accounts'
import { fmt } from '@/utils/format'
import {
  groupedDatesLabel,
  isGroupedTransaction,
  transactionOccurrences,
} from '@/utils/transactionOccurrences'
import type { ShowToast } from '@/types'

type TxFilter = 'all' | 'income' | 'expense' | 'transfer'

const filterLabels: Record<TxFilter, string> = {
  all: 'Todos',
  income: 'Ingresos',
  expense: 'Gastos',
  transfer: 'Transferencias',
}

const PAGE_SIZE = 10

const BUDGET_META: Record<string, { label: string; color: string }> = {
  need: { label: 'Necesidad', color: '#3B82F6' },
  want: { label: 'Deseo', color: '#F59E0B' },
  save: { label: 'Ahorro', color: '#06D6A0' },
}

const fmtDate = (d: string) => {
  const dt = new Date(`${d.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(dt.getTime())) return d
  return dt.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}

const todayStamp = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function BudgetChip({ budgetType }: { budgetType: string | null }) {
  if (!budgetType) return null
  const meta = BUDGET_META[budgetType]
  if (!meta) return null
  return (
    <span
      className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium leading-none"
      style={{ background: `${meta.color}22`, color: meta.color }}
    >
      {meta.label}
    </span>
  )
}

export default function TransactionsScreen({ showToast }: { showToast: ShowToast }) {
  const [txs, setTxs] = useState<ApiTransaction[]>([])
  const [accs, setAccs] = useState<ApiAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [filter, setFilter] = useState<TxFilter>('all')
  const [catFilter, setCatFilter] = useState('')
  const [accountFilter, setAccountFilter] = useState<number | ''>('')
  const [budgetFilter, setBudgetFilter] = useState('')
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ApiTransaction | null>(null)
  const [consolidateOpen, setConsolidateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [t, a] = await Promise.all([fetchTransactions(), fetchAccounts()])
      setTxs(t)
      setAccs(a)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar transacciones')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const categories = useMemo(() => {
    const set = new Set<string>()
    txs.forEach(t => { if (t.category) set.add(t.category) })
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [txs])

  const filtered = useMemo(() => {
    let list = txs
    if (filter !== 'all') list = list.filter(t => t.type === filter)
    if (catFilter) list = list.filter(t => t.category === catFilter)
    if (accountFilter !== '') list = list.filter(t => t.account_id === accountFilter || t.destination_account_id === accountFilter)
    if (budgetFilter) list = list.filter(t => t.budget_type === budgetFilter || (!t.budget_type && budgetFilter === 'none'))
    if (fromDate) list = list.filter(t => (t.date ?? '') >= fromDate)
    if (toDate) list = list.filter(t => (t.date ?? '') <= toDate)
    const q = search.trim().toLowerCase()
    if (q) list = list.filter(t => (t.description ?? '').toLowerCase().includes(q))
    return [...list].sort(
      (a, b) =>
        (b.date || '').localeCompare(a.date || '') || (b.id ?? 0) - (a.id ?? 0),
    )
  }, [txs, filter, catFilter, accountFilter, budgetFilter, search, fromDate, toDate])

  useEffect(() => { setPage(1) }, [filter, catFilter, accountFilter, budgetFilter, search, fromDate, toDate])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const curPage = Math.min(page, pages)
  const pageTxs = filtered.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE)

  const pageItems = useMemo(() => {
    const items: (number | 'gap')[] = []
    if (pages <= 7) {
      for (let i = 1; i <= pages; i++) items.push(i)
      return items
    }
    items.push(1)
    const start = Math.max(2, curPage - 1)
    const end = Math.min(pages - 1, curPage + 1)
    if (start > 2) items.push('gap')
    for (let i = start; i <= end; i++) items.push(i)
    if (end < pages - 1) items.push('gap')
    items.push(pages)
    return items
  }, [pages, curPage])

  const accountName = (id: number | null) =>
    id == null ? '' : (accs.find(a => a.id === id)?.name ?? '')

  const openEdit = (t: ApiTransaction) => {
    setEditing(t)
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditing(null)
  }

  const handleDelete = async (t: ApiTransaction) => {
    const grouped = isGroupedTransaction(t)
    const message = grouped
      ? `Este movimiento agrupa ${transactionOccurrences(t).length} fechas del mes (${groupedDatesLabel(t)}). ¿Eliminarlo completo? Esta acción no se puede deshacer.`
      : `¿Eliminar el movimiento "${t.description}"? Esta acción no se puede deshacer.`
    if (!window.confirm(message)) return
    try {
      await deleteTransaction(t.id)
      showToast(grouped ? 'Movimiento agrupado eliminado' : 'Movimiento eliminado', 'success')
      await load()
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error al eliminar', 'error')
    }
  }

  const exportCSV = () => {
    if (!filtered.length) {
      showToast('No hay movimientos para exportar', 'info')
      return
    }
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['Fecha', 'Tipo', 'Descripción', 'Categoría', 'Clasificación 50/30/20', 'Cuenta', 'Monto']
    const rows = filtered.map(t => [
      t.date,
      t.type,
      t.description,
      t.category ?? '',
      BUDGET_META[t.budget_type ?? '']?.label ?? '',
      t.type === 'transfer'
        ? `${accountName(t.account_id) || '?'} → ${accountName(t.destination_account_id) || '?'}`
        : accountName(t.account_id),
      t.type === 'income' ? Number(t.amount) : t.type === 'transfer' ? Number(t.amount) : -Number(t.amount),
    ])
    const csv = [header, ...rows].map(r => r.map(esc).join(',')).join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transacciones_${todayStamp()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totals = useMemo(() => {
    const income = filtered.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
    const expense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
    const transfer = filtered.filter(t => t.type === 'transfer').reduce((s, t) => s + Number(t.amount), 0)
    return { income, expense, transfer }
  }, [filtered])

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Transacciones</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setConsolidateOpen(true)}
            disabled={txs.length < 2}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium disabled:opacity-40"
            style={{ background: 'rgba(124,58,237,0.14)', color: '#775aec', border: '1px solid rgba(124,58,237,0.25)' }}
          >
            <Layers size={14} /> Consolidar
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium"
            style={{ background: 'var(--input-bg)', color: 'var(--text-2)' }}
          >
            <Download size={14} /> CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex gap-2">
          {(['all', 'income', 'expense', 'transfer'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-4 py-2 rounded-xl text-xs font-medium transition-all"
              style={filter === f ? { background: 'linear-gradient(135deg,#7C3AED,#5B21B6)', color: '#FFFFFF' } : { background: 'var(--input-bg)', color: 'var(--text-2)' }}
            >
              {filterLabels[f]}
            </button>
          ))}
        </div>
        <select
          value={catFilter}
          onChange={e => setCatFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs"
          style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-2)' }}
        >
          <option value="">Todas las categorías</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={accountFilter}
          onChange={e => setAccountFilter(e.target.value ? Number(e.target.value) : '')}
          className="px-3 py-2 rounded-xl text-xs"
          style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-2)' }}
        >
          <option value="">Todas las cuentas</option>
          {accs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select
          value={budgetFilter}
          onChange={e => setBudgetFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs"
          style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-2)' }}
        >
          <option value="">Toda clasificación</option>
          <option value="need">Necesidad</option>
          <option value="want">Deseo</option>
          <option value="save">Ahorro</option>
          <option value="none">Sin clasificación</option>
        </select>
        <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl" style={{ background: 'var(--input-bg)' }}>
          <span className="text-xs" style={{ color: 'var(--text-3)' }}>Del</span>
          <input
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            type="date"
            className="bg-transparent text-xs outline-none"
            style={{ color: 'var(--text-1)' }}
          />
          <span className="text-xs" style={{ color: 'var(--text-3)' }}>al</span>
          <input
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            type="date"
            className="bg-transparent text-xs outline-none"
            style={{ color: 'var(--text-1)' }}
          />
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl flex-1 min-w-[160px]" style={{ background: 'var(--input-bg)' }}>
          <Search size={14} style={{ color: 'var(--text-3)' }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por descripción…"
            className="bg-transparent w-full text-xs outline-none"
            style={{ color: 'var(--text-1)' }}
          />
        </div>
        {(filter !== 'all' || catFilter || accountFilter !== '' || budgetFilter || fromDate || toDate || search) && (
          <button
            onClick={() => { setFilter('all'); setCatFilter(''); setAccountFilter(''); setBudgetFilter(''); setFromDate(''); setToDate(''); setSearch('') }}
            className="px-3 py-2 rounded-xl text-xs font-medium"
            style={{ background: 'rgba(239,68,68,0.08)', color: '#F87171', border: '1px solid rgba(239,68,68,0.2)' }}
          >
            Limpiar
          </button>
        )}
      </div>

      <div className="flex gap-4 text-xs">
        <span style={{ color: '#06D6A0' }}>Ingresos: <span className="font-mono font-semibold">{fmt(totals.income)}</span></span>
        <span style={{ color: '#EF4444' }}>Gastos: <span className="font-mono font-semibold">{fmt(totals.expense)}</span></span>
        <span style={{ color: '#60A5FA' }}>Transferencias: <span className="font-mono font-semibold">{fmt(totals.transfer)}</span></span>
      </div>

      {error && <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>}

      <div className="glass rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
        <div className="hidden sm:grid grid-cols-6 px-5 py-3 text-xs font-medium" style={{ color: 'var(--text-3)', borderBottom: '1px solid var(--border)' }}>
          <span>Fecha</span><span>Descripción</span><span>Categoría</span><span>Cuenta</span><span className="text-right">Monto</span><span />
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-purple-600 animate-spin" />
          </div>
        ) : pageTxs.length === 0 ? (
          <div className="py-16 text-center text-sm" style={{ color: 'var(--text-3)' }}>
            {txs.length === 0 ? 'No hay movimientos registrados todavía.' : 'Ningún movimiento coincide con los filtros.'}
          </div>
        ) : (
          pageTxs.map(t => {
            const isIncome = t.type === 'income'
            const isTransfer = t.type === 'transfer'
            const amountColor = isIncome ? '#06D6A0' : isTransfer ? '#60A5FA' : '#EF4444'
            const sign = isIncome ? '+' : isTransfer ? '' : '−'
            const accountCell = isTransfer
              ? `${accountName(t.account_id) || '?'} → ${accountName(t.destination_account_id) || '?'}`
              : accountName(t.account_id) || '—'
            return (
              <div
                key={t.id}
                className="flex sm:grid sm:grid-cols-6 sm:items-center gap-3 px-4 sm:px-5 py-3.5 hover:bg-white/5 transition-colors"
                style={{ borderBottom: '1px solid var(--border)' }}
              >
                <span className="hidden sm:block text-xs" style={{ color: 'var(--text-3)' }}>{fmtDate(t.date)}</span>
                <div className="flex-1 min-w-0 sm:flex-none">
                  <p className="text-sm font-medium truncate">{t.description}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs sm:hidden" style={{ color: 'var(--text-3)' }}>{fmtDate(t.date)}</span>
                    <span className="text-xs sm:hidden" style={{ color: 'var(--text-3)' }}>{t.category ?? 'Sin categoría'}</span>
                    <BudgetChip budgetType={t.budget_type} />
                    {isGroupedTransaction(t) && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium leading-none"
                        style={{ background: 'rgba(124,58,237,0.16)', color: '#A78BFA' }}
                        title={`Movimiento agrupado · Fechas: ${groupedDatesLabel(t)}`}
                      >
                        <Layers size={10} />
                        {transactionOccurrences(t).length}
                      </span>
                    )}
                  </div>
                </div>
                <span className="hidden sm:block text-xs" style={{ color: 'var(--text-2)' }}>{t.category ?? '—'}</span>
                <span className="hidden sm:block text-xs" style={{ color: 'var(--text-2)' }}>{accountCell}</span>
                <span className="text-sm font-mono font-semibold flex-shrink-0 sm:text-right" style={{ color: amountColor }}>
                  {sign}{fmt(t.amount)}
                </span>
                <div className="flex gap-1.5 flex-shrink-0 justify-end">
                  <button
                    onClick={() => openEdit(t)}
                    className="p-1.5 rounded-lg transition-colors hover:bg-white/10"
                    title="Editar"
                    style={{ color: 'var(--text-2)' }}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => handleDelete(t)}
                    className="p-1.5 rounded-lg transition-colors hover:bg-white/10"
                    title="Eliminar"
                    style={{ color: '#F87171' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs" style={{ color: 'var(--text-3)' }}>
            {filtered.length > PAGE_SIZE
              ? `${(curPage - 1) * PAGE_SIZE + 1}–${Math.min(curPage * PAGE_SIZE, filtered.length)} de ${filtered.length}`
              : `${filtered.length} movimientos`}
          </span>
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={curPage <= 1}
              aria-label="Página anterior"
              className="px-2 sm:px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"
              style={{ background: 'var(--input-bg)', color: 'var(--text-2)' }}
            >
              <span className="hidden sm:inline">← Anterior</span>
              <span className="sm:hidden">←</span>
            </button>
            {pageItems.map((item, i) =>
              item === 'gap' ? (
                <span
                  key={`gap-${i}`}
                  className="w-6 sm:w-8 h-8 flex items-center justify-center text-xs"
                  style={{ color: 'var(--text-3)' }}
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  onClick={() => setPage(item)}
                  aria-current={item === curPage ? 'page' : undefined}
                  className="w-7 sm:w-8 h-8 rounded-lg text-xs font-medium transition-all"
                  style={item === curPage ? { background: 'linear-gradient(135deg,#7C3AED,#5B21B6)', color: 'var(--text-1)' } : { background: 'var(--input-bg)', color: 'var(--text-2)' }}
                >
                  {item}
                </button>
              ),
            )}
            <button
              onClick={() => setPage(p => Math.min(pages, p + 1))}
              disabled={curPage >= pages}
              aria-label="Página siguiente"
              className="px-2 sm:px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40"
              style={{ background: 'var(--input-bg)', color: 'var(--text-2)' }}
            >
              <span className="hidden sm:inline">Siguiente →</span>
              <span className="sm:hidden">→</span>
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => { setEditing(null); setModalOpen(true) }}
        className="btn-primary fixed bottom-20 sm:bottom-6 right-6 w-14 h-14 rounded-2xl flex items-center justify-center z-30 animate-pulse-glow"
      >
        <Plus size={24} color="white" />
      </button>

      <AddTransactionModal
        key={editing?.id ?? 'new'}
        open={modalOpen}
        transaction={editing}
        onClose={closeModal}
        onAdd={(result) => {
          if (result?.merged) {
            showToast(
              `Movimiento sumado al grupo del mes · ${result.grouped ?? 2} movimientos`,
              'success',
            )
          } else {
            showToast(editing ? 'Movimiento actualizado' : 'Movimiento registrado', 'success')
          }
          load()
        }}
      />

      <ConsolidateModal
        open={consolidateOpen}
        txns={txs}
        accounts={accs}
        onClose={() => setConsolidateOpen(false)}
        onDone={async () => {
          await load()
          showToast('Movimientos consolidados correctamente', 'success')
        }}
      />
    </div>
  )
}