import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaxAdvanceBookingDaysToTours1700000000001 implements MigrationInterface {
  name = 'AddMaxAdvanceBookingDaysToTours1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`tours\`
      ADD COLUMN \`max_advance_booking_days\` INT UNSIGNED NULL DEFAULT NULL
      AFTER \`duration_days\`,
      ADD CONSTRAINT \`chk_tours_max_advance_booking_days\`
      CHECK (\`max_advance_booking_days\` IS NULL OR \`max_advance_booking_days\` >= 1)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`tours\`
      DROP CONSTRAINT \`chk_tours_max_advance_booking_days\`,
      DROP COLUMN \`max_advance_booking_days\`
    `);
  }
}
