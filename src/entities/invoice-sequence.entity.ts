import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Account } from './account.entity';

/**
 * Entité pour gérer la séquence de numérotation des factures par Account et année.
 * Permet de générer des numéros FAC-YYYY-NNN uniques, séquentiels et sans trou.
 */
@Entity('invoice_sequences')
@Unique(['accountId', 'year'])
export class InvoiceSequence {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  accountId: string; // Relation avec Account (multi-comptes)

  @ManyToOne(() => Account, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'accountId' })
  account: Account;

  @Column({ type: 'int' })
  year: number; // Année (ex: 2026)

  @Column({ type: 'int', default: 0 })
  currentNumber: number; // Numéro actuel (incrémenté à chaque facture publiée)

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
