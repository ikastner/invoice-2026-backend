import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  Matches,
  IsInt,
  Min,
  Max,
  IsEnum,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentTermsType } from '../../entities/client.entity';

export class CreateClientDto {
  @ApiProperty({
    description: 'Nom du client',
    example: 'ACME Corporation',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Adresse (rue)',
    example: '123 Rue de la République',
    required: false,
  })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiProperty({
    description: 'Code postal',
    example: '75001',
    required: false,
  })
  @IsString()
  @IsOptional()
  postalCode?: string;

  @ApiProperty({
    description: 'Ville',
    example: 'Paris',
    required: false,
  })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiProperty({
    description: 'Pays',
    example: 'France',
    required: false,
  })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiProperty({
    description: 'Numéro SIRET (14 chiffres)',
    example: '12345678901234',
    required: false,
  })
  @IsString()
  @IsOptional()
  @Matches(/^\d{14}$/, {
    message: 'SIRET must be exactly 14 digits',
  })
  siret?: string;

  @ApiProperty({
    description: 'Email du client',
    example: 'contact@acme.com',
    required: false,
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({
    description: 'Téléphone du client',
    example: '+33 1 23 45 67 89',
    required: false,
  })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({
    description: 'Délai de paiement en jours',
    example: 30,
    required: false,
    minimum: 0,
    maximum: 365,
  })
  @IsInt()
  @Min(0)
  @Max(365)
  @IsOptional()
  paymentDelay?: number;

  @ApiProperty({
    description: 'Modalités de paiement',
    example: '30 jours net, virement bancaire',
    required: false,
  })
  @IsString()
  @IsOptional()
  paymentTerms?: string;

  @ApiProperty({
    description: 'Type de calcul d\'échéance',
    example: 'days',
    enum: PaymentTermsType,
    default: PaymentTermsType.DAYS,
    required: false,
  })
  @IsEnum(PaymentTermsType)
  @IsOptional()
  paymentTermsType?: PaymentTermsType;
}
