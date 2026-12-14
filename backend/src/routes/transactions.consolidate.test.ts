import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { transactionsRouter } from './transactions';
import { Transaction } from '../models/Transaction';
import { buildApp } from '../test/helpers';
import { applyCreate, applyDelete } from '../services/recalcBalance';

vi.mock('../config/database', () => ({
  AppDataSource: { getRepository: vi.fn() },
}));

vi.mock('../utils/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('../services/recalcBalance', () => ({
  applyCreate: vi.fn().mockResolvedValue(undefined),
  applyUpdate: vi.fn().mockResolvedValue(undefined),
  applyDelete: vi.fn().mockResolvedValue(undefined),
}));

import { AppDataSource } from '../config/database';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key';
const getRepository = vi.mocked(AppDataSource.getRepository);

const makeToken = (id = 1) =>
  jwt.sign({ id, username: 'testuser', email: 'test@finance.com' }, JWT_SECRET, {
    expiresIn: '1h',
  });

const txn = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  userId: 1,
  date: '2026-12-03',
  description: 'Café',
  amount: 20,
  type: 'expense',
  category: 'Comida',
  budget_type: 'want',
  account_id: 3,
  destination_account_id: null,
  debt_id: null,
  receivable_id: null,
  recurring_id: null,
  goal_id: null,
  ...overrides,
});

function setup(rows: Record<string, unknown>[]) {
  const repo = {
    find: vi.fn().mockResolvedValue(rows),
    create: vi.fn((data) => ({ id: 100, ...data })),
    save: vi.fn().mockImplementation(async (data) => data),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  getRepository.mockImplementation((entity) => {
    if (entity === Transaction) return repo as never;
    return {} as never;
  });
  return repo;
}

beforeEach(() => {
  getRepository.mockReset();
  vi.mocked(applyCreate).mockClear();
  vi.mocked(applyDelete).mockClear();
});

describe('POST /api/v1/transactions/consolidate', () => {
  it('creates one summary movement and removes the originals', async () => {
    const rows = [
      txn({ id: 1, amount: 20 }),
      txn({ id: 2, amount: 30 }),
      txn({ id: 3, amount: 12.5 }),
    ];
    const repo = setup(rows);
    const app = buildApp(transactionsRouter);

    const res = await request(app)
      .post('/consolidate')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ ids: [1, 2, 3], description: 'Transporte del mes' });

    expect(res.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Transporte del mes',
        amount: 62.5,
        type: 'expense',
        account_id: 3,
        category: 'Comida',
      }),
    );
    expect(applyCreate).toHaveBeenCalledWith(1, expect.objectContaining({ amount: 62.5 }));
    expect(repo.remove).toHaveBeenCalledTimes(3);
    expect(applyDelete).toHaveBeenCalledTimes(3);
    expect(res.body.grouped).toBe(3);
    expect(res.body.total).toBe(62.5);
  });

  it('rejects movements from different accounts', async () => {
    setup([txn({ id: 1 }), txn({ id: 2, account_id: 4 })]);
    const app = buildApp(transactionsRouter);

    const res = await request(app)
      .post('/consolidate')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ ids: [1, 2] });

    expect(res.status).toBe(400);
    expect(applyCreate).not.toHaveBeenCalled();
  });

  it('rejects mixed income and expenses', async () => {
    setup([txn({ id: 1 }), txn({ id: 2, type: 'income' })]);
    const app = buildApp(transactionsRouter);

    const res = await request(app)
      .post('/consolidate')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ ids: [1, 2] });

    expect(res.status).toBe(400);
  });

  it('rejects movements linked to loans or recurring payments', async () => {
    setup([txn({ id: 1 }), txn({ id: 2, receivable_id: 9 })]);
    const app = buildApp(transactionsRouter);

    const res = await request(app)
      .post('/consolidate')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ ids: [1, 2] });

    expect(res.status).toBe(400);
    expect(applyDelete).not.toHaveBeenCalled();
  });

  it('requires at least two ids', async () => {
    setup([]);
    const app = buildApp(transactionsRouter);

    const res = await request(app)
      .post('/consolidate')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ ids: [1] });

    expect(res.status).toBe(400);
  });
});
