import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLegalFieldsAndPaymentTermsType1768480000000 implements MigrationInterface {
  name = 'AddLegalFieldsAndPaymentTermsType1768480000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Ajouter les champs pour les mentions légales dans Company
    await queryRunner.query(`
      ALTER TABLE "companies" 
      ADD COLUMN IF NOT EXISTS "legalForm" VARCHAR(50) NULL,
      ADD COLUMN IF NOT EXISTS "shareCapital" DECIMAL(12,2) NULL,
      ADD COLUMN IF NOT EXISTS "rcsCity" VARCHAR(100) NULL
    `);

    // Créer l'enum pour PaymentTermsType
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."clients_paymenttermstype_enum" AS ENUM('days', 'end_of_month');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Ajouter le champ paymentTermsType dans Client
    await queryRunner.query(`
      ALTER TABLE "clients" 
      ADD COLUMN IF NOT EXISTS "paymentTermsType" "public"."clients_paymenttermstype_enum" NOT NULL DEFAULT 'days'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Supprimer le champ paymentTermsType de Client
    await queryRunner.query(`
      ALTER TABLE "clients" DROP COLUMN IF EXISTS "paymentTermsType"
    `);

    // Supprimer l'enum PaymentTermsType
    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."clients_paymenttermstype_enum"
    `);

    // Supprimer les champs des mentions légales de Company
    await queryRunner.query(`
      ALTER TABLE "companies" 
      DROP COLUMN IF EXISTS "legalForm",
      DROP COLUMN IF EXISTS "shareCapital",
      DROP COLUMN IF EXISTS "rcsCity"
    `);
  }
}
