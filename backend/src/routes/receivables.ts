import { Router } from 'express';
import type { DeepPartial } from 'typeorm';
import { AppDataSource } from '../config/database';
import { Account } from '../models/Account';
import { Receivable } from '../models/Receivable';
import { Transaction } from '../models/Transaction';
import { applyCreate, applyDelete, applyUpdate } from '../services/recalcBalance';
import { logger } from '../utils/logger';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

router.use(authenticate);

const LOAN_CATEGORY = 'Préstamos otorgados';

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Builds the expense transaction that represents the money leaving the origin
 * account when a loan is granted. It stays linked through `receivable_id`.
 */
const loanTransaction = (userId: number, receivable: Receivable, fallbackDate?: Date) => ({
  date: receivable.due_date ? new Date(receivable.due_date) : fallbackDate ?? new Date(),
  description: `Préstamo a ${receivable.person}`,
  amount: Number(receivable.original_amount),
  type: 'expense' as const,
  category: LOAN_CATEGORY,
  account_id: receivable.account_id,
  receivable_id: receivable.id,
  userId,
});

/** Returns the transaction generated when the loan was created (oldest first). */
async function findLinkedLoan(userId: number, receivableId: number): Promise<Transaction | null> {
  return AppDataSource.getRepository(Transaction).findOne({
    where: { receivable_id: receivableId, userId },
    order: { id: 'ASC' },
  });
}

async function assertAccountExists(userId: number, accountId: number): Promise<void> {
  const account = await AppDataSource.getRepository(Account).findOne({
    where: { id: accountId, userId },
  });
  if (!account) {
    throw new AppError('Cuenta no encontrada', 404);
  }
}

// Get all receivables (scoped to logged-in user)
router.get('/', async (req, res, next) => {
  try {
    const receivableRepo = AppDataSource.getRepository(Receivable);
    const receivables = await receivableRepo.find({
      where: { userId: req.user!.id },
      order: { id: 'ASC' }
    });
    res.json(receivables);
  } catch (error) {
    next(error);
  }
});

// Create a receivable
router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const receivableRepo = AppDataSource.getRepository(Receivable);
    const accountId = (req.body as { account_id?: number | null })?.account_id ?? null;
    // Validate before persisting anything, so a bad account does not leave a
    // receivable without its linked expense.
    if (accountId != null) {
      await assertAccountExists(userId, accountId);
    }

    const receivable = receivableRepo.create({
      ...(req.body as DeepPartial<Receivable>),
      collected_amount: 0,
      userId,
    });
    await receivableRepo.save(receivable);

    // Register the loan as an expense from the origin account so it's deducted.
    if (receivable.account_id != null) {
      const transactionRepo = AppDataSource.getRepository(Transaction);
      const transaction = transactionRepo.create(loanTransaction(userId, receivable));
      await transactionRepo.save(transaction);
      // BUG-01: keep the stored account balance in sync with the expense.
      await applyCreate(userId, transaction);
    }

    logger.info(`Receivable created: ${receivable.person} (user ${userId})`);
    res.status(201).json(receivable);
  } catch (error) {
    next(error);
  }
});

// Get receivable by ID
router.get('/:id', async (req, res, next) => {
  try {
    const receivableRepo = AppDataSource.getRepository(Receivable);
    const receivable = await receivableRepo.findOne({
      where: { id: parseInt(req.params.id), userId: req.user!.id }
    });

    if (!receivable) {
      return next(new AppError('Receivable not found', 404));
    }

    res.json(receivable);
  } catch (error) {
    next(error);
  }
});

// Update receivable by ID
router.put('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const receivableRepo = AppDataSource.getRepository(Receivable);
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const id = parseInt(req.params.id);
    const receivable = await receivableRepo.findOne({
      where: { id, userId }
    });

    if (!receivable) {
      return next(new AppError('Receivable not found', 404));
    }

    // Snapshot of the linked expense before editing so the balance can be
    // adjusted by the exact difference (BUG-03).
    const linked = await findLinkedLoan(userId, id);
    const oldLinked = linked ? ({ ...linked } as Transaction) : null;

    const body = (req.body ?? {}) as DeepPartial<Receivable>;
    const nextAccountId =
      body.account_id !== undefined ? body.account_id : receivable.account_id;
    if (nextAccountId != null) {
      await assertAccountExists(userId, nextAccountId);
    }

    Object.assign(receivable, body, {
      userId,
    });
    // Keep the status consistent with the (possibly edited) amounts.
    receivable.status =
      Number(receivable.collected_amount) + 0.005 >= Number(receivable.original_amount)
        ? 'paid'
        : 'pending';
    await receivableRepo.save(receivable);

    if (receivable.account_id == null) {
      // The origin account was cleared: remove the linked expense and undo it.
      if (linked) {
        await transactionRepo.remove(linked);
        await applyDelete(userId, oldLinked!);
      }
    } else {
      if (linked) {
        Object.assign(linked, {
          date: receivable.due_date ? new Date(receivable.due_date) : linked.date,
          description: `Préstamo a ${receivable.person}`,
          amount: Number(receivable.original_amount),
          account_id: receivable.account_id,
        });
        await transactionRepo.save(linked);
        await applyUpdate(userId, oldLinked!, linked);
      } else {
        // Legacy receivable without a linked transaction: create one now and
        // discount it, so it becomes consistent with newly created loans.
        const transaction = transactionRepo.create(loanTransaction(userId, receivable));
        await transactionRepo.save(transaction);
        await applyCreate(userId, transaction);
      }
    }

    logger.info(`Receivable updated: ${receivable.person}`);
    res.json(receivable);
  } catch (error) {
    next(error);
  }
});

// Register a payment received against a receivable.
// Creates an income transaction linked to the receivable and increments collected_amount.
router.post('/:id/collect', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = parseInt(req.params.id);
    const receivableRepo = AppDataSource.getRepository(Receivable);
    const receivable = await receivableRepo.findOne({
      where: { id, userId }
    });

    if (!receivable) {
      return next(new AppError('Receivable not found', 404));
    }

    const { amount, account_id, date, description } = req.body ?? {};
    const amountNum = round2(Number(amount));
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      return next(new AppError('Invalid collection amount', 400));
    }

    const pending = round2(Number(receivable.original_amount) - Number(receivable.collected_amount));
    if (receivable.status === 'paid' || pending <= 0.005) {
      return next(new AppError('Este préstamo ya fue cobrado por completo', 400));
    }
    if (amountNum > pending + 0.005) {
      return next(
        new AppError(`El monto excede lo pendiente por cobrar (${pending.toFixed(2)})`, 400),
      );
    }

    // Fall back to the loan's origin account when the client omits it.
    const accountId = account_id ?? receivable.account_id ?? null;
    if (accountId != null) {
      await assertAccountExists(userId, accountId);
    }

    const transactionRepo = AppDataSource.getRepository(Transaction);
    const transaction = transactionRepo.create({
      date: date ? new Date(date) : new Date(),
      description: description || `Cobro de ${receivable.person}`,
      amount: amountNum,
      type: 'income',
      category: 'Cobros',
      account_id: accountId,
      receivable_id: receivable.id,
      userId,
    });
    await transactionRepo.save(transaction);

    // BUG-02: the collected amount must be added to the destination account.
    if (accountId != null) {
      await applyCreate(userId, transaction);
    }

    receivable.collected_amount = round2(
      Number(receivable.collected_amount) + amountNum,
    );
    receivable.status =
      Number(receivable.collected_amount) + 0.005 >= Number(receivable.original_amount)
        ? 'paid'
        : 'pending';
    await receivableRepo.save(receivable);

    logger.info(`Receivable collected: ${amountNum} from ${receivable.person} (user ${userId})`);
    res.status(201).json({ receivable, transaction });
  } catch (error) {
    next(error);
  }
});

// Delete receivable by ID
router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const receivableRepo = AppDataSource.getRepository(Receivable);
    const transactionRepo = AppDataSource.getRepository(Transaction);
    const id = parseInt(req.params.id);
    const receivable = await receivableRepo.findOne({
      where: { id, userId }
    });

    if (!receivable) {
      return next(new AppError('Receivable not found', 404));
    }

    // Remove every movement generated by this loan (grant + collections) and
    // reverse their balance effects, otherwise the accounts keep a phantom
    // expense/income after the receivable is gone.
    const linkedTransactions = await transactionRepo.find({
      where: { receivable_id: id, userId },
    });

    await receivableRepo.remove(receivable);
    for (const transaction of linkedTransactions) {
      await transactionRepo.remove(transaction);
      await applyDelete(userId, transaction);
    }

    logger.info(`Receivable deleted: ${receivable.person} (id ${id})`);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { router as receivablesRouter };
