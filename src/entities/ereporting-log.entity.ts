import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Invoice } from './invoice.entity';
import { Company } from './company.entity';

export enum EReportingStatus {
  PENDING = 'pending', // En attente (pour simulation future)
  DECLARED = 'declared', // Déclaré avec succès (simulé)
  FAILED = 'failed', // Échec de déclaration (pour simulation future)
}

@Entity('ereporting_logs')
export class EReportingLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  invoiceId: string; // Relation avec Invoice

  @ManyToOne(() => Invoice, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoiceId' })
  invoice: Invoice;

  @Column({ type: 'uuid' })
  companyId: string; // Relation avec Company (multi-tenant)

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company: Company;

  @Column({
    type: 'enum',
    enum: EReportingStatus,
    default: EReportingStatus.DECLARED,
  })
  status: EReportingStatus; // Statut de la déclaration (DECLARED pour simulation)

  @Column({ type: 'timestamp' })
  declaredAt: Date; // Date de déclaration

  @Column({ type: 'varchar', length: 100, nullable: true })
  declarationId: string; // ID de déclaration (simulé, format: DEC-YYYY-MMDD-HHMMSS-UUID)

  @Column({ type: 'text', nullable: true })
  metadata: string; // Métadonnées JSON (SIRET émetteur, SIRET client, numéro facture, montants, etc.)

  @Column({ type: 'text', nullable: true })
  errorMessage: string; // Message d'erreur en cas d'échec (pour simulation future)

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
