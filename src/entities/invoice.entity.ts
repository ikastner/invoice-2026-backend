import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Company } from './company.entity';
import { Account } from './account.entity';
import { Client } from './client.entity';
import { User } from './user.entity';
import { InvoiceLine } from './invoice-line.entity';

export enum InvoiceStatus {
  DRAFT = 'draft', // Brouillon
  VALIDATED = 'validated', // Validée
  LOCKED = 'locked', // Verrouillée
  PUBLISHED = 'published', // Publiée
}

export enum PaymentStatus {
  UNPAID = 'unpaid', // Impayé
  PARTIALLY_PAID = 'partially_paid', // Partiellement payé
  PAID = 'paid', // Payé
}

@Entity('invoices')
@Index('IDX_invoice_account_number', ['accountId', 'number'], { unique: true, where: 'number IS NOT NULL' })
export class Invoice {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  number: string; // Numéro FACT-YYYY-NNNNNN (généré uniquement lors de la publication)

  @Column({
    type: 'enum',
    enum: InvoiceStatus,
    default: InvoiceStatus.DRAFT,
  })
  status: InvoiceStatus;

  @Column({ type: 'date' })
  issueDate: Date; // Date d'émission

  @Column({ type: 'date', nullable: true })
  dueDate: Date; // Date d'échéance (calculée à partir du délai de paiement du client)

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  totalHT: number; // Total HT de la facture

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  totalTVA: number; // Total TVA de la facture

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  totalTTC: number; // Total TTC de la facture

  @Column({ type: 'text', nullable: true })
  notes: string; // Notes/commentaires (optionnel)

  @Column({ type: 'uuid' })
  accountId: string; // Relation avec Account (multi-comptes)

  @ManyToOne(() => Account, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accountId' })
  account: Account;

  @Column({ type: 'uuid' })
  clientId: string; // Relation avec Client

  @ManyToOne(() => Client, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'clientId' })
  client: Client;

  @Column({ type: 'uuid' })
  companyId: string; // Relation avec Company (multi-tenant)

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company: Company;

  @Column({ type: 'uuid' })
  createdById: string; // Relation avec User (créateur de la facture)

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createdById' })
  createdBy: User;

  @Column({ type: 'timestamp', nullable: true })
  publishedAt: Date; // Date de publication (quand status = PUBLISHED)

  @Column({ type: 'uuid', nullable: true })
  publishedById: string; // User qui a publié la facture

  @ManyToOne(() => User, (user) => user.id, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'publishedById' })
  publishedBy: User;

  @Column({ type: 'varchar', length: 500, nullable: true })
  pdfPath: string; // Chemin vers le PDF Factur-X généré

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.UNPAID,
    nullable: true,
  })
  paymentStatus: PaymentStatus; // Statut de paiement (uniquement pour factures publiées)

  // Traçabilité de la finalisation
  @Column({ type: 'timestamp', nullable: true })
  validatedAt: Date; // Date de finalisation (passage DRAFT → VALIDATED)

  @Column({ type: 'uuid', nullable: true })
  validatedById: string; // User qui a finalisé la facture

  @ManyToOne(() => User, (user) => user.id, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'validatedById' })
  validatedBy: User;

  // Traçabilité du verrouillage
  @Column({ type: 'timestamp', nullable: true })
  lockedAt: Date; // Date de verrouillage (passage VALIDATED → LOCKED)

  @Column({ type: 'uuid', nullable: true })
  lockedById: string; // User (Admin) qui a verrouillé la facture

  @ManyToOne(() => User, (user) => user.id, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'lockedById' })
  lockedBy: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => InvoiceLine, (invoiceLine) => invoiceLine.invoice, {
    cascade: true,
  })
  lines: InvoiceLine[];
}
