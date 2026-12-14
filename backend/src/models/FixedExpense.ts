import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './User';

/**
 * FEAT-05: user-defined "Gastos fijos" quick buttons shown on the dashboard.
 * Each row stores the defaults used to register a transaction in one click.
 */
@Entity('fixed_expenses')
export class FixedExpense {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'user_id' })
  userId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ length: 60 })
  label!: string;

  @Column({ type: 'varchar', length: 40, nullable: true })
  icon!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  color!: string | null;

  @Column({ length: 200 })
  description!: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount!: number;

  @Column({ type: 'varchar', length: 20, default: 'expense' })
  type!: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  category!: string | null;

  @Column({ name: 'budget_type', type: 'varchar', length: 10, nullable: true })
  budget_type!: string | null;

  @Column({ name: 'account_id', type: 'int', nullable: true })
  account_id!: number | null;

  @Column({ type: 'int', default: 0 })
  position!: number;

  @Column({ name: 'is_active', default: true })
  is_active!: boolean;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}
