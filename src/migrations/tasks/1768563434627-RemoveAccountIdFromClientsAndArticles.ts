import { MigrationInterface, QueryRunner, TableForeignKey } from 'typeorm';

export class RemoveAccountIdFromClientsAndArticles1768563434627 implements MigrationInterface {
  name = 'RemoveAccountIdFromClientsAndArticles1768563434627';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Vérifier si la colonne accountId existe dans clients
    const clientsColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'clients' 
      AND COLUMN_NAME = 'accountId'
    `);

    if (clientsColumns.length > 0) {
      // Supprimer la clé étrangère accountId de clients
      const clientsForeignKeys = await queryRunner.query(`
        SELECT CONSTRAINT_NAME 
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'clients' 
        AND COLUMN_NAME = 'accountId'
        AND REFERENCED_TABLE_NAME IS NOT NULL
      `);

      for (const fk of clientsForeignKeys) {
        await queryRunner.query(`
          ALTER TABLE \`clients\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\`
        `);
      }

      // Supprimer la colonne accountId de clients
      await queryRunner.query(`
        ALTER TABLE \`clients\` DROP COLUMN \`accountId\`
      `);
    }

    // Vérifier si la colonne accountId existe dans articles
    const articlesColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'articles' 
      AND COLUMN_NAME = 'accountId'
    `);

    if (articlesColumns.length > 0) {
      // Supprimer la clé étrangère accountId de articles
      const articlesForeignKeys = await queryRunner.query(`
        SELECT CONSTRAINT_NAME 
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'articles' 
        AND COLUMN_NAME = 'accountId'
        AND REFERENCED_TABLE_NAME IS NOT NULL
      `);

      for (const fk of articlesForeignKeys) {
        await queryRunner.query(`
          ALTER TABLE \`articles\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\`
        `);
      }

      // Supprimer la colonne accountId de articles
      await queryRunner.query(`
        ALTER TABLE \`articles\` DROP COLUMN \`accountId\`
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Vérifier si la colonne accountId n'existe pas dans clients
    const clientsColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'clients' 
      AND COLUMN_NAME = 'accountId'
    `);

    if (clientsColumns.length === 0) {
      // Ajouter la colonne accountId à clients
      await queryRunner.query(`
        ALTER TABLE \`clients\` 
        ADD COLUMN \`accountId\` VARCHAR(36) NOT NULL
      `);

      // Remplir accountId avec le premier compte de chaque company
      // Cette requête nécessite que chaque company ait au moins un compte
      await queryRunner.query(`
        UPDATE \`clients\` c
        INNER JOIN (
          SELECT a.id, a.companyId
          FROM \`accounts\` a
          INNER JOIN (
            SELECT companyId, MIN(id) as firstAccountId
            FROM \`accounts\`
            GROUP BY companyId
          ) first ON a.companyId = first.companyId AND a.id = first.firstAccountId
        ) defaultAccount ON c.companyId = defaultAccount.companyId
        SET c.accountId = defaultAccount.id
      `);

      // Ajouter la clé étrangère
      await queryRunner.createForeignKey(
        'clients',
        new TableForeignKey({
          columnNames: ['accountId'],
          referencedColumnNames: ['id'],
          referencedTableName: 'accounts',
          onDelete: 'CASCADE',
        }),
      );
    }

    // Même chose pour articles
    const articlesColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'articles' 
      AND COLUMN_NAME = 'accountId'
    `);

    if (articlesColumns.length === 0) {
      await queryRunner.query(`
        ALTER TABLE \`articles\` 
        ADD COLUMN \`accountId\` VARCHAR(36) NOT NULL
      `);

      await queryRunner.query(`
        UPDATE \`articles\` a
        INNER JOIN (
          SELECT acc.id, acc.companyId
          FROM \`accounts\` acc
          INNER JOIN (
            SELECT companyId, MIN(id) as firstAccountId
            FROM \`accounts\`
            GROUP BY companyId
          ) first ON acc.companyId = first.companyId AND acc.id = first.firstAccountId
        ) defaultAccount ON a.companyId = defaultAccount.companyId
        SET a.accountId = defaultAccount.id
      `);

      await queryRunner.createForeignKey(
        'articles',
        new TableForeignKey({
          columnNames: ['accountId'],
          referencedColumnNames: ['id'],
          referencedTableName: 'accounts',
          onDelete: 'CASCADE',
        }),
      );
    }
  }
}
