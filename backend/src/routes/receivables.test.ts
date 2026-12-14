import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { receivablesRouter } from "./receivables";
import { Account } from "../models/Account";
import { Receivable } from "../models/Receivable";
import { Transaction } from "../models/Transaction";
import { buildApp } from "../test/helpers";
import { applyCreate, applyDelete, applyUpdate } from "../services/recalcBalance";

vi.mock("../config/database", () => ({
  AppDataSource: { getRepository: vi.fn() },
}));

vi.mock("../utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock("../services/recalcBalance", () => ({
  applyCreate: vi.fn().mockResolvedValue(undefined),
  applyUpdate: vi.fn().mockResolvedValue(undefined),
  applyDelete: vi.fn().mockResolvedValue(undefined),
}));

import { AppDataSource } from "../config/database";

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_key";
const getRepository = vi.mocked(AppDataSource.getRepository);

const makeToken = (id = 1) =>
  jwt.sign({ id, username: "testuser", email: "test@finance.com" }, JWT_SECRET, {
    expiresIn: "1h",
  });

const receivable = (overrides: Record<string, unknown> = {}) => ({
  id: 5,
  userId: 1,
  person: "Ana",
  description: null,
  original_amount: 300,
  collected_amount: 0,
  account_id: 3,
  due_date: "2026-12-01",
  status: "pending",
  notes: null,
  created_at: new Date(),
  updated_at: new Date(),
  ...overrides,
});

function setupRepos(options: {
  rec?: Record<string, unknown>;
  account?: { id: number } | null;
  linked?: Record<string, unknown> | null;
}) {
  const rec = options.rec ?? receivable();
  const receivableRepo = {
    findOne: vi.fn().mockResolvedValue(rec),
    create: vi.fn((data) => ({ id: 5, ...data })),
    save: vi.fn().mockImplementation(async (data) => data),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const linked = options.linked ? { ...options.linked } : null;
  const transactionRepo = {
    findOne: vi.fn().mockResolvedValue(linked),
    find: vi.fn().mockResolvedValue(linked ? [linked] : []),
    create: vi.fn((data) => ({ id: 77, ...data })),
    save: vi.fn().mockImplementation(async (data) => data),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const accountRepo = {
    findOne: vi
      .fn()
      .mockResolvedValue(options.account === undefined ? { id: 3 } : options.account),
  };

  getRepository.mockImplementation((entity) => {
    if (entity === Receivable) return receivableRepo as never;
    if (entity === Transaction) return transactionRepo as never;
    if (entity === Account) return accountRepo as never;
    return {} as never;
  });

  return { receivableRepo, transactionRepo, accountRepo, rec };
}

beforeEach(() => {
  getRepository.mockReset();
  vi.mocked(applyCreate).mockClear();
  vi.mocked(applyUpdate).mockClear();
  vi.mocked(applyDelete).mockClear();
});

describe("POST /api/v1/receivables", () => {
  it("creates the loan expense and debits the origin account (BUG-01)", async () => {
    const { receivableRepo, transactionRepo } = setupRepos({});

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ person: "Ana", original_amount: 300, account_id: 3 });

    expect(res.status).toBe(201);
    expect(receivableRepo.save).toHaveBeenCalled();
    expect(transactionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "expense",
        amount: 300,
        account_id: 3,
        receivable_id: 5,
      }),
    );
    expect(applyCreate).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ type: "expense", amount: 300, account_id: 3 }),
    );
  });

  it("does not create a transaction when no origin account is given", async () => {
    const { transactionRepo } = setupRepos({});

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ person: "Ana", original_amount: 300, account_id: null });

    expect(res.status).toBe(201);
    expect(transactionRepo.create).not.toHaveBeenCalled();
    expect(applyCreate).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/receivables/:id/collect", () => {
  it("registers the income and credits the account (BUG-02)", async () => {
    const { receivableRepo, transactionRepo } = setupRepos({});

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/5/collect")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ amount: 120, account_id: 3, date: "2026-12-10" });

    expect(res.status).toBe(201);
    expect(transactionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "income",
        amount: 120,
        account_id: 3,
        receivable_id: 5,
      }),
    );
    expect(applyCreate).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ type: "income", amount: 120, account_id: 3 }),
    );
    expect(receivableRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ collected_amount: 120, status: "pending" }),
    );
  });

  it("marks the receivable as paid when the full amount is collected", async () => {
    const { receivableRepo } = setupRepos({});

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/5/collect")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ amount: 300, account_id: 3, date: "2026-12-10" });

    expect(res.status).toBe(201);
    expect(receivableRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ collected_amount: 300, status: "paid" }),
    );
  });

  it("rejects a collection larger than the pending amount (no duplicate credit)", async () => {
    setupRepos({});

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/5/collect")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ amount: 400, account_id: 3 });

    expect(res.status).toBe(400);
    expect(applyCreate).not.toHaveBeenCalled();
  });

  it("rejects collecting an already paid receivable", async () => {
    setupRepos({ rec: receivable({ collected_amount: 300, status: "paid" }) });

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/5/collect")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ amount: 10, account_id: 3 });

    expect(res.status).toBe(400);
    expect(applyCreate).not.toHaveBeenCalled();
  });

  it("falls back to the receivable's account when the request omits it", async () => {
    const { transactionRepo } = setupRepos({});

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .post("/5/collect")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ amount: 50 });

    expect(res.status).toBe(201);
    expect(transactionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ account_id: 3 }),
    );
    expect(applyCreate).toHaveBeenCalled();
  });
});

describe("PUT /api/v1/receivables/:id", () => {
  const linked = {
    id: 77,
    userId: 1,
    receivable_id: 5,
    type: "expense",
    amount: 300,
    account_id: 3,
    description: "Préstamo a Ana",
    date: new Date("2026-12-01T00:00:00"),
  };

  it("syncs the linked transaction and adjusts balances (BUG-03)", async () => {
    const { transactionRepo } = setupRepos({ linked });

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .put("/5")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({
        person: "Ana María",
        original_amount: 450,
        account_id: 4,
        due_date: "2027-01-15",
      });

    expect(res.status).toBe(200);
    expect(transactionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 77,
        amount: 450,
        account_id: 4,
        description: "Préstamo a Ana María",
      }),
    );
    expect(applyUpdate).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ amount: 300, account_id: 3 }),
      expect.objectContaining({ amount: 450, account_id: 4 }),
    );
  });

  it("removes the linked expense when the origin account is cleared", async () => {
    const { transactionRepo } = setupRepos({ linked });

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .put("/5")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ person: "Ana", original_amount: 300, account_id: null });

    expect(res.status).toBe(200);
    expect(transactionRepo.remove).toHaveBeenCalledWith(
      expect.objectContaining({ id: 77 }),
    );
    expect(applyDelete).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ id: 77, account_id: 3, amount: 300 }),
    );
  });

  it("creates the missing transaction for legacy receivables", async () => {
    const { transactionRepo } = setupRepos({ linked: null });

    const app = buildApp(receivablesRouter);
    const res = await request(app)
      .put("/5")
      .set("Authorization", `Bearer ${makeToken()}`)
      .send({ person: "Ana", original_amount: 300, account_id: 3 });

    expect(res.status).toBe(200);
    expect(transactionRepo.create).toHaveBeenCalled();
    expect(applyCreate).toHaveBeenCalled();
  });
});
