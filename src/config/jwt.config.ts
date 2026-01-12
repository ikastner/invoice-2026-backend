import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production-min-32-chars',
  expiresIn: process.env.JWT_EXPIRATION || '24h',
}));
