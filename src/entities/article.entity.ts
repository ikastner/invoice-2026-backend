import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Company } from './company.entity';
import { Account } from './account.entity';

export enum VatRate {
  ZERO = 0,
  REDUCED_2_1 = 2.1,
  REDUCED_5_5 = 5.5,
  INTERMEDIATE_10 = 10,
  STANDARD_20 = 20,
}

@Entity('articles')
export class Article {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  label: string; // Libellé

  @Column({ type: 'text', nullable: true })
  description: string; // Description optionnelle

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  unitPriceHT: number; // Prix unitaire HT

  @Column({ type: 'varchar', length: 50 })
  unit: string; // Unité (pièce, heure, kg, m², etc.)

  @Column({
    type: 'enum',
    enum: VatRate,
    default: VatRate.STANDARD_20,
  })
  vatRate: VatRate; // Taux TVA (0%, 2.1%, 5.5%, 10%, 20%)

  @Column({ type: 'varchar', length: 50, nullable: true })
  accountingCode: string; // Code comptable (optionnel)

  @Column({ type: 'uuid' })
  accountId: string; // Relation avec Account (multi-comptes)

  @ManyToOne(() => Account, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'accountId' })
  account: Account;

  @Column({ type: 'uuid' })
  companyId: string; // Relation avec Company (multi-tenant)

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company: Company;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
