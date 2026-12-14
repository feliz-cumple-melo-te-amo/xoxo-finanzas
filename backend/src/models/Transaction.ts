import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Account } from './Account';
import { User } from './User';
import { TransactionType, BudgetType } from '../types';

/**
 * One occurrence inside a transaction that groups several movements of the
 * same month. `amount` is kept so the group total can be reconciled after an
 * edit without losing the per-movement detail.
 */
export interface TransactionOccurrence {
  date: string;
  amount: number;
}

@Entity('transactions')
export class Transaction {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'user_id' })
  userId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'date' })
  date!: Date;

  @Column({ length: 200 })
  description!: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount!: number;

  @Column({ type: 'varchar', length: 20 })
  type!: TransactionType;

  @Column({ type: 'varchar', length: 50, nullable: true })
  category!: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  budget_type!: BudgetType | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  notes!: string | null;

  /**
   * FEAT-04: dates (and amounts) of the movements grouped in this row. Null
   * for historic rows and for transactions created with automatic grouping
   * disabled; consumers fall back to `date` + `amount` in that case.
   */
  @Column({ name: 'consolidated_dates', type: 'jsonb', nullable: true })
  consolidated_dates!: TransactionOccurrence[] | null;

  @ManyToOne(() => Account, account => account.transactions)
  @JoinColumn({ name: 'account_id' })
  account!: Account;

  @Column({ type: 'int', nullable: true })
  account_id!: number | null;

  @Column({ type: 'int', nullable: true })
  destination_account_id!: number | null;

  @Column({ type: 'int', nullable: true })
  debt_id!: number | null;

  @Column({ type: 'int', nullable: true })
  receivable_id!: number | null;

  @Column({ type: 'int', nullable: true })
  recurring_id!: number | null;

  @Column({ type: 'int', nullable: true })
  goal_id!: number | null;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}