import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { transactionsRouter } from './transactions';
import { Transaction } from '../models/Transaction';
import { User } from '../models/User';
import { Account } from '../models/Account';
import { buildApp } from '../test/helpers';
import { applyCreate, applyUpdate } from '../services/recalcBalance';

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
  consolidated_dates: null,
  ...overrides,
});

function setup(options: { rows?: Record<string, unknown>[]; autoConsolidate?: boolean } = {}) {
  const repo = {
    find: vi.fn().mockResolvedValue(options.rows ?? []),
    findOne: vi.fn(),
    create: vi.fn((data: Record<string, unknown>) => ({ ...data })),
    save: vi.fn().mockImplementation(async (data: unknown) => data),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const userRepo = {
    findOne: vi.fn().mockResolvedValue({
      id: 1,
      auto_consolidate_transactions: options.autoConsolidate ?? true,
    }),
  };
  const accountRepo = {
    findOne: vi.fn().mockResolvedValue({
      id: 3,
      userId: 1,
      name: 'Cuenta principal',
      type: 'debit',
      initial_balance: 5000,
    }),
  };
  getRepository.mockImplementation((entity) => {
    if (entity === Transaction) return repo as never;
    if (entity === User) return userRepo as never;
    if (entity === Account) return accountRepo as never;
    return {} as never;
  });
  return { repo, userRepo, accountRepo };
}

const create = (body: Record<string, unknown> = {}) =>
  request(buildApp(transactionsRouter))
    .post('/')
    .set('Authorization', `Bearer ${makeToken()}`)
    .send({
      date: '2026-12-10',
      description: 'Café',
      amount: 20,
      type: 'expense',
      category: 'Comida',
      budget_type: 'want',
      account_id: 3,
      ...body,
    });

beforeEach(() => {
  getRepository.mockReset();
  vi.mocked(applyCreate).mockClear();
  vi.mocked(applyUpdate).mockClear();
});

describe('POST /api/v1/transactions — agrupación automática (FEAT-04)', () => {
  it('creates a new row and seeds its occurrence history', async () => {
    const { repo } = setup({ rows: [] });

    const res = await create();

    expect(res.status).toBe(201);
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 20,
        consolidated_dates: [{ date: '2026-12-10', amount: 20 }],
      }),
    );
    expect(applyCreate).toHaveBeenCalledWith(1, expect.objectContaining({ amount: 20 }));
    expect(res.body.merged).toBeUndefined();
  });

  it('accumulates the new movement into the existing row of the month', async () => {
    const candidate = txn({
      id: 7,
      date: '2026-12-03',
      amount: 30,
      consolidated_dates: [{ date: '2026-12-03', amount: 30 }],
    });
    const { repo } = setup({ rows: [candidate] });

    const res = await create({ amount: 12.5 });

    expect(res.status).toBe(200);
    // one single row is persisted: the existing group, not a new transaction
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 7,
        amount: 42.5,
        date: new Date('2026-12-10T00:00:00'),
        consolidated_dates: [
          { date: '2026-12-03', amount: 30 },
          { date: '2026-12-10', amount: 12.5 },
        ],
      }),
    );
    // balance only changes by the newly registered amount
    expect(applyCreate).toHaveBeenCalledWith(1, expect.objectContaining({ amount: 12.5 }));
    expect(res.body.merged).toBe(true);
    expect(res.body.grouped).toBe(2);
  });

  it('accepts the movement when it has no metadata yet', async () => {
    const candidate = txn({ id: 7, date: '2026-12-01', amount: 30, consolidated_dates: null });
    const { repo } = setup({ rows: [candidate] });

    await create({ amount: 20 });

    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 50,
        consolidated_dates: [
          { date: '2026-12-01', amount: 30 },
          { date: '2026-12-10', amount: 20 },
        ],
      }),
    );
  });

  it('does not merge when the user disabled automatic grouping', async () => {
    const { repo } = setup({ rows: [txn({ id: 7, amount: 30 })], autoConsolidate: false });

    const res = await create();

    expect(res.status).toBe(201);
    expect(repo.find).not.toHaveBeenCalled();
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ consolidated_dates: null }),
    );
  });

  it('does not merge movements linked to other features', async () => {
    const { repo } = setup({ rows: [txn({ id: 7, amount: 30 })] });

    const res = await create({ debt_id: 5 });

    expect(res.status).toBe(201);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('does not merge transfers', async () => {
    const { repo } = setup({ rows: [txn({ id: 7, amount: 30 })] });

    const res = await create({
      type: 'transfer',
      category: 'Transferencia',
      budget_type: null,
      destination_account_id: 4,
    });

    expect(res.status).toBe(201);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('keeps the month scope when searching for a group', async () => {
    const { repo } = setup({ rows: [] });

    await create({ date: '2026-11-05' });

    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 1,
          type: 'expense',
          account_id: 3,
          category: 'Comida',
          budget_type: 'want',
          date: expect.anything(),
        }),
      }),
    );
  });

  it('does not mix movements from another account or category', async () => {
    const { repo } = setup({ rows: [] });

    await create({ account_id: 9, category: 'Transporte', budget_type: 'need' });

    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 1,
          type: 'expense',
          account_id: 9,
          category: 'Transporte',
          budget_type: 'need',
        }),
      }),
    );
    expect(applyCreate).toHaveBeenCalledWith(1, expect.objectContaining({ account_id: 9 }));
  });
});

describe('PUT /api/v1/transactions/:id — grupos editados (FEAT-04)', () => {
  const grouped = () =>
    txn({
      id: 7,
      date: '2026-12-10',
      amount: 40,
      consolidated_dates: [
        { date: '2026-12-03', amount: 20 },
        { date: '2026-12-10', amount: 20 },
      ],
    });

  it('reconciles the occurrence detail when the total changes', async () => {
    const { repo } = setup();
    const transaction = grouped();
    repo.findOne.mockResolvedValue(transaction);

    const res = await request(buildApp(transactionsRouter))
      .put('/7')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ amount: 55 });

    expect(res.status).toBe(200);
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 55,
        consolidated_dates: [
          { date: '2026-12-03', amount: 20 },
          { date: '2026-12-10', amount: 35 },
        ],
      }),
    );
    expect(applyUpdate).toHaveBeenCalledTimes(1);
  });

  it('allows ungrouping with an explicit empty list', async () => {
    const { repo } = setup();
    repo.findOne.mockResolvedValue(grouped());

    await request(buildApp(transactionsRouter))
      .put('/7')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ consolidated_dates: [] });

    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ consolidated_dates: [] }),
    );
  });
});
