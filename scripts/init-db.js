const mariadb = require('mariadb');

/**
 * Script d'initialisation de la base de données
 * Crée la base de données si elle n'existe pas
 * 
 * Variables d'environnement :
 * - DB_HOST : Hôte de la base de données (défaut: dbms)
 * - DB_PORT : Port de la base de données (défaut: 3306)
 * - DB_ADMIN_USER : Utilisateur admin (défaut: root)
 * - DB_PASSWORD : Mot de passe admin (défaut: rootpassword)
 * - DB_DATABASE : Nom de la base de données à créer (défaut: invoice_db)
 */
async function initDatabase() {
  let connection;
  try {
    connection = await mariadb.createConnection({
      host: process.env.DB_HOST || process.env.DATABASE_HOST || 'dbms',
      port: parseInt(process.env.DB_PORT || process.env.DATABASE_PORT || '3306', 10),
      user: process.env.DB_ADMIN_USER || process.env.DATABASE_USER || 'root',
      password: process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD || 'rootpassword',
    });

    const dbName = process.env.DB_DATABASE || process.env.DATABASE_NAME || 'invoice_db';
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`✅ Database ${dbName} created or already exists`);
  } catch (error) {
    console.error('❌ Error creating database:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Retry logic pour attendre que MariaDB soit prêt
async function retryInit(maxRetries = 30, delay = 2000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      await initDatabase();
      return;
    } catch (error) {
      if (i < maxRetries - 1) {
        console.log(`⏳ Waiting for MariaDB... (${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        console.error('❌ Failed to create database after retries');
        process.exit(1);
      }
    }
  }
}

retryInit();
