import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  type: 'mariadb' as const,
  host: process.env.DB_HOST || process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || process.env.DATABASE_PORT || '3306', 10),
  username: process.env.DB_USERNAME || process.env.DATABASE_USER || 'dev',
  password: process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD || 'devpassword',
  database: process.env.DB_DATABASE || process.env.DATABASE_NAME || 'invoice_dev',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: process.env.NODE_ENV === 'development', // Auto-sync schema in dev only
  logging: process.env.NODE_ENV === 'development',
  charset: 'utf8mb4',
  collation: 'utf8mb4_unicode_ci',
}));
