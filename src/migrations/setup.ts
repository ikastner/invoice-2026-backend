import { DataSource } from 'typeorm';
import { join } from 'path';
import { APP_ENTITIES } from '../app.entities';

/**
 * DataSource pour les migrations TypeORM
 * Utilise les variables d'environnement pour la connexion à la base de données
 * 
 * Variables d'environnement utilisées :
 * - DB_HOST ou DATABASE_HOST : Hôte de la base de données (défaut: localhost)
 * - DB_PORT ou DATABASE_PORT : Port de la base de données (défaut: 3306)
 * - DB_ADMIN_USER ou DATABASE_USER : Utilisateur admin (défaut: root)
 * - DB_PASSWORD ou DATABASE_PASSWORD : Mot de passe (défaut: rootpassword)
 * - DB_DATABASE ou DATABASE_NAME : Nom de la base de données
 */
const AppDataSourceAdmin = new DataSource({
  type: 'mariadb',
  host: process.env.DB_HOST || process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || process.env.DATABASE_PORT || '3306', 10),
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
