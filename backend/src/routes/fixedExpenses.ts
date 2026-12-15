import { Router } from 'express';
import { AppDataSource } from '../config/database';
import { Account } from '../models/Account';
import { FixedExpense } from '../models/FixedExpense';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = Router();
router.use(authenticate);

const ALLOWED_TYPES = ['expense', 'income'];
const ALLOWED_BUDGET = ['need', 'want', 'save'];

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const normalizeType = (value: unknown, fallback = 'expense'): string => {
  if (value === undefined) return fallback;
  const type = String(value);
  if (!ALLOWED_TYPES.includes(type)) {
    throw new AppError('Solo se permiten gastos o ingresos fijos', 400);
  }
  return type;
};

const normalizeBudget = (value: unknown): string | null => {
  if (value === undefined || value === null || value === '') return null;
  const budget = String(value);
  if (!ALLOWED_BUDGET.includes(budget)) throw new AppError('Clasificación inválida', 400);
  return budget;
};

const normalizeAmount = (value: unknown): number => {
  const amount = round2(Number(value));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError('El monto debe ser mayor a 0', 400);
  }
  return amount;
};

async function assertAccount(userId: number, accountId: unknown): Promise<number | null> {
  if (accountId === undefined || accountId === null || accountId === '') return null;
  const id = Number(accountId);
  if (!Number.isFinite(id) || id <= 0) throw new AppError('Cuenta inválida', 400);
  const account = await AppDataSource.getRepository(Account).findOne({
    where: { id, userId },
  });
  if (!account) throw new AppError('Cuenta no encontrada', 404);
  return id;
}

// GET /api/v1/fixed-expenses
router.get('/', async (req, res, next) => {
  try {
    const items = await AppDataSource.getRepository(FixedExpense).find({
      where: { userId: req.user!.id, is_active: true },
      order: { position: 'ASC', id: 'ASC' },
    });
    res.json(items);
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/fixed-expenses
router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const body = req.body ?? {};
    const label = String(body.label ?? '').trim();
    const description = String(body.description ?? label).trim();
    if (!label) throw new AppError('El nombre es obligatorio', 400);
    if (!description) throw new AppError('La descripción es obligatoria', 400);

    const repo = AppDataSource.getRepository(FixedExpense);
    const accountId = await assertAccount(userId, body.account_id);

    // Append at the end so new buttons show last by default.
    const existing = await repo.find({ where: { userId } });
    const position = existing.reduce((max, item) => Math.max(max, Number(item.position) || 0), -1) + 1;

    const item = repo.create({
      userId,
      label: label.slice(0, 60),
      description: description.slice(0, 200),
      icon: body.icon ? String(body.icon).slice(0, 40) : null,
      color: body.color ? String(body.color).slice(0, 20) : null,
      amount: normalizeAmount(body.amount),
      type: normalizeType(body.type),
      category: body.category ? String(body.category).slice(0, 50) : null,
      budget_type: normalizeBudget(body.budget_type),
      account_id: accountId,
      position,
      is_active: true,
    });
    await repo.save(item);

    logger.info(`Fixed expense ${item.id} created (user ${userId})`);
    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
});

// PUT /api/v1/fixed-expenses/reorder  { ids: number[] }
router.put('/reorder', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const ids = (req.body?.ids ?? []) as unknown[];
    if (!Array.isArray(ids)) throw new AppError('Orden inválido', 400);

    const repo = AppDataSource.getRepository(FixedExpense);
    const items = await repo.find({ where: { userId } });
    const byId = new Map(items.map((item) => [item.id, item]));

    for (let i = 0; i < ids.length; i += 1) {
      const item = byId.get(Number(ids[i]));
      if (!item) continue;
      item.position = i;
      await repo.save(item);
    }

    const ordered = [...items].sort((a, b) => a.position - b.position);
    res.json(ordered);
  } catch (error) {
    next(error);
  }
});

// PUT /api/v1/fixed-expenses/:id
router.put('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = Number(req.params.id);
    const repo = AppDataSource.getRepository(FixedExpense);
    const item = await repo.findOne({ where: { id, userId } });
    if (!item) throw new AppError('Gasto rápido no encontrado', 404);

    const body = req.body ?? {};
    if (body.label !== undefined) {
      const label = String(body.label).trim();
      if (!label) throw new AppError('El nombre es obligatorio', 400);
      item.label = label.slice(0, 60);
    }
    if (body.description !== undefined) {
      const description = String(body.description).trim();
      if (!description) throw new AppError('La descripción es obligatoria', 400);
      item.description = description.slice(0, 200);
    }
    if (body.icon !== undefined) item.icon = body.icon ? String(body.icon).slice(0, 40) : null;
    if (body.color !== undefined) item.color = body.color ? String(body.color).slice(0, 20) : null;
    if (body.amount !== undefined) item.amount = normalizeAmount(body.amount);
    if (body.type !== undefined) item.type = normalizeType(body.type, item.type);
    if (body.category !== undefined) {
      item.category = body.category ? String(body.category).slice(0, 50) : null;
    }
    if (body.budget_type !== undefined) item.budget_type = normalizeBudget(body.budget_type);
    if (body.account_id !== undefined) item.account_id = await assertAccount(userId, body.account_id);
    if (body.is_active !== undefined) item.is_active = Boolean(body.is_active);

    await repo.save(item);
    res.json(item);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/v1/fixed-expenses/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const id = Number(req.params.id);
    const repo = AppDataSource.getRepository(FixedExpense);
    const item = await repo.findOne({ where: { id, userId } });
    if (!item) throw new AppError('Gasto rápido no encontrado', 404);

    await repo.remove(item);
    logger.info(`Fixed expense ${id} deleted (user ${userId})`);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { router as fixedExpensesRouter };
