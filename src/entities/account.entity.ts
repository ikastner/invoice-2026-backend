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

@Entity('accounts')
export class Account {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'boolean', default: false })
  isDefault: boolean; // Account principal par défaut

  @Column({ type: 'uuid' })
  companyId: string;

  @ManyToOne(() => Company, (company) => company.accounts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company: Company;

  // Personnalisation des factures
  @Column({ type: 'varchar', length: 500, nullable: true })
  logoPath: string; // Chemin du logo (format : /uploads/logos/{accountId}.{ext})

  @Column({ type: 'text', nullable: true })
  headerText: string; // Mentions légales en-tête (optionnel)

  @Column({ type: 'text', nullable: true })
  footerText: string; // Mentions légales pied de page (optionnel)

  // Informations bancaires pour le paiement
  @Column({ type: 'varchar', length: 100, nullable: true })
  bankName: string; // Nom de la banque (ex: BNP Paribas)

  @Column({ type: 'varchar', length: 34, nullable: true })
  iban: string; // IBAN (ex: FR76 3000 4000 1234 5678 9012 34)

  @Column({ type: 'varchar', length: 11, nullable: true })
  bic: string; // BIC/SWIFT (ex: BNPAFRPP)

  // Textes personnalisables
  @Column({ type: 'text', nullable: true })
  paymentTermsText: string; // Conditions de paiement personnalisées

  @Column({ type: 'text', nullable: true })
  penaltyText: string; // Message de pénalités de retard

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
