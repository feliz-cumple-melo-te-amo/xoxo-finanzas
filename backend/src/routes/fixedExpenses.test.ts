import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { fixedExpensesRouter } from './fixedExpenses';
import { Account } from '../models/Account';
import { FixedExpense } from '../models/FixedExpense';
import { buildApp } from '../test/helpers';

vi.mock('../config/database', () => ({
  AppDataSource: { getRepository: vi.fn() },
}));

vi.mock('../utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

import { AppDataSource } from '../config/database';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key';
const getRepository = vi.mocked(AppDataSource.getRepository);

const makeToken = (id = 1) =>
  jwt.sign({ id, username: 'testuser', email: 'test@finance.com' }, JWT_SECRET, {
    expiresIn: '1h',
  });

const item = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  userId: 1,
  label: 'Café',
  icon: 'coffee',
  color: '#F59E0B',
  description: 'Café de la mañana',
  amount: 45,
  type: 'expense',
  category: 'Comida',
  budget_type: 'want',
  account_id: 3,
  position: 0,
  is_active: true,
  ...overrides,
});

function setup(options: { items?: Record<string, unknown>[]; found?: Record<string, unknown> | null; account?: { id: number } | null } = {}) {
  const items = options.items ?? [item()];
  const fixedRepo = {
    find: vi.fn().mockResolvedValue(items),
    findOne: vi.fn().mockResolvedValue(options.found === undefined ? item() : options.found),
    create: vi.fn((data) => ({ id: 9, ...data })),
    save: vi.fn().mockImplementation(async (data) => data),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const accountRepo = {
    findOne: vi
      .fn()
      .mockResolvedValue(options.account === undefined ? { id: 3 } : options.account),
  };

  getRepository.mockImplementation((entity) => {
    if (entity === FixedExpense) return fixedRepo as never;
    if (entity === Account) return accountRepo as never;
    return {} as never;
  });

  return { fixedRepo, accountRepo };
}

beforeEach(() => {
  getRepository.mockReset();
});

describe('GET /api/v1/fixed-expenses', () => {
  it('returns only the current user active buttons ordered by position', async () => {
    const { fixedRepo } = setup();
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .get('/')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.status).toBe(200);
    expect(fixedRepo.find).toHaveBeenCalledWith({
      where: { userId: 1, is_active: true },
      order: { position: 'ASC', id: 'ASC' },
    });
    expect(res.body).toHaveLength(1);
  });
});

describe('POST /api/v1/fixed-expenses', () => {
  it('creates a button with defaults and appends it at the end', async () => {
    const { fixedRepo } = setup({ items: [item({ position: 4 })] });
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .post('/')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({
        label: 'Cigarro',
        description: 'Cajetilla',
        amount: 90,
        type: 'expense',
        category: 'Otros',
        budget_type: 'want',
        account_id: 3,
        icon: 'cigarette',
      });

    expect(res.status).toBe(201);
    expect(fixedRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'Cigarro',
        amount: 90,
        type: 'expense',
        position: 5,
        account_id: 3,
      }),
    );
    expect(fixedRepo.save).toHaveBeenCalled();
  });

  it('rejects an invalid amount', async () => {
    setup();
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .post('/')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ label: 'Café', amount: 0 });

    expect(res.status).toBe(400);
  });

  it('rejects an account that does not belong to the user', async () => {
    setup({ account: null });
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .post('/')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ label: 'Café', amount: 40, account_id: 99 });

    expect(res.status).toBe(404);
  });
});

describe('PUT /api/v1/fixed-expenses/reorder', () => {
  it('assigns positions following the received ids', async () => {
    const first = item({ id: 1, position: 0 });
    const second = item({ id: 2, position: 1 });
    const { fixedRepo } = setup({ items: [first, second] });
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .put('/reorder')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ ids: [2, 1] });

    expect(res.status).toBe(200);
    expect(second.position).toBe(0);
    expect(first.position).toBe(1);
    expect(fixedRepo.save).toHaveBeenCalledTimes(2);
  });
});

describe('PUT /api/v1/fixed-expenses/:id', () => {
  it('updates the button when it belongs to the user', async () => {
    const found = item();
    const { fixedRepo } = setup({ found });
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .put('/1')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ label: 'Café grande', amount: 55 });

    expect(res.status).toBe(200);
    expect(found.label).toBe('Café grande');
    expect(found.amount).toBe(55);
    expect(fixedRepo.save).toHaveBeenCalled();
  });

  it('returns 404 for another user button', async () => {
    setup({ found: null });
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .put('/1')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ amount: 55 });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/v1/fixed-expenses/:id', () => {
  it('removes the button', async () => {
    const found = item();
    const { fixedRepo } = setup({ found });
    const app = buildApp(fixedExpensesRouter);

    const res = await request(app)
      .delete('/1')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.status).toBe(204);
    expect(fixedRepo.remove).toHaveBeenCalledWith(found);
  });
});
