import { ApiProperty } from '@nestjs/swagger';
import { Invoice } from '../../entities/invoice.entity';
import { EReportingLog } from '../../entities/ereporting-log.entity';

/**
 * DTO de réponse enrichi pour les détails d'une facture
 * Inclut la facture complète avec ses relations et l'historique e-reporting
 */
export class InvoiceDetailResponseDto {
  @ApiProperty({
    description: 'Facture complète avec toutes ses relations',
    type: Invoice,
  })
  invoice: Invoice;

  @ApiProperty({
    description: 'Historique complet des déclarations e-reporting pour cette facture',
    type: [EReportingLog],
    required: false,
  })
  eReportingHistory?: EReportingLog[];

  @ApiProperty({
    description: 'Historique des changements de statut de la facture',
    example: [
      {
        status: 'draft',
        changedAt: '2026-01-12T10:00:00.000Z',
        changedBy: { id: 'uuid', firstName: 'John', lastName: 'Doe' },
      },
      {
        status: 'validated',
        changedAt: '2026-01-12T10:30:00.000Z',
        changedBy: { id: 'uuid', firstName: 'Jane', lastName: 'Smith' },
      },
    ],
    required: false,
  })
  statusHistory?: Array<{
    status: string;
    changedAt: Date;
    changedBy?: { id: string; firstName: string; lastName: string };
  }>;
}
