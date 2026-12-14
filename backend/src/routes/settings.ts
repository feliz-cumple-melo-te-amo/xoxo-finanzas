import { Router } from 'express';
import * as bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/database';
import { User } from '../models/User';
import { Account } from '../models/Account';
import { Transaction } from '../models/Transaction';
import { Budget } from '../models/Budget';
import { Debt } from '../models/Debt';
import { Goal } from '../models/Goal';
import { Investment } from '../models/Investment';
import { RecurringTransaction } from '../models/RecurringTransaction';
import { Receivable } from '../models/Receivable';
import { CreditInstallment } from '../models/CreditInstallment';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

const router = Router();

router.use(authenticate);

const toNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

const MAX_AVATAR_LENGTH = 500_000;

/** Accepts a small image data URL or an http(s) URL; empty clears the avatar. */
const normalizeAvatar = (value: unknown): string | null => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new AppError('Foto de perfil inválida', 400);
  const avatar = value.trim();
  if (!avatar) return null;
  if (avatar.length > MAX_AVATAR_LENGTH) {
    throw new AppError('La foto de perfil es demasiado grande', 400);
  }
  const valid = /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(avatar) || /^https?:\/\//i.test(avatar);
  if (!valid) throw new AppError('Formato de foto de perfil inválido', 400);
  return avatar;
};

// GET /api/v1/settings — global user settings
router.get('/', async (req, res, next) => {
  try {
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: req.user!.id } });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    res.json({
      username: user.username,
      email: user.email,
      currency: user.currency,
      notifications_enabled: user.notifications_enabled,
      monthly_income: user.monthly_income != null ? Number(user.monthly_income) : null,
      is_active: user.is_active,
      accepted_terms: user.accepted_terms,
      terms_version: user.terms_version,
      accepted_at: user.accepted_at,
      ai_consent: user.ai_consent,
      avatar_url: user.avatar_url ?? null,
      auto_consolidate_transactions: user.auto_consolidate_transactions !== false,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/v1/settings — update global user settings
router.put('/', async (req, res, next) => {
  try {
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: req.user!.id } });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const {
      username,
      email,
      currency,
      notifications_enabled,
      monthly_income,
      ai_consent,
      avatar_url,
      auto_consolidate_transactions,
    } = req.body ?? {};

    if (username !== undefined) {
      const name = String(username).trim();
      if (!name) throw new AppError('El nombre de usuario no puede estar vacío', 400);
      const existing = await userRepo.findOne({ where: { username: name } });
      if (existing && existing.id !== user.id) {
        throw new AppError('Ese nombre de usuario ya está en uso', 409);
      }
      user.username = name;
    }

    if (email !== undefined) {
      const mail = String(email).trim().toLowerCase();
      if (!mail || !mail.includes('@')) throw new AppError('Correo electrónico inválido', 400);
      const existing = await userRepo.findOne({ where: { email: mail } });
      if (existing && existing.id !== user.id) {
        throw new AppError('Ese correo ya está registrado', 409);
      }
      user.email = mail;
    }

    if (currency !== undefined) {
      const cur = String(currency).trim().toUpperCase();
      if (!cur) throw new AppError('Moneda inválida', 400);
      user.currency = cur;
    }

    if (notifications_enabled !== undefined) {
      user.notifications_enabled = !!notifications_enabled;
    }

    if (monthly_income !== undefined) {
      const value = toNum(monthly_income);
      if (!(value >= 0)) throw new AppError('Ingreso mensual inválido', 400);
      user.monthly_income = round2(value);
    }

    if (ai_consent !== undefined) {
      user.ai_consent = !!ai_consent;
    }

    if (avatar_url !== undefined) {
      user.avatar_url = normalizeAvatar(avatar_url);
    }

    // FEAT-04: users can turn off automatic grouping of repeated movements.
    if (auto_consolidate_transactions !== undefined) {
      user.auto_consolidate_transactions = !!auto_consolidate_transactions;
    }

    await userRepo.save(user);

    logger.info(`Settings updated (user ${user.id})`);
    res.json({
      username: user.username,
      email: user.email,
      currency: user.currency,
      notifications_enabled: user.notifications_enabled,
      monthly_income: user.monthly_income != null ? Number(user.monthly_income) : null,
      is_active: user.is_active,
      accepted_terms: user.accepted_terms,
      terms_version: user.terms_version,
      accepted_at: user.accepted_at,
      ai_consent: user.ai_consent,
      avatar_url: user.avatar_url ?? null,
      auto_consolidate_transactions: user.auto_consolidate_transactions !== false,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/v1/settings/password — change password
router.put('/password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};

    if (!currentPassword || !newPassword) {
      throw new AppError('Indica la contraseña actual y la nueva', 400);
    }
    if (String(newPassword).length < 6) {
      throw new AppError('La nueva contraseña debe tener al menos 6 caracteres', 400);
    }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: req.user!.id } });

    if (!user) {
      return next(new AppError('User not found', 404));
    }
    if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
      throw new AppError('La contraseña actual es incorrecta', 401);
    }

    user.password_hash = bcrypt.hashSync(String(newPassword), 12);
    await userRepo.save(user);

    logger.info(`Password changed (user ${user.id})`);
    res.json({ message: 'Contraseña actualizada' });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/settings/accept-terms — accept terms and conditions
router.post('/accept-terms', async (req, res, next) => {
  try {
    const { terms_version } = req.body ?? {};
    if (!terms_version || typeof terms_version !== 'string') {
      throw new AppError('terms_version is required', 400);
    }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: req.user!.id } });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    user.accepted_terms = true;
    user.terms_version = terms_version;
    user.accepted_at = new Date();
    await userRepo.save(user);

    logger.info(`Terms accepted (user ${user.id}, version ${terms_version})`);
    res.json({
      accepted_terms: true,
      terms_version: user.terms_version,
      accepted_at: user.accepted_at,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/v1/settings/account — delete user account and all related data
router.delete('/account', async (req, res, next) => {
  try {
    const { password } = req.body ?? {};
    if (!password || typeof password !== 'string') {
      throw new AppError('La contraseña es requerida para eliminar la cuenta', 400);
    }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: req.user!.id } });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    if (!bcrypt.compareSync(password, user.password_hash)) {
      throw new AppError('La contraseña es incorrecta', 401);
    }

    await AppDataSource.transaction(async (manager) => {
      const userId = user.id;

      await manager.getRepository(Transaction).delete({ userId });
      await manager.getRepository(CreditInstallment).delete({ userId });
      await manager.getRepository(Account).delete({ userId });
      await manager.getRepository(Debt).delete({ userId });
      await manager.getRepository(Receivable).delete({ userId });
      await manager.getRepository(Goal).delete({ userId });
      await manager.getRepository(Investment).delete({ userId });
      await manager.getRepository(RecurringTransaction).delete({ userId });
      await manager.getRepository(Budget).delete({ userId });
      await manager.getRepository(User).delete({ id: userId });
    });

    logger.info(`Account deleted: ${user.email} (user ${user.id})`);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { router as settingsRouter };