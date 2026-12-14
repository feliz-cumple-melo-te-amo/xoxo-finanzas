import { Router } from 'express';
import { In, IsNull, Raw, type DeepPartial } from 'typeorm';
import { AppDataSource } from '../config/database';
import { Account } from '../models/Account';
import { Transaction } from '../models/Transaction';
import { User } from '../models/User';
import { applyCreate, applyUpdate, applyDelete } from '../services/recalcBalance';
import {
  appendOccurrence,
  dayOf,
  mergeOccurrences,
  monthBounds,
  normalizeOccurrences,
  parseOccurrences,
  reconcileOccurrences,
  sameDescription,
} from '../services/transactionOccurrences';
import { logger } from '../utils/logger';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

router.use(authenticate);

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Finds an existing plain movement of the same month, type, account, category
 * and classification whose description matches ignoring case/outer spaces.
 * Only rows without links (loans, recurring payments, goals) are eligible.
 */
async function findAutoConsolidationCandidate(
  userId: number,
  transaction: Transaction,
): Promise<Transaction | null> {
  if (transaction.account_id == null) return null;
  if (!['expense', 'income'].includes(transaction.type)) return null;
  if (transaction.destination_account_id != null) return null;

  const { start, end } = monthBounds(transaction.date);
  const candidates = await AppDataSource.getRepository(Transaction).find({
    where: {
      userId,
      type: transaction.type,
      account_id: transaction.account_id,
      category: transaction.category ? transaction.category : IsNull(),
      budget_type: transaction.budget_type ? transaction.budget_type : IsNull(),
      destination_account_id: IsNull(),
      debt_id: IsNull(),
      receivable_id: IsNull(),
      recurring_id: IsNull(),
      goal_id: IsNull(),
      date: Raw((alias) => `${alias} >= :start AND ${alias} <= :end`, { start, end }),
    },
    order: { date: 'DESC', id: 'DESC' },
  });

  return (
    candidates.find((row) => sameDescription(row.description, transaction.description)) ?? null
  );
}

/**
 * Returns the stored balance of an account. The initial_balance column is
 * kept in sync incrementally after every transaction mutation via the
 * services in recalcBalance.ts.
 */
async function getStoredBalance(
  userId: number,
  accountId: number,
): Promise<number> {
  const accountRepo = AppDataSource.getRepository(Account);
  const account = await accountRepo.findOne({ where: { id: accountId, userId } });
  return account ? Number(account.initial_balance) || 0 : 0;
}

/** Validates a transfer: source must exist, not be a credit card, and have funds. */
async function assertTransferAllowed(
  userId: number,
  sourceAccountId: number | null | undefined,
  amount: number,
  excludeTransactionId?: number,
  destinationAccountId?: number | null,
) {
  if (sourceAccountId == null) {
    throw new AppError('La transferencia requiere una cuenta de origen', 400);
  }
  if (destinationAccountId != null && destinationAccountId === sourceAccountId) {
    throw new AppError('La cuenta de origen y destino no pueden ser la misma', 400);
  }
  const accountRepo = AppDataSource.getRepository(Account);
  const source = await accountRepo.findOne({
    where: { id: sourceAccountId, userId },
  });
  if (!source) {
    throw new AppError('Cuenta de origen no encontrada', 404);
  }
  if (source.type === 'credit') {
    throw new AppError('No puedes transferir desde una tarjeta de crédito', 400);
  }

  // When editing a transfer, we need to account for the fact that the old
  // transaction's effect is already baked into the stored balance. We
  // temporarily reverse it to compute the "real" available funds.
  let balance = await getStoredBalance(userId, sourceAccountId);
  if (excludeTransactionId != null) {
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const oldTxn = await transactionRepo.findOne({ where: { id: excludeTransactionId, userId } });
    if (oldTxn && oldTxn.account_id === sourceAccountId) {
      if (oldTxn.type === 'income') {
        balance -= Number(oldTxn.amount);
      } else {
        balance += Number(oldTxn.amount);
      }
    }
  }

  if (balance + 0.005 < amount) {
    throw new AppError(
      `Saldo insuficiente: la cuenta "${source.name}" solo tiene ${balance.toFixed(2)}`,
      400,
    );
  }
}

// Get all transactions (scoped to logged-in user)
router.get('/', async (req, res, next) => {
  try {
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const transactions = await transactionRepo.find({
      where: { userId: req.user!.id },
      order: { date: 'DESC' },
    });
    res.json(transactions);
  } catch (error) {
    next(error);
  }
});

// Create a transaction
router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body as {
      type?: string;
      amount?: number;
      account_id?: number | null;
      destination_account_id?: number | null;
      debt_id?: number | null;
      receivable_id?: number | null;
      recurring_id?: number | null;
      goal_id?: number | null;
    };
    if (body.type === 'transfer') {
      await assertTransferAllowed(
        userId,
        body.account_id,
        Number(body.amount),
        undefined,
        body.destination_account_id,
      );
    }

    const transactionRepo = AppDataSource.getRepository(Transaction);
    const transaction = transactionRepo.create({
      ...(req.body as DeepPartial<Transaction>),
      userId,
      consolidated_dates: null,
    });

    // FEAT-04: repeated movements of the same month can be accumulated in a
    // single row instead of adding more rows. Linked movements and transfers
    // are never merged, and the user can disable this from Settings.
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: userId } });
    const autoConsolidate = user?.auto_consolidate_transactions !== false;
    const hasLinks = [body.debt_id, body.receivable_id, body.recurring_id, body.goal_id].some(
      (value) => value != null,
    );
    const canAutoConsolidate =
      autoConsolidate &&
      !hasLinks &&
      transaction.account_id != null &&
      transaction.destination_account_id == null &&
      ['expense', 'income'].includes(transaction.type) &&
      String(transaction.description ?? '').trim().length > 0;

    if (canAutoConsolidate) {
      const candidate = await findAutoConsolidationCandidate(userId, transaction);
      if (candidate) {
        const newAmount = round2(Number(transaction.amount));
        const newDate = dayOf(transaction.date);
        const occurrences = appendOccurrence(
          normalizeOccurrences(candidate),
          newDate,
          newAmount,
        );
        const latestDate = occurrences
          .map((occurrence) => occurrence.date)
          .sort()
          .pop() ?? newDate;

        candidate.amount = round2(Number(candidate.amount) + newAmount);
        candidate.date = new Date(`${latestDate}T00:00:00`);
        candidate.consolidated_dates = occurrences;
        await transactionRepo.save(candidate);

        // Only the newly registered amount affects the balance.
        await applyCreate(userId, { ...candidate, amount: newAmount } as Transaction);

        logger.info(
          `Transaction ${candidate.id} auto-consolidated with a new movement (user ${userId})`,
        );
        res.status(200).json({
          ...candidate,
          merged: true,
          grouped: occurrences.length,
        });
        return;
      }

      // First movement of this group: seed the occurrence history.
      transaction.consolidated_dates = [
        { date: dayOf(transaction.date), amount: round2(Number(transaction.amount)) },
      ];
    }

    await transactionRepo.save(transaction);

    // Incrementally adjust affected account balances
    await applyCreate(userId, transaction);

    logger.info(`Transaction created: ${transaction.id} (user ${userId})`);
    res.status(201).json(transaction);
  } catch (error) {
    next(error);
  }
});

/**
 * FEAT-04: consolidates several small/repetitive movements of the same type and
 * account into a single summary transaction. The originals are deleted, so the
 * number of rows drops while the net balance stays the same (each delete is
 * reversed and the consolidated row is applied).
 */
router.post('/consolidate', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { ids, description, date, category, budget_type } = req.body ?? {};
    if (!Array.isArray(ids) || ids.length < 2) {
      throw new AppError('Selecciona al menos dos movimientos para agrupar', 400);
    }

    const uniqueIds = [...new Set(ids.map(Number).filter((id) => Number.isFinite(id) && id > 0))];
    if (uniqueIds.length < 2) {
      throw new AppError('Selecciona al menos dos movimientos válidos', 400);
    }

    const transactionRepo = AppDataSource.getRepository(Transaction);
    const rows = await transactionRepo.find({ where: { id: In(uniqueIds), userId } });
    if (rows.length !== uniqueIds.length) {
      throw new AppError('Algunos movimientos no existen o no te pertenecen', 404);
    }

    const first = rows[0];
    const accountId = first.account_id;
    if (accountId == null) {
      throw new AppError('Solo se pueden agrupar movimientos con una cuenta asignada', 400);
    }

    for (const row of rows) {
      if (!['expense', 'income'].includes(row.type)) {
        throw new AppError('Solo se pueden agrupar gastos o ingresos', 400);
      }
      if (row.type !== first.type) {
        throw new AppError('Todos los movimientos deben ser del mismo tipo', 400);
      }
      if (row.account_id !== accountId) {
        throw new AppError('Todos los movimientos deben pertenecer a la misma cuenta', 400);
      }
      if (row.destination_account_id != null) {
        throw new AppError('No se pueden agrupar transferencias', 400);
      }
      if (row.debt_id || row.receivable_id || row.recurring_id || row.goal_id) {
        throw new AppError(
          'No se pueden agrupar movimientos vinculados a deudas, préstamos, recurrentes o metas',
          400,
        );
      }
    }

    const total = Math.round(
      (rows.reduce((sum, row) => sum + Number(row.amount), 0) + Number.EPSILON) * 100,
    ) / 100;

    const sameCategory = rows.every((row) => row.category === first.category);
    const sameBudget = rows.every((row) => row.budget_type === first.budget_type);
    const dayOfValue = (value: unknown): string =>
      value instanceof Date
        ? value.toISOString().slice(0, 10)
        : String(value ?? '').slice(0, 10);
    const latestDate = rows.map((row) => dayOfValue(row.date)).sort().pop() ?? dayOfValue(new Date());

    const consolidated = transactionRepo.create({
      date: date ? new Date(date) : new Date(`${latestDate}T00:00:00`),
      description:
        (description && String(description).trim()) ||
        `Consolidado de ${rows.length} movimientos`,
      amount: total,
      type: first.type,
      category:
        category !== undefined
          ? category || null
          : sameCategory
            ? first.category
            : 'Consolidado',
      budget_type:
        budget_type !== undefined ? budget_type || null : sameBudget ? first.budget_type : null,
      account_id: accountId,
      destination_account_id: null,
      notes: `Agrupación de ${rows.length} movimientos`,
      consolidated_dates: mergeOccurrences(rows),
      userId,
    });
    await transactionRepo.save(consolidated);
    await applyCreate(userId, consolidated);

    for (const row of rows) {
      await transactionRepo.remove(row);
      await applyDelete(userId, row);
    }

    logger.info(`Consolidated ${rows.length} transactions into ${consolidated.id} (user ${userId})`);
    res.status(201).json({
      transaction: consolidated,
      grouped: rows.length,
      total,
    });
  } catch (error) {
    next(error);
  }
});

// Get transaction by ID
router.get('/:id', async (req, res, next) => {
  try {
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const transaction = await transactionRepo.findOne({
      where: { id: parseInt(req.params.id), userId: req.user!.id }
    });

    if (!transaction) {
      return next(new AppError('Transaction not found', 404));
    }

    res.json(transaction);
  } catch (error) {
    next(error);
  }
});

// Update transaction by ID
router.put('/:id', async (req, res, next) => {
  try {
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const id = parseInt(req.params.id);
    const transaction = await transactionRepo.findOne({
      where: { id, userId: req.user!.id }
    });

    if (!transaction) {
      return next(new AppError('Transaction not found', 404));
    }

    const body = req.body as {
      type?: string;
      amount?: number;
      account_id?: number | null;
      destination_account_id?: number | null;
    };
    if ((body.type ?? transaction.type) === 'transfer') {
      await assertTransferAllowed(
        req.user!.id,
        body.account_id ?? transaction.account_id,
        Number(body.amount ?? transaction.amount),
        id,
        body.destination_account_id ?? transaction.destination_account_id,
      );
    }

    // Track old state before the update
    const oldAccountId = transaction.account_id;
    const oldDestId = transaction.destination_account_id;
    const oldTxn = { ...transaction } as Transaction;

    const {
      consolidated_dates: rawOccurrences,
      ...changes
    } = req.body as DeepPartial<Transaction> & { consolidated_dates?: unknown };

    Object.assign(transaction, changes as DeepPartial<Transaction>, {
      userId: req.user!.id,
    });

    // FEAT-04: keep the grouped-movement detail coherent with the new total.
    // An explicit payload wins (used to ungroup), otherwise the latest
    // occurrence absorbs the difference so the sum always matches.
    if (rawOccurrences !== undefined) {
      transaction.consolidated_dates = parseOccurrences(rawOccurrences) ?? [];
    } else if (transaction.consolidated_dates?.length) {
      transaction.consolidated_dates = reconcileOccurrences(
        normalizeOccurrences(transaction),
        Number(transaction.amount),
        dayOf(transaction.date),
      );
    }

    await transactionRepo.save(transaction);

    // Incrementally adjust: reverse old, apply new
    await applyUpdate(req.user!.id, oldTxn, transaction);

    logger.info(`Transaction updated: ${transaction.id} (user ${req.user!.id})`);
    res.json(transaction);
  } catch (error) {
    next(error);
  }
});

// Delete transaction by ID
router.delete('/:id', async (req, res, next) => {
  try {
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const id = parseInt(req.params.id);
    const transaction = await transactionRepo.findOne({
      where: { id, userId: req.user!.id }
    });

    if (!transaction) {
      return next(new AppError('Transaction not found', 404));
    }

    const accId = transaction.account_id;
    const destId = transaction.destination_account_id;

    await transactionRepo.remove(transaction);

    // Incrementally reverse the transaction's effect on balances
    await applyDelete(req.user!.id, transaction);

    logger.info(`Transaction deleted: ${id} (user ${req.user!.id})`);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { router as transactionsRouter };
