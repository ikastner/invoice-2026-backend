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
import { Article, VatRate } from './article.entity';

@Entity('invoice_lines')
export class InvoiceLine {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  label: string; // Libellé de la ligne

  @Column({ type: 'text', nullable: true })
  description: string; // Description (optionnel)

  @Column({ type: 'decimal', precision: 10, scale: 3 })
  quantity: number; // Quantité

  @Column({ type: 'varchar', length: 50 })
  unit: string; // Unité (pièce, heure, kg, m², etc.)

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  unitPriceHT: number; // Prix unitaire HT

  @Column({
    type: 'enum',
    enum: VatRate,
    default: VatRate.STANDARD_20,
  })
  vatRate: VatRate; // Taux TVA

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountHT: number; // Montant HT (calculé : quantity × unitPriceHT)

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountTVA: number; // Montant TVA (calculé : amountHT × vatRate / 100)

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountTTC: number; // Montant TTC (calculé : amountHT + amountTVA)

  @Column({ type: 'int' })
  lineOrder: number; // Ordre d'affichage de la ligne

  @Column({ type: 'uuid' })
  invoiceId: string; // Relation avec Invoice

  @ManyToOne(() => Invoice, (invoice) => invoice.lines, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'invoiceId' })
  invoice: Invoice;

  @Column({ type: 'uuid', nullable: true })
  articleId: string; // Relation avec Article (optionnel - si la ligne vient du référentiel)

  @ManyToOne(() => Article, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'articleId' })
  article: Article;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
