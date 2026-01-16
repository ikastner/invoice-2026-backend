import { PartialType } from '@nestjs/swagger';
import { IsOptional, IsArray, ArrayMinSize, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateInvoiceDto } from './create-invoice.dto';
import { CreateInvoiceLineDto } from './create-invoice-line.dto';

export class UpdateInvoiceDto extends PartialType(CreateInvoiceDto) {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'If provided, lines array must have at least one line' })
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceLineDto)
  lines?: CreateInvoiceLineDto[];
}
