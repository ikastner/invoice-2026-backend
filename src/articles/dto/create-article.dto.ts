import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  Min,
  Max,
  IsEnum,
  Matches,
  IsDecimal,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { VatRate } from '../../entities/article.entity';
import { Transform } from 'class-transformer';

export class CreateArticleDto {
  @ApiProperty({
    description: 'Libellé de l\'article',
    example: 'Consultation heure',
  })
  @IsString()
  @IsNotEmpty()
  label: string;

  @ApiProperty({
    description: 'Description de l\'article (optionnel)',
    example: 'Consultation technique pour projets web',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Prix unitaire HT (positif, 2 décimales max)',
    example: 150.00,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Price must have at most 2 decimal places' })
  @Min(0, { message: 'Price must be positive' })
  @Transform(({ value }) => parseFloat(value))
  unitPriceHT: number;

  @ApiProperty({
    description: 'Unité de mesure (pièce, heure, kg, m², etc.)',
    example: 'heure',
  })
  @IsString()
  @IsNotEmpty()
  unit: string;

  @ApiProperty({
    description: 'Taux TVA applicable',
    enum: VatRate,
    example: VatRate.STANDARD_20,
    default: VatRate.STANDARD_20,
  })
  @IsEnum(VatRate, {
    message: 'VAT rate must be one of: 0%, 2.1%, 5.5%, 10%, 20%',
  })
  vatRate: VatRate;

  @ApiProperty({
    description: 'Code comptable (optionnel)',
    example: '706000',
    required: false,
  })
  @IsString()
  @IsOptional()
  accountingCode?: string;

  @ApiProperty({
    description: 'ID du compte client (Account)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  accountId: string;
}
