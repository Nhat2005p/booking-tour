import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTourServicesAndNotifications1700000000003 implements MigrationInterface {
  name = 'AddTourServicesAndNotifications1700000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`tours\`
      ADD COLUMN \`included_services\` TEXT NULL DEFAULT NULL AFTER \`itinerary\`,
      ADD COLUMN \`excluded_services\` TEXT NULL DEFAULT NULL AFTER \`included_services\`
    `);

    await queryRunner.query(`
      CREATE TABLE \`notifications\` (
        \`id\` VARCHAR(36) NOT NULL,
        \`user_id\` BIGINT UNSIGNED NOT NULL,
        \`type\` VARCHAR(64) NOT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`message\` TEXT NOT NULL,
        \`booking_id\` BIGINT UNSIGNED NULL DEFAULT NULL,
        \`booking_code\` VARCHAR(64) NULL DEFAULT NULL,
        \`schedule_id\` BIGINT UNSIGNED NULL DEFAULT NULL,
        \`is_read\` TINYINT(1) NOT NULL DEFAULT 0,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`idx_notifications_user_created\` (\`user_id\`, \`created_at\`),
        INDEX \`idx_notifications_user_read\` (\`user_id\`, \`is_read\`),
        CONSTRAINT \`fk_notifications_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`notifications\``);
    await queryRunner.query(`
      ALTER TABLE \`tours\`
      DROP COLUMN \`excluded_services\`,
      DROP COLUMN \`included_services\`
    `);
  }
}

