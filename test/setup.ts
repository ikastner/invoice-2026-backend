import { APP_ENTITIES } from '../src/app.entities';
import { DataSource } from 'typeorm';

// Configuration des variables d'environnement pour les tests
// Utiliser localhost car les tests s'exécutent en dehors de Docker
// Le port 3309 est mappé depuis docker-compose.dev.yml (3309:3306)
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_PORT || '3309';
process.env.DB_USERNAME = 'api-test';
process.env.DB_PASSWORD = 'testpassword';
process.env.DB_DATABASE = 'invoice_db_test';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing';

const DB_NAME = process.env.DB_DATABASE;

// DataSource pour se connecter en tant que root SANS spécifier de base de données
const RootDataSource = new DataSource({
  type: 'mariadb',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '3309', 10),
  username: 'root',
  password: 'rootpassword',
  // Pas de database ici - on se connecte au serveur directement
});

// DataSource pour se connecter à la base de données de test
const TestDbDataSource = new DataSource({
  type: 'mariadb',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '3309', 10),
  username: 'root',
  password: 'rootpassword',
  database: DB_NAME,
  entities: APP_ENTITIES,
});

// Variable pour tracker si le setup a déjà été exécuté
let setupCompleted = false;

module.exports = async () => {
  // Éviter de réexécuter le setup si déjà fait
  if (setupCompleted) {
    return;
  }

  try {
    console.log('🔧 Configuration de la base de données de test...');

    // 1. Connexion au serveur MariaDB en tant que root (sans DB spécifique)
    const rootConnection = await RootDataSource.initialize();

    // 2. Supprimer et recréer la base de données de test
    await rootConnection.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
    await rootConnection.query(
      `CREATE DATABASE \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    console.log(`✅ Base de données '${DB_NAME}' créée`);

    // 3. Créer l'utilisateur de test avec des privilèges limités
    await rootConnection.query(
      `CREATE USER IF NOT EXISTS '${process.env.DB_USERNAME}'@'%' IDENTIFIED BY '${process.env.DB_PASSWORD}'`,
    );
    await rootConnection.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON \`${DB_NAME}\`.* TO '${process.env.DB_USERNAME}'@'%'`,
    );
    await rootConnection.query(`FLUSH PRIVILEGES`);
    console.log('✅ Utilisateur de test créé avec les privilèges appropriés');

    // Fermer la connexion root initiale
    await rootConnection.destroy();

    // 4. Se connecter à la nouvelle base de données et synchroniser le schéma
    const testDbConnection = await TestDbDataSource.initialize();
    // Utiliser dropSchema: true pour supprimer toutes les tables avant de les recréer
    await testDbConnection.synchronize(true);
    console.log('✅ Schéma de base de données synchronisé');

    // Fermer la connexion
    await testDbConnection.destroy();

    console.log('✅ Base de données de test prête !');
    setupCompleted = true;
  } catch (error) {
    console.error(
      '❌ Erreur lors de la configuration de la base de données de test:',
      error,
    );
    throw error;
  }
};
