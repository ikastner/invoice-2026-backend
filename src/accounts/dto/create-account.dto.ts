import { IsString, IsNotEmpty, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateAccountDto {
  @ApiProperty({
    description: 'Nom du compte client',
    example: 'Filiale Paris',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Description du compte client (optionnel)',
    example: 'Compte principal pour la filiale parisienne',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Définir ce compte comme compte par défaut',
    example: true,
    default: false,
    required: false,
  })
  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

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

  // Textes personnalisables pour les factures
  @ApiProperty({
    description: 'Texte d\'en-tête personnalisé pour les factures',
    example: 'Merci de votre confiance',
    required: false,
  })
  @IsString()
  @IsOptional()
  headerText?: string;

  @ApiProperty({
    description: 'Texte de pied de page personnalisé pour les factures (mentions légales)',
    example: 'TVA non applicable, art. 293 B du CGI',
    required: false,
  })
  @IsString()
  @IsOptional()
  footerText?: string;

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
