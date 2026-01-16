import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLegalFieldsAndPaymentTermsType1768480000000 implements MigrationInterface {
  name = 'AddLegalFieldsAndPaymentTermsType1768480000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Vérifier et ajouter les champs pour les mentions légales dans Company
    // MariaDB ne supporte pas IF NOT EXISTS dans ALTER TABLE, on vérifie d'abord
    const companiesColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'companies' 
      AND COLUMN_NAME IN ('legalForm', 'shareCapital', 'rcsCity')
    `);
    
    const existingColumns = companiesColumns.map((row: any) => row.COLUMN_NAME);
    
    if (!existingColumns.includes('legalForm')) {
      await queryRunner.query(`
        ALTER TABLE \`companies\` 
        ADD COLUMN \`legalForm\` VARCHAR(50) NULL
      `);
    }
    
    if (!existingColumns.includes('shareCapital')) {
      await queryRunner.query(`
        ALTER TABLE \`companies\` 
        ADD COLUMN \`shareCapital\` DECIMAL(12,2) NULL
      `);
    }
    
    if (!existingColumns.includes('rcsCity')) {
      await queryRunner.query(`
        ALTER TABLE \`companies\` 
        ADD COLUMN \`rcsCity\` VARCHAR(100) NULL
      `);
    }

    // Vérifier si la colonne paymentTermsType existe déjà
    const clientsColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'clients' 
      AND COLUMN_NAME = 'paymentTermsType'
    `);
    
    if (clientsColumns.length === 0) {
      // Ajouter le champ paymentTermsType dans Client avec enum MariaDB
      await queryRunner.query(`
        ALTER TABLE \`clients\` 
        ADD COLUMN \`paymentTermsType\` ENUM('days', 'end_of_month') NOT NULL DEFAULT 'days'
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Vérifier et supprimer le champ paymentTermsType de Client
    const clientsColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'clients' 
      AND COLUMN_NAME = 'paymentTermsType'
    `);
    
    if (clientsColumns.length > 0) {
      await queryRunner.query(`
        ALTER TABLE \`clients\` DROP COLUMN \`paymentTermsType\`
      `);
    }

    // Supprimer les champs des mentions légales de Company
    const companiesColumns = await queryRunner.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'companies' 
      AND COLUMN_NAME IN ('legalForm', 'shareCapital', 'rcsCity')
    `);
    
    const existingColumns = companiesColumns.map((row: any) => row.COLUMN_NAME);
    
    if (existingColumns.includes('legalForm')) {
      await queryRunner.query(`ALTER TABLE \`companies\` DROP COLUMN \`legalForm\``);
    }
    if (existingColumns.includes('shareCapital')) {
      await queryRunner.query(`ALTER TABLE \`companies\` DROP COLUMN \`shareCapital\``);
    }
    if (existingColumns.includes('rcsCity')) {
      await queryRunner.query(`ALTER TABLE \`companies\` DROP COLUMN \`rcsCity\``);
    }
  }
}