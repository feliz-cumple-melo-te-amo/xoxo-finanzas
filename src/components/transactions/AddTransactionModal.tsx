import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { createTransaction, fetchTransactions, updateTransaction, type ApiTransaction } from '@/api/transactions'
import { fetchAccounts, type ApiAccount } from '@/api/accounts'
import { fetchInstallments, type ApiInstallment } from '@/api/installments'
import { accountBalance, cardUsed } from '@/utils/accountBalance'
import { fmt } from '@/utils/format'
import {
  groupedDatesLabel,
  groupedMovementLabel,
  isGroupedTransaction,
} from '@/utils/transactionOccurrences'

const CATEGORIES = [
  'Comida', 'Transporte', 'Vivienda', 'Salud', 'Educación',
  'Entretenimiento', 'Suscripciones', 'Servicios', 'Compras', 'Ropa', 'Otros',
]

const TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Ninguno' },
  { value: 'need', label: 'Necesidad' },
  { value: 'want', label: 'Deseo' },
  { value: 'save', label: 'Ahorro' },
]

const TYPE_LABELS: Record<string, string> = {
  income: 'Ingreso',
  expense: 'Gasto',
  transfer: 'Transferencia',
  debt_payment: 'Pago de deuda',
  receivable: 'Por cobrar',
  investment: 'Inversión',
  adjustment: 'Ajuste',
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function AddTransactionModal({ open, onClose, onAdd, transaction }: {
  open: boolean
  onClose: () => void
  onAdd: (result?: ApiTransaction) => void
  transaction?: ApiTransaction | null
}) {
  const editing = !!transaction
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [type, setType] = useState<string>('expense')
  const [cat, setCat] = useState('Comida')
  const [budgetType, setBudgetType] = useState('')
  const [accounts, setAccounts] = useState<ApiAccount[]>([])
  const [txns, setTxns] = useState<ApiTransaction[]>([])
  const [installments, setInstallments] = useState<ApiInstallment[]>([])
  const [accountId, setAccountId] = useState<number | null>(null)
  const [destAccountId, setDestAccountId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setAccounts([])
    setTxns([])
    if (transaction) {
      setDesc(transaction.description ?? '')
      setAmount(String(Math.abs(Number(transaction.amount))))
      setDate((transaction.date ?? '').slice(0, 10) || today())
      setType(transaction.type)
      const existingCat = transaction.category ?? 'Comida'
      setCat(CATEGORIES.includes(existingCat) ? existingCat : existingCat)
      setBudgetType(transaction.budget_type ?? '')
      setDestAccountId(transaction.destination_account_id ?? null)
    } else {
      setDesc(''); setAmount(''); setDate(today()); setType('expense'); setCat('Comida'); setBudgetType(''); setDestAccountId(null)
    }
    fetchAccounts()
      .then(list => {
        setAccounts(list)
        setAccountId(transaction?.account_id ?? list[0]?.id ?? null)
        setDestAccountId(prev => prev ?? list[1]?.id ?? list[0]?.id ?? null)
      })
      .catch(e => {
        setAccountId(transaction?.account_id ?? null)
        setError(e instanceof Error ? e.message : 'Error al cargar cuentas')
      })
    fetchTransactions()
      .then(setTxns)
      .catch(() => undefined)
    fetchInstallments()
      .then(setInstallments)
      .catch(() => undefined)
  }, [open, transaction])

  const isStandard = ['expense', 'income', 'transfer'].includes(type)
  const isTransfer = type === 'transfer'
  const effectiveType: string = isStandard ? type : (transaction?.type ?? 'expense')
  const catOptions = CATEGORIES.includes(cat) ? CATEGORIES : [cat, ...CATEGORIES]

  const displayBalance = (a: ApiAccount) => {
    if (a.type === 'credit') {
      const limit = a.credit_limit ?? 0
      return Math.max(0, limit - cardUsed(txns, installments, a.id, accountBalance(a)))
    }
    return accountBalance(a)
  }

  const handleSave = async () => {
    if (!amount || Number(amount) <= 0) return
    if (!isTransfer && !desc) return
    if (isTransfer && (accountId == null || destAccountId == null)) {
      setError('Selecciona la cuenta de origen y la de destino')
      return
    }
    if (isTransfer && accountId === destAccountId) {
      setError('La cuenta de origen y la de destino deben ser diferentes')
      return
    }
    if (isTransfer && accountId != null) {
      const sourceAccount = accounts.find(a => a.id === accountId)
      if (sourceAccount && sourceAccount.type === 'credit') {
        setError('No puedes transferir desde una tarjeta de crédito')
        return
      }
      // The stored balance already includes the old transaction's effect.
      // When editing, reverse the old amount to get the real available funds.
      let available = accountBalance(sourceAccount!, txns)
      if (editing && transaction && transaction.account_id === accountId) {
        if (transaction.type === 'income') {
          available -= Number(transaction.amount)
        } else {
          available += Number(transaction.amount)
        }
      }
      if (available + 0.005 < Number(amount)) {
        setError(`Saldo insuficiente en ${sourceAccount!.name}: solo tienes ${fmt(available)}`)
        return
      }
    }
    setSaving(true)
    setError(null)
    const payload = {
      date,
      description: (isTransfer ? desc.trim() || 'Transferencia' : desc.trim()),
      amount: Math.abs(Number(amount)),
      type: effectiveType,
      category: isTransfer ? 'Transferencia' : cat,
      budget_type: isTransfer ? null : (budgetType || null),
      account_id: accountId,
      destination_account_id: isTransfer
        ? destAccountId
        : editing ? transaction?.destination_account_id ?? null : undefined,
    }
    try {
      const saved = editing
        ? await updateTransaction(transaction!.id, payload)
        : await createTransaction(payload)
      onAdd(saved)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ocurrió un error al guardar')
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" style={{ background: 'var(--modal-backdrop)', backdropFilter: 'blur(8px)' }}>
      <div className="glass animate-slide-up rounded-2xl p-6 w-full max-w-md" style={{ border: '1px solid rgba(124,58,237,0.2)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold" style={{ color: 'var(--text-1)' }}>{editing ? 'Editar Movimiento' : 'Registrar Movimiento'}</h3>
          <button onClick={onClose} style={{ color: 'var(--text-3)' }}><X size={20} /></button>
        </div>

        {isStandard ? (
          <div className="flex rounded-xl p-1 mb-4" style={{ background: 'var(--badge-bg)' }}>
            {(['expense', 'income', 'transfer'] as const).map(t => (
              <button
                key={t}
                onClick={() => setType(t)}
                className="flex-1 py-2 rounded-lg text-sm font-medium transition-all"
                style={type === t
                  ? { background: t === 'expense' ? '#EF4444' : t === 'income' ? '#06D6A0' : '#3B82F6', color: '#fff' }
                  : { color: 'var(--text-2)' }}
              >
                {t === 'expense' ? '↑ Gasto' : t === 'income' ? '↓ Ingreso' : '⇄ Transferencia'}
              </button>
            ))}
          </div>
        ) : (
          <div className="mb-4 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: 'var(--badge-bg)', color: 'var(--text-2)' }}>
            Tipo: {TYPE_LABELS[type] ?? type}
          </div>
        )}

        <div className="flex flex-col gap-3">
          <input
            value={desc}
            onChange={e => setDesc(e.target.value)}
            placeholder="Descripción"
            className="w-full px-4 py-3 rounded-xl text-sm"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
          />
          <div className="flex gap-3">
            <input
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="Monto $0.00"
              type="number"
              className="flex-1 px-4 py-3 rounded-xl text-sm font-mono"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
            />
            <input
              value={date}
              onChange={e => setDate(e.target.value)}
              type="date"
              className="px-3 py-3 rounded-xl text-sm"
              style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
            />
          </div>

          {editing && transaction && isGroupedTransaction(transaction) && (
            <div
              className="rounded-xl px-3 py-2.5 text-xs"
              style={{
                background: 'rgba(124,58,237,0.12)',
                border: '1px solid rgba(124,58,237,0.3)',
                color: 'var(--text-2)',
              }}
            >
              <p className="font-medium" style={{ color: '#A78BFA' }}>
                Movimiento agrupado · {groupedMovementLabel(transaction)}
              </p>
              <p className="mt-0.5">Fechas: {groupedDatesLabel(transaction)}.</p>
              <p className="mt-1" style={{ color: 'var(--text-3)' }}>
                El monto corresponde al total del grupo: al editarlo, el saldo de la cuenta se ajusta
                solo por la diferencia.
              </p>
            </div>
          )}

          {!editing && (
            <p className="text-[11px]" style={{ color: 'var(--text-3)' }}>
              Con la agrupación automática activa, si repites este movimiento este mes con la misma
              cuenta, categoría y clasificación, se sumará a un solo registro con el historial de fechas.
            </p>
          )}

          {!isTransfer && (
          <div>
            <p className="text-xs mb-1" style={{ color: 'var(--text-3)' }}>
              Categoría específica
            </p>
            <select
              value={cat}
              onChange={e => setCat(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
            >
              {catOptions.map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          )}

          {!isTransfer && (
            <div>
              <p className="text-xs mb-1" style={{ color: 'var(--text-3)' }}>
                Clasificación 50/30/20
              </p>
              <select
                value={budgetType}
                onChange={e => setBudgetType(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm"
                style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
              >
                {TYPE_OPTIONS.map(o => (
                  <option key={o.value || 'none'} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>
                Ej. despensa va en “Necesidad”; un restaurante en “Deseo”.
              </p>
            </div>
          )}

          <div>
            <p className="text-xs mb-1" style={{ color: 'var(--text-3)' }}>
              Cuenta {isTransfer ? 'de origen' : ''}
            </p>
            <select
              value={accountId ?? ''}
              onChange={e => setAccountId(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-4 py-3 rounded-xl text-sm"
              style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
            >
              {accounts.length === 0 && <option value="">Sin cuentas</option>}
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.name} · {fmt(displayBalance(a))}</option>
              ))}
            </select>
          </div>

          {isTransfer && (
            <div>
              <p className="text-xs mb-1" style={{ color: 'var(--text-3)' }}>
                Cuenta de destino
              </p>
              <select
                value={destAccountId ?? ''}
                onChange={e => setDestAccountId(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-4 py-3 rounded-xl text-sm"
                style={{ background: 'var(--input-bg-select)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
              >
                {accounts.length === 0 && <option value="">Sin cuentas</option>}
                {accounts.map(a => (
                  <option key={a.id} value={a.id}>{a.name} · {fmt(displayBalance(a))}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 text-xs" style={{ color: '#EF4444' }}>{error}</p>
        )}

        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-medium" style={{ background: 'var(--input-bg)', color: 'var(--text-2)' }}>
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !amount || Number(amount) <= 0 || (!isTransfer && !desc) || (isTransfer && (accountId == null || destAccountId == null))}
            className="btn-primary flex-1 py-3 rounded-xl text-sm font-semibold"
            style={{ color: "#FFFFFF" }}
          >
            {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}