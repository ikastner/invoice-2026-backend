import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength, IsEmail, IsNumber, Min } from 'class-validator';

export class UpdateCompanyDto {
  @ApiProperty({ description: 'Nom de l\'entreprise', example: 'TechSolutions SARL', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @ApiProperty({ description: 'Slogan ou description courte', example: 'Solutions Digitales Avancées', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  tagline?: string;

  @ApiProperty({ description: 'Numéro SIRET (14 chiffres)', example: '80293819200012', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(14)
  siret?: string;

  @ApiProperty({ description: 'Numéro de TVA intracommunautaire', example: 'FR12345678901', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  vatNumber?: string;

  @ApiProperty({ description: 'Forme juridique', example: 'SAS', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  legalForm?: string;

  @ApiProperty({ description: 'Capital social en euros', example: 10000, required: false })
  @IsNumber()
  @IsOptional()
  @Min(0)
  shareCapital?: number;

  @ApiProperty({ description: 'Ville du RCS', example: 'Paris', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  rcsCity?: string;

  @ApiProperty({ description: 'Adresse', example: '123 Avenue de l\'Innovation', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  address?: string;

  @ApiProperty({ description: 'Code postal', example: '75011', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(10)
  postalCode?: string;

  @ApiProperty({ description: 'Ville', example: 'Paris', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  city?: string;

  @ApiProperty({ description: 'Pays', example: 'France', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  country?: string;

  @ApiProperty({ description: 'Email de contact', example: 'contact@techsolutions.fr', required: false })
  @IsEmail()
  @IsOptional()
  @MaxLength(255)
  email?: string;

  @ApiProperty({ description: 'Téléphone', example: '+33 1 23 45 67 89', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone?: string;
}
