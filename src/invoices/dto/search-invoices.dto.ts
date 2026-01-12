import { IsOptional, IsString, IsEnum, IsDateString, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { InvoiceStatus, PaymentStatus } from '../../entities/invoice.entity';

export class SearchInvoicesDto {
  @ApiProperty({
    description: 'Numéro de facture (recherche partielle)',
    example: 'FAC-2026-001',
    required: false,
  })
  @IsOptional()
  @IsString()
  number?: string;

  @ApiProperty({
    description: 'ID du client pour filtrer',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsOptional()
  @IsString()
  clientId?: string;

  @ApiProperty({
    description: 'ID du compte client (Account) pour filtrer',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsOptional()
  @IsString()
  accountId?: string;

  @ApiProperty({
    description: 'Statut de la facture pour filtrer',
    enum: InvoiceStatus,
    example: InvoiceStatus.PUBLISHED,
    required: false,
  })
  @IsOptional()
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @ApiProperty({
    description: 'Statut de paiement pour filtrer',
    enum: PaymentStatus,
    example: PaymentStatus.PAID,
    required: false,
  })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @ApiProperty({
    description: 'Date de création - Début (format YYYY-MM-DD)',
    example: '2026-01-01',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiProperty({
    description: 'Date de création - Fin (format YYYY-MM-DD)',
    example: '2026-12-31',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiProperty({
    description: 'Montant TTC minimum (filtrage)',
    example: 100.0,
    required: false,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Amount must have at most 2 decimal places' })
  @Min(0, { message: 'Amount must be positive or zero' })
  amountMin?: number;

  @ApiProperty({
    description: 'Montant TTC maximum (filtrage)',
    example: 5000.0,
    required: false,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Amount must have at most 2 decimal places' })
  @Min(0, { message: 'Amount must be positive or zero' })
  amountMax?: number;
}
