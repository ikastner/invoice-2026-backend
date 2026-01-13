import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1768311484226 implements MigrationInterface {
    name = 'Migration1768311484226'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`users\` (\`id\` uuid NOT NULL, \`email\` varchar(255) NOT NULL, \`password\` varchar(255) NOT NULL, \`firstName\` varchar(100) NOT NULL, \`lastName\` varchar(100) NOT NULL, \`role\` enum ('admin', 'user') NOT NULL DEFAULT 'user', \`companyId\` uuid NOT NULL, \`isActive\` tinyint NOT NULL DEFAULT 1, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`lastLoginAt\` timestamp NULL, UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`companies\` (\`id\` uuid NOT NULL, \`name\` varchar(255) NOT NULL, \`tagline\` varchar(255) NULL, \`siret\` varchar(14) NULL, \`vatNumber\` varchar(20) NULL, \`address\` varchar(255) NULL, \`postalCode\` varchar(10) NULL, \`city\` varchar(100) NULL, \`country\` varchar(100) NULL, \`email\` varchar(255) NULL, \`phone\` varchar(20) NULL, \`logoPath\` varchar(255) NULL, \`status\` enum ('active', 'suspended', 'inactive') NOT NULL DEFAULT 'active', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_73286c3e36f656f037c0a36b32\` (\`siret\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`accounts\` (\`id\` uuid NOT NULL, \`name\` varchar(255) NOT NULL, \`description\` text NULL, \`isDefault\` tinyint NOT NULL DEFAULT 0, \`companyId\` uuid NOT NULL, \`logoPath\` varchar(500) NULL, \`headerText\` text NULL, \`footerText\` text NULL, \`bankName\` varchar(100) NULL, \`iban\` varchar(34) NULL, \`bic\` varchar(11) NULL, \`paymentTermsText\` text NULL, \`penaltyText\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`clients\` (\`id\` uuid NOT NULL, \`name\` varchar(255) NOT NULL, \`address\` varchar(255) NULL, \`postalCode\` varchar(10) NULL, \`city\` varchar(100) NULL, \`country\` varchar(100) NULL, \`siret\` varchar(14) NULL, \`email\` varchar(255) NULL, \`phone\` varchar(20) NULL, \`paymentDelay\` int NULL, \`paymentTerms\` varchar(255) NULL, \`accountId\` uuid NOT NULL, \`companyId\` uuid NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`articles\` (\`id\` uuid NOT NULL, \`label\` varchar(255) NOT NULL, \`description\` text NULL, \`unitPriceHT\` decimal(10,2) NOT NULL, \`unit\` varchar(50) NOT NULL, \`vatRate\` enum ('0', '2.1', '5.5', '10', '20') NOT NULL DEFAULT '20', \`accountingCode\` varchar(50) NULL, \`accountId\` uuid NOT NULL, \`companyId\` uuid NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`invoice_lines\` (\`id\` uuid NOT NULL, \`label\` varchar(255) NOT NULL, \`description\` text NULL, \`quantity\` decimal(10,3) NOT NULL, \`unit\` varchar(50) NOT NULL, \`unitPriceHT\` decimal(10,2) NOT NULL, \`vatRate\` enum ('0', '2.1', '5.5', '10', '20') NOT NULL DEFAULT '20', \`amountHT\` decimal(10,2) NOT NULL, \`amountTVA\` decimal(10,2) NOT NULL, \`amountTTC\` decimal(10,2) NOT NULL, \`lineOrder\` int NOT NULL, \`invoiceId\` uuid NOT NULL, \`articleId\` uuid NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`invoices\` (\`id\` uuid NOT NULL, \`number\` varchar(50) NULL, \`status\` enum ('draft', 'validated', 'locked', 'published') NOT NULL DEFAULT 'draft', \`issueDate\` date NOT NULL, \`dueDate\` date NULL, \`totalHT\` decimal(10,2) NOT NULL DEFAULT '0.00', \`totalTVA\` decimal(10,2) NOT NULL DEFAULT '0.00', \`totalTTC\` decimal(10,2) NOT NULL DEFAULT '0.00', \`notes\` text NULL, \`accountId\` uuid NOT NULL, \`clientId\` uuid NOT NULL, \`companyId\` uuid NOT NULL, \`createdById\` uuid NOT NULL, \`publishedAt\` timestamp NULL, \`publishedById\` uuid NULL, \`pdfPath\` varchar(500) NULL, \`paymentStatus\` enum ('unpaid', 'partially_paid', 'paid') NULL DEFAULT 'unpaid', \`validatedAt\` timestamp NULL, \`validatedById\` uuid NULL, \`lockedAt\` timestamp NULL, \`lockedById\` uuid NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_invoice_account_number\` (\`accountId\`, \`number\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`invoice_sequences\` (\`id\` uuid NOT NULL, \`accountId\` uuid NOT NULL, \`year\` int NOT NULL, \`currentNumber\` int NOT NULL DEFAULT '0', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_d203ce8ee68c65f8d553e96abb\` (\`accountId\`, \`year\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`ereporting_logs\` (\`id\` uuid NOT NULL, \`invoiceId\` uuid NOT NULL, \`companyId\` uuid NOT NULL, \`status\` enum ('pending', 'declared', 'failed') NOT NULL DEFAULT 'declared', \`declaredAt\` timestamp NOT NULL, \`declarationId\` varchar(100) NULL, \`metadata\` text NULL, \`errorMessage\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`users\` ADD CONSTRAINT \`FK_6f9395c9037632a31107c8a9e58\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`accounts\` ADD CONSTRAINT \`FK_099c86e6c8c9b11295c068a1662\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`clients\` ADD CONSTRAINT \`FK_062640bfa37588920ff2ddd8c49\` FOREIGN KEY (\`accountId\`) REFERENCES \`accounts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`clients\` ADD CONSTRAINT \`FK_5016a1ccedbea5f26d46376d6b2\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`articles\` ADD CONSTRAINT \`FK_d06e5e196418698a58fe1c811af\` FOREIGN KEY (\`accountId\`) REFERENCES \`accounts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`articles\` ADD CONSTRAINT \`FK_1ff43127d9379b39a22a5859e6e\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoice_lines\` ADD CONSTRAINT \`FK_9f57f31e620fe759b452feb776e\` FOREIGN KEY (\`invoiceId\`) REFERENCES \`invoices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoice_lines\` ADD CONSTRAINT \`FK_f2567e53fd69ca96b74c1b759e8\` FOREIGN KEY (\`articleId\`) REFERENCES \`articles\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_517b74001b457b209d95e4352e6\` FOREIGN KEY (\`accountId\`) REFERENCES \`accounts\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_d9df936180710f9968da7cf4a51\` FOREIGN KEY (\`clientId\`) REFERENCES \`clients\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_0b793047e7030ef060eaae8438a\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_dc9c84f58ab53b5c844c276e435\` FOREIGN KEY (\`createdById\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_4678fd1c857575af819b6602879\` FOREIGN KEY (\`publishedById\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_50fbbd3d3465b7a5ed02fb1fcbf\` FOREIGN KEY (\`validatedById\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_d3ed7bc65e8711569a035c135bf\` FOREIGN KEY (\`lockedById\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoice_sequences\` ADD CONSTRAINT \`FK_8e98db372b86e5b21f5c490bfa2\` FOREIGN KEY (\`accountId\`) REFERENCES \`accounts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`ereporting_logs\` ADD CONSTRAINT \`FK_35eeaa97b9984ee40e346c1eccf\` FOREIGN KEY (\`invoiceId\`) REFERENCES \`invoices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`ereporting_logs\` ADD CONSTRAINT \`FK_1d64daf53ada10c755882bf2401\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ereporting_logs\` DROP FOREIGN KEY \`FK_1d64daf53ada10c755882bf2401\``);
        await queryRunner.query(`ALTER TABLE \`ereporting_logs\` DROP FOREIGN KEY \`FK_35eeaa97b9984ee40e346c1eccf\``);
        await queryRunner.query(`ALTER TABLE \`invoice_sequences\` DROP FOREIGN KEY \`FK_8e98db372b86e5b21f5c490bfa2\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_d3ed7bc65e8711569a035c135bf\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_50fbbd3d3465b7a5ed02fb1fcbf\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_4678fd1c857575af819b6602879\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_dc9c84f58ab53b5c844c276e435\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_0b793047e7030ef060eaae8438a\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_d9df936180710f9968da7cf4a51\``);
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_517b74001b457b209d95e4352e6\``);
        await queryRunner.query(`ALTER TABLE \`invoice_lines\` DROP FOREIGN KEY \`FK_f2567e53fd69ca96b74c1b759e8\``);
        await queryRunner.query(`ALTER TABLE \`invoice_lines\` DROP FOREIGN KEY \`FK_9f57f31e620fe759b452feb776e\``);
        await queryRunner.query(`ALTER TABLE \`articles\` DROP FOREIGN KEY \`FK_1ff43127d9379b39a22a5859e6e\``);
        await queryRunner.query(`ALTER TABLE \`articles\` DROP FOREIGN KEY \`FK_d06e5e196418698a58fe1c811af\``);
        await queryRunner.query(`ALTER TABLE \`clients\` DROP FOREIGN KEY \`FK_5016a1ccedbea5f26d46376d6b2\``);
        await queryRunner.query(`ALTER TABLE \`clients\` DROP FOREIGN KEY \`FK_062640bfa37588920ff2ddd8c49\``);
        await queryRunner.query(`ALTER TABLE \`accounts\` DROP FOREIGN KEY \`FK_099c86e6c8c9b11295c068a1662\``);
        await queryRunner.query(`ALTER TABLE \`users\` DROP FOREIGN KEY \`FK_6f9395c9037632a31107c8a9e58\``);
        await queryRunner.query(`DROP TABLE \`ereporting_logs\``);
        await queryRunner.query(`DROP INDEX \`IDX_d203ce8ee68c65f8d553e96abb\` ON \`invoice_sequences\``);
        await queryRunner.query(`DROP TABLE \`invoice_sequences\``);
        await queryRunner.query(`DROP INDEX \`IDX_invoice_account_number\` ON \`invoices\``);
        await queryRunner.query(`DROP TABLE \`invoices\``);
        await queryRunner.query(`DROP TABLE \`invoice_lines\``);
        await queryRunner.query(`DROP TABLE \`articles\``);
        await queryRunner.query(`DROP TABLE \`clients\``);
        await queryRunner.query(`DROP TABLE \`accounts\``);
        await queryRunner.query(`DROP INDEX \`IDX_73286c3e36f656f037c0a36b32\` ON \`companies\``);
        await queryRunner.query(`DROP TABLE \`companies\``);
        await queryRunner.query(`DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``);
        await queryRunner.query(`DROP TABLE \`users\``);
    }

}
