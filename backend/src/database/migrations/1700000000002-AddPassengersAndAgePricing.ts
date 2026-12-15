import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPassengersAndAgePricing1700000000002 implements MigrationInterface {
  name = 'AddPassengersAndAgePricing1700000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`tour_schedules\`
      ADD COLUMN \`child_price\` DECIMAL(12,2) NULL DEFAULT NULL AFTER \`price\`,
      ADD COLUMN \`infant_price\` DECIMAL(12,2) NULL DEFAULT NULL AFTER \`child_price\`,
      ADD CONSTRAINT \`chk_tour_schedules_child_price\` CHECK (\`child_price\` IS NULL OR \`child_price\` >= 0),
      ADD CONSTRAINT \`chk_tour_schedules_infant_price\` CHECK (\`infant_price\` IS NULL OR \`infant_price\` >= 0)
    `);

    await queryRunner.query(`
      CREATE TABLE \`booking_passengers\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`booking_id\` BIGINT UNSIGNED NOT NULL,
        \`full_name\` VARCHAR(150) NOT NULL,
        \`date_of_birth\` DATE NULL,
        \`id_number\` VARCHAR(50) NULL,
        \`passenger_type\` ENUM('ADULT', 'CHILD', 'INFANT') NOT NULL DEFAULT 'ADULT',
        \`unit_price\` DECIMAL(12,2) NOT NULL,
        \`special_note\` VARCHAR(255) NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`idx_booking_passengers_booking_id\` (\`booking_id\`),
        CONSTRAINT \`chk_booking_passengers_unit_price\` CHECK (\`unit_price\` >= 0),
        CONSTRAINT \`fk_booking_passengers_booking\` FOREIGN KEY (\`booking_id\`) REFERENCES \`bookings\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`booking_passengers\``);
    await queryRunner.query(`
      ALTER TABLE \`tour_schedules\`
      DROP CONSTRAINT \`chk_tour_schedules_infant_price\`,
      DROP CONSTRAINT \`chk_tour_schedules_child_price\`,
      DROP COLUMN \`infant_price\`,
      DROP COLUMN \`child_price\`
    `);
  }
}
