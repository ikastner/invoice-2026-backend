import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from "typeorm";

export class InitialSchema1768310675791 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Table companies (pas de dépendances)
        await queryRunner.createTable(
            new Table({
                name: "companies",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "name",
                        type: "varchar",
                        length: "255",
                    },
                    {
                        name: "tagline",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "siret",
                        type: "varchar",
                        length: "14",
                        isUnique: true,
                        isNullable: true,
                    },
                    {
                        name: "vatNumber",
                        type: "varchar",
                        length: "20",
                        isNullable: true,
                    },
                    {
                        name: "address",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "postalCode",
                        type: "varchar",
                        length: "10",
                        isNullable: true,
                    },
                    {
                        name: "city",
                        type: "varchar",
                        length: "100",
                        isNullable: true,
                    },
                    {
                        name: "country",
                        type: "varchar",
                        length: "100",
                        isNullable: true,
                    },
                    {
                        name: "email",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "phone",
                        type: "varchar",
                        length: "20",
                        isNullable: true,
                    },
                    {
                        name: "logoPath",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "status",
                        type: "enum",
                        enum: ["active", "suspended", "inactive"],
                        default: "'active'",
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        // 2. Table accounts (dépend de companies)
        await queryRunner.createTable(
            new Table({
                name: "accounts",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "name",
                        type: "varchar",
                        length: "255",
                    },
                    {
                        name: "description",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "isDefault",
                        type: "boolean",
                        default: false,
                    },
                    {
                        name: "companyId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "logoPath",
                        type: "varchar",
                        length: "500",
                        isNullable: true,
                    },
                    {
                        name: "headerText",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "footerText",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "bankName",
                        type: "varchar",
                        length: "100",
                        isNullable: true,
                    },
                    {
                        name: "iban",
                        type: "varchar",
                        length: "34",
                        isNullable: true,
                    },
                    {
                        name: "bic",
                        type: "varchar",
                        length: "11",
                        isNullable: true,
                    },
                    {
                        name: "paymentTermsText",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "penaltyText",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "accounts",
            new TableForeignKey({
                columnNames: ["companyId"],
                referencedColumnNames: ["id"],
                referencedTableName: "companies",
                onDelete: "CASCADE",
            })
        );

        // 3. Table users (dépend de companies)
        await queryRunner.createTable(
            new Table({
                name: "users",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "email",
                        type: "varchar",
                        length: "255",
                        isUnique: true,
                    },
                    {
                        name: "password",
                        type: "varchar",
                        length: "255",
                    },
                    {
                        name: "firstName",
                        type: "varchar",
                        length: "100",
                    },
                    {
                        name: "lastName",
                        type: "varchar",
                        length: "100",
                    },
                    {
                        name: "role",
                        type: "enum",
                        enum: ["admin", "user"],
                        default: "'user'",
                    },
                    {
                        name: "companyId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "isActive",
                        type: "boolean",
                        default: true,
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "lastLoginAt",
                        type: "timestamp",
                        isNullable: true,
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "users",
            new TableForeignKey({
                columnNames: ["companyId"],
                referencedColumnNames: ["id"],
                referencedTableName: "companies",
                onDelete: "CASCADE",
            })
        );

        // 4. Table clients (dépend de companies et accounts)
        await queryRunner.createTable(
            new Table({
                name: "clients",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "name",
                        type: "varchar",
                        length: "255",
                    },
                    {
                        name: "address",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "postalCode",
                        type: "varchar",
                        length: "10",
                        isNullable: true,
                    },
                    {
                        name: "city",
                        type: "varchar",
                        length: "100",
                        isNullable: true,
                    },
                    {
                        name: "country",
                        type: "varchar",
                        length: "100",
                        isNullable: true,
                    },
                    {
                        name: "siret",
                        type: "varchar",
                        length: "14",
                        isNullable: true,
                    },
                    {
                        name: "email",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "phone",
                        type: "varchar",
                        length: "20",
                        isNullable: true,
                    },
                    {
                        name: "paymentDelay",
                        type: "int",
                        isNullable: true,
                    },
                    {
                        name: "paymentTerms",
                        type: "varchar",
                        length: "255",
                        isNullable: true,
                    },
                    {
                        name: "accountId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "companyId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "clients",
            new TableForeignKey({
                columnNames: ["accountId"],
                referencedColumnNames: ["id"],
                referencedTableName: "accounts",
                onDelete: "CASCADE",
            })
        );

        await queryRunner.createForeignKey(
            "clients",
            new TableForeignKey({
                columnNames: ["companyId"],
                referencedColumnNames: ["id"],
                referencedTableName: "companies",
                onDelete: "CASCADE",
            })
        );

        // 5. Table articles (dépend de companies et accounts)
        await queryRunner.createTable(
            new Table({
                name: "articles",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "label",
                        type: "varchar",
                        length: "255",
                    },
                    {
                        name: "description",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "unitPriceHT",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                    },
                    {
                        name: "unit",
                        type: "varchar",
                        length: "50",
                    },
                    {
                        name: "vatRate",
                        type: "enum",
                        enum: ["0", "2.1", "5.5", "10", "20"],
                        default: "'20'",
                    },
                    {
                        name: "accountingCode",
                        type: "varchar",
                        length: "50",
                        isNullable: true,
                    },
                    {
                        name: "accountId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "companyId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "articles",
            new TableForeignKey({
                columnNames: ["accountId"],
                referencedColumnNames: ["id"],
                referencedTableName: "accounts",
                onDelete: "CASCADE",
            })
        );

        await queryRunner.createForeignKey(
            "articles",
            new TableForeignKey({
                columnNames: ["companyId"],
                referencedColumnNames: ["id"],
                referencedTableName: "companies",
                onDelete: "CASCADE",
            })
        );

        // 6. Table invoices (dépend de companies, accounts, clients, users)
        await queryRunner.createTable(
            new Table({
                name: "invoices",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "number",
                        type: "varchar",
                        length: "50",
                        isNullable: true,
                    },
                    {
                        name: "status",
                        type: "enum",
                        enum: ["draft", "validated", "locked", "published"],
                        default: "'draft'",
                    },
                    {
                        name: "issueDate",
                        type: "date",
                    },
                    {
                        name: "dueDate",
                        type: "date",
                        isNullable: true,
                    },
                    {
                        name: "totalHT",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                        default: 0,
                    },
                    {
                        name: "totalTVA",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                        default: 0,
                    },
                    {
                        name: "totalTTC",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                        default: 0,
                    },
                    {
                        name: "notes",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "accountId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "clientId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "companyId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "createdById",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "publishedAt",
                        type: "timestamp",
                        isNullable: true,
                    },
                    {
                        name: "publishedById",
                        type: "varchar",
                        length: "36",
                        isNullable: true,
                    },
                    {
                        name: "pdfPath",
                        type: "varchar",
                        length: "500",
                        isNullable: true,
                    },
                    {
                        name: "paymentStatus",
                        type: "enum",
                        enum: ["unpaid", "partially_paid", "paid"],
                        default: "'unpaid'",
                        isNullable: true,
                    },
                    {
                        name: "validatedAt",
                        type: "timestamp",
                        isNullable: true,
                    },
                    {
                        name: "validatedById",
                        type: "varchar",
                        length: "36",
                        isNullable: true,
                    },
                    {
                        name: "lockedAt",
                        type: "timestamp",
                        isNullable: true,
                    },
                    {
                        name: "lockedById",
                        type: "varchar",
                        length: "36",
                        isNullable: true,
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["accountId"],
                referencedColumnNames: ["id"],
                referencedTableName: "accounts",
                onDelete: "RESTRICT",
            })
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["clientId"],
                referencedColumnNames: ["id"],
                referencedTableName: "clients",
                onDelete: "RESTRICT",
            })
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["companyId"],
                referencedColumnNames: ["id"],
                referencedTableName: "companies",
                onDelete: "CASCADE",
            })
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["createdById"],
                referencedColumnNames: ["id"],
                referencedTableName: "users",
                onDelete: "RESTRICT",
            })
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["publishedById"],
                referencedColumnNames: ["id"],
                referencedTableName: "users",
                onDelete: "SET NULL",
            })
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["validatedById"],
                referencedColumnNames: ["id"],
                referencedTableName: "users",
                onDelete: "SET NULL",
            })
        );

        await queryRunner.createForeignKey(
            "invoices",
            new TableForeignKey({
                columnNames: ["lockedById"],
                referencedColumnNames: ["id"],
                referencedTableName: "users",
                onDelete: "SET NULL",
            })
        );

        // Index unique pour accountId + number
        await queryRunner.createIndex(
            "invoices",
            new TableIndex({
                name: "IDX_invoice_account_number",
                columnNames: ["accountId", "number"],
                isUnique: true,
                where: "number IS NOT NULL",
            })
        );

        // 7. Table invoice_lines (dépend de invoices, articles)
        await queryRunner.createTable(
            new Table({
                name: "invoice_lines",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "label",
                        type: "varchar",
                        length: "255",
                    },
                    {
                        name: "description",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "quantity",
                        type: "decimal",
                        precision: 10,
                        scale: 3,
                    },
                    {
                        name: "unit",
                        type: "varchar",
                        length: "50",
                    },
                    {
                        name: "unitPriceHT",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                    },
                    {
                        name: "vatRate",
                        type: "enum",
                        enum: ["0", "2.1", "5.5", "10", "20"],
                        default: "'20'",
                    },
                    {
                        name: "amountHT",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                    },
                    {
                        name: "amountTVA",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                    },
                    {
                        name: "amountTTC",
                        type: "decimal",
                        precision: 10,
                        scale: 2,
                    },
                    {
                        name: "lineOrder",
                        type: "int",
                    },
                    {
                        name: "invoiceId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "articleId",
                        type: "varchar",
                        length: "36",
                        isNullable: true,
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "invoice_lines",
            new TableForeignKey({
                columnNames: ["invoiceId"],
                referencedColumnNames: ["id"],
                referencedTableName: "invoices",
                onDelete: "CASCADE",
            })
        );

        await queryRunner.createForeignKey(
            "invoice_lines",
            new TableForeignKey({
                columnNames: ["articleId"],
                referencedColumnNames: ["id"],
                referencedTableName: "articles",
                onDelete: "SET NULL",
            })
        );

        // 8. Table invoice_sequences (dépend de accounts)
        await queryRunner.createTable(
            new Table({
                name: "invoice_sequences",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "accountId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "year",
                        type: "int",
                    },
                    {
                        name: "currentNumber",
                        type: "int",
                        default: 0,
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "invoice_sequences",
            new TableForeignKey({
                columnNames: ["accountId"],
                referencedColumnNames: ["id"],
                referencedTableName: "accounts",
                onDelete: "CASCADE",
            })
        );

        // Index unique pour accountId + year
        await queryRunner.createIndex(
            "invoice_sequences",
            new TableIndex({
                name: "IDX_invoice_sequences_account_year",
                columnNames: ["accountId", "year"],
                isUnique: true,
            })
        );

        // 9. Table ereporting_logs (dépend de invoices, companies)
        await queryRunner.createTable(
            new Table({
                name: "ereporting_logs",
                columns: [
                    {
                        name: "id",
                        type: "varchar",
                        length: "36",
                        isPrimary: true,
                    },
                    {
                        name: "invoiceId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "companyId",
                        type: "varchar",
                        length: "36",
                    },
                    {
                        name: "status",
                        type: "enum",
                        enum: ["pending", "declared", "failed"],
                        default: "'declared'",
                    },
                    {
                        name: "declaredAt",
                        type: "timestamp",
                    },
                    {
                        name: "declarationId",
                        type: "varchar",
                        length: "100",
                        isNullable: true,
                    },
                    {
                        name: "metadata",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "errorMessage",
                        type: "text",
                        isNullable: true,
                    },
                    {
                        name: "createdAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                    },
                    {
                        name: "updatedAt",
                        type: "datetime",
                        default: "CURRENT_TIMESTAMP",
                        onUpdate: "CURRENT_TIMESTAMP",
                    },
                ],
            }),
            true
        );

        await queryRunner.createForeignKey(
            "ereporting_logs",
            new TableForeignKey({
                columnNames: ["invoiceId"],
                referencedColumnNames: ["id"],
                referencedTableName: "invoices",
                onDelete: "CASCADE",
            })
        );

        await queryRunner.createForeignKey(
            "ereporting_logs",
            new TableForeignKey({
                columnNames: ["companyId"],
                referencedColumnNames: ["id"],
                referencedTableName: "companies",
                onDelete: "CASCADE",
            })
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Supprimer les tables dans l'ordre inverse
        await queryRunner.dropTable("ereporting_logs", true);
        await queryRunner.dropTable("invoice_sequences", true);
        await queryRunner.dropTable("invoice_lines", true);
        await queryRunner.dropTable("invoices", true);
        await queryRunner.dropTable("articles", true);
        await queryRunner.dropTable("clients", true);
        await queryRunner.dropTable("users", true);
        await queryRunner.dropTable("accounts", true);
        await queryRunner.dropTable("companies", true);
    }

}
