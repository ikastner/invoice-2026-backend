import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1768319575385 implements MigrationInterface {
    name = 'Migration1768319575385'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`test\` (\`id\` uuid NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE \`test\``);
    }
}
