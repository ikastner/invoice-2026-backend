import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateAccountCustomizationDto {
  @ApiProperty({
    description: 'Mentions légales en-tête (optionnel)',
    example: 'SARL Mon Entreprise - Capital social : 10 000 € - RCS Paris B 123 456 789',
    required: false,
  })
  @IsString()
  @IsOptional()
  headerText?: string;

  @ApiProperty({
    description: 'Mentions légales pied de page (optionnel)',
    example: 'TVA non applicable, art. 293 B du CGI - Conditions de paiement : 30 jours net',
    required: false,
  })
  @IsString()
  @IsOptional()
  footerText?: string;

  // Informations bancaires pour le paiement
  @ApiProperty({
    description: 'Nom de la banque',
    example: 'BNP Paribas',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  bankName?: string;

  @ApiProperty({
    description: 'IBAN du compte bancaire',
    example: 'FR76 3000 4000 1234 5678 9012 34',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(34)
  iban?: string;

  @ApiProperty({
    description: 'Code BIC/SWIFT',
    example: 'BNPAFRPP',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(11)
  bic?: string;

  @ApiProperty({
    description: 'Conditions de paiement personnalisées',
    example: 'Paiement à 30 jours fin de mois',
    required: false,
  })
  @IsString()
  @IsOptional()
  paymentTermsText?: string;

  @ApiProperty({
    description: 'Message de pénalités de retard',
    example: 'En cas de retard de paiement, des pénalités de 3 fois le taux d\'intérêt légal seront appliquées.',
    required: false,
  })
  @IsString()
  @IsOptional()
  penaltyText?: string;
}
