import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { User } from './user.entity';
import { Account } from './account.entity';

export enum CompanyStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  INACTIVE = 'inactive',
}

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  tagline: string; // Slogan/description courte (ex: "Solutions Digitales Avancées")

  @Column({ type: 'varchar', length: 14, unique: true, nullable: true })
  siret: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  vatNumber: string; // Numéro de TVA intracommunautaire (ex: FR12345678901)

  @Column({ type: 'varchar', length: 50, nullable: true })
  legalForm: string; // Forme juridique (SAS, SARL, EURL, SA, etc.)

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  shareCapital: number; // Capital social en euros

  @Column({ type: 'varchar', length: 100, nullable: true })
  rcsCity: string; // Ville du RCS (ex: "Paris", "Lyon")

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  postalCode: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  country: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  logoPath: string; // Chemin vers le logo de l'entreprise

  @Column({
    type: 'enum',
    enum: CompanyStatus,
    default: CompanyStatus.ACTIVE,
  })
  status: CompanyStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Relations
  @OneToMany(() => User, (user) => user.company)
  users: User[];

  @OneToMany(() => Account, (account) => account.company)
  accounts: Account[];
}
