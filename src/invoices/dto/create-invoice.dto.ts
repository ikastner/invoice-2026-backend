import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsUUID,
  IsArray,
  ValidateNested,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { CreateInvoiceLineDto } from './create-invoice-line.dto';

export class CreateInvoiceDto {
  @ApiProperty({
    description: 'Date d\'émission de la facture',
    example: '2026-01-12',
  })
  @IsDateString()
  @IsNotEmpty()
  issueDate: string;

  @ApiProperty({
    description: 'ID du compte client (Account)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  accountId: string;

  @ApiProperty({
    description: 'ID du client',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  clientId: string;

  @ApiProperty({
    description: 'Notes/commentaires (optionnel)',
    example: 'Facture pour projet XYZ',
    required: false,
  })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({
    description: 'Lignes de facture',
    type: [CreateInvoiceLineDto],
    example: [
      {
        label: 'Consultation technique',
        description: 'Développement de fonctionnalités web',
        quantity: 2,
        unit: 'heure',
        unitPriceHT: 150.0,
        vatRate: 20,
      },
    ],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'Invoice must have at least one line' })
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceLineDto)
  lines: CreateInvoiceLineDto[];
}
