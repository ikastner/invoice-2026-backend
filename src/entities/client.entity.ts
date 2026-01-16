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

export enum PaymentTermsType {
  DAYS = 'days', // X jours à partir de la date de facture
  END_OF_MONTH = 'end_of_month', // X jours fin de mois
}

@Entity('clients')
export class Client {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string; // Rue

  @Column({ type: 'varchar', length: 10, nullable: true })
  postalCode: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  country: string;

  @Column({ type: 'varchar', length: 14, nullable: true })
  siret: string; // 14 chiffres

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string;

  @Column({ type: 'int', nullable: true })
  paymentDelay: number; // Délai de paiement en jours

  @Column({ type: 'varchar', length: 255, nullable: true })
  paymentTerms: string; // Modalités de paiement (ex: "30 jours net", "Virement bancaire")

  @Column({
    type: 'enum',
    enum: PaymentTermsType,
    default: PaymentTermsType.DAYS,
  })
  paymentTermsType: PaymentTermsType; // Type de calcul d'échéance (jours simples ou fin de mois)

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
