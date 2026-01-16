import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Le refresh token obtenu lors de la connexion',
    example: 'abc123def456...',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
