import { DataSource } from 'typeorm';
import { join } from 'path';
import { APP_ENTITIES } from '../app.entities';

const AppDataSourceAdmin = new DataSource({
  type: 'mariadb',
  host: process.env.DB_HOST || process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || process.env.DATABASE_PORT || '3309', 10),
  username: process.env.DB_ADMIN_USER || process.env.DATABASE_USER || 'root',
  password: process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD || 'rootpassword',
  database: process.env.DB_DATABASE || process.env.DATABASE_NAME || 'invoice_db',
  entities: APP_ENTITIES,
  synchronize: false, // Désactivé pour utiliser les migrations
  migrations: [join(__dirname, 'tasks', '*.{ts,js}')],
  migrationsTableName: 'migrations',
  migrationsRun: false,
  extra: {
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  },
});

export default AppDataSourceAdmin;
