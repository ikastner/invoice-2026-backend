import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  Min,
  IsEnum,
  IsUUID,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { VatRate } from '../../entities/article.entity';

export class CreateInvoiceLineDto {
  @ApiProperty({
    description: 'Libellé de la ligne',
    example: 'Consultation technique',
  })
  @IsString()
  @IsNotEmpty()
  label: string;

  @ApiProperty({
    description: 'Description de la ligne (optionnel)',
    example: 'Développement de fonctionnalités web',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Quantité',
    example: 2,
    minimum: 0.001,
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Quantity must have at most 3 decimal places' })
  @Min(0.001, { message: 'Quantity must be greater than 0' })
  quantity: number;

  @ApiProperty({
    description: 'Unité de mesure (pièce, heure, kg, m², etc.)',
    example: 'heure',
  })
  @IsString()
  @IsNotEmpty()
  unit: string;

  @ApiProperty({
    description: 'Prix unitaire HT (positif, 2 décimales max)',
    example: 150.00,
    minimum: 0,
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Price must have at most 2 decimal places' })
  @Min(0, { message: 'Price must be positive' })
  unitPriceHT: number;

  @ApiProperty({
    description: 'Taux TVA applicable',
    enum: VatRate,
    example: VatRate.STANDARD_20,
    default: VatRate.STANDARD_20,
  })
  @Type(() => Number)
  @Transform(({ value }) => {
    // Convertir la valeur en nombre si c'est une string
    const numValue = typeof value === 'string' ? parseFloat(value) : Number(value);
    // Vérifier que c'est une valeur valide de l'enum
    if ([0, 2.1, 5.5, 10, 20].includes(numValue)) {
      return numValue;
    }
    return value;
  })
  @IsEnum(VatRate, {
    message: 'VAT rate must be one of: 0%, 2.1%, 5.5%, 10%, 20%',
  })
  vatRate: VatRate;

  @ApiProperty({
    description: 'ID de l\'article du référentiel (optionnel)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  articleId?: string;
}
