import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentStatus } from '../../entities/invoice.entity';

export class UpdatePaymentStatusDto {
  @ApiProperty({
    description: 'Statut de paiement de la facture',
    enum: PaymentStatus,
    example: PaymentStatus.PAID,
  })
  @IsEnum(PaymentStatus, {
    message: 'Payment status must be one of: unpaid, partially_paid, paid',
  })
  @IsNotEmpty()
  paymentStatus: PaymentStatus;
}
