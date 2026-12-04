import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. users
    await queryRunner.query(`
      CREATE TABLE \`users\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`email\` VARCHAR(255) NOT NULL,
        \`password_hash\` VARCHAR(255) NOT NULL,
        \`full_name\` VARCHAR(150) NOT NULL,
        \`phone\` VARCHAR(20) NULL,
        \`role\` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
        \`status\` ENUM('INACTIVE', 'ACTIVE', 'LOCKED') NOT NULL DEFAULT 'INACTIVE',
        \`activation_token_hash\` VARCHAR(255) NULL,
        \`activation_token_expires_at\` DATETIME NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_users_email\` (\`email\`),
        INDEX \`idx_users_role\` (\`role\`),
        INDEX \`idx_users_status\` (\`status\`),
        INDEX \`idx_users_activation_token_hash\` (\`activation_token_hash\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. refresh_tokens
    await queryRunner.query(`
      CREATE TABLE \`refresh_tokens\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`user_id\` BIGINT UNSIGNED NOT NULL,
        \`token_hash\` VARCHAR(255) NOT NULL,
        \`expires_at\` DATETIME NOT NULL,
        \`revoked_at\` DATETIME NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_refresh_tokens_token_hash\` (\`token_hash\`),
        INDEX \`idx_refresh_tokens_user_id\` (\`user_id\`),
        INDEX \`idx_refresh_tokens_expires_at\` (\`expires_at\`),
        CONSTRAINT \`fk_refresh_tokens_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 3. categories
    await queryRunner.query(`
      CREATE TABLE \`categories\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`name\` VARCHAR(120) NOT NULL,
        \`slug\` VARCHAR(140) NOT NULL,
        \`description\` TEXT NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_categories_name\` (\`name\`),
        UNIQUE INDEX \`idx_categories_slug\` (\`slug\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 4. tours
    await queryRunner.query(`
      CREATE TABLE \`tours\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`category_id\` BIGINT UNSIGNED NOT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`slug\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NOT NULL,
        \`itinerary\` TEXT NOT NULL,
        \`base_price\` DECIMAL(12,2) NOT NULL,
        \`duration_days\` INT UNSIGNED NOT NULL,
        \`departure_location\` VARCHAR(150) NOT NULL,
        \`destination\` VARCHAR(150) NOT NULL,
        \`status\` ENUM('DRAFT', 'PUBLISHED', 'CLOSED') NOT NULL DEFAULT 'DRAFT',
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_tours_slug\` (\`slug\`),
        INDEX \`idx_tours_category_id\` (\`category_id\`),
        INDEX \`idx_tours_title\` (\`title\`),
        INDEX \`idx_tours_base_price\` (\`base_price\`),
        INDEX \`idx_tours_departure_location\` (\`departure_location\`),
        INDEX \`idx_tours_destination\` (\`destination\`),
        INDEX \`idx_tours_status\` (\`status\`),
        CONSTRAINT \`chk_tours_base_price\` CHECK (\`base_price\` >= 0),
        CONSTRAINT \`chk_tours_duration_days\` CHECK (\`duration_days\` >= 1),
        CONSTRAINT \`fk_tours_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 5. tour_schedules
    await queryRunner.query(`
      CREATE TABLE \`tour_schedules\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`tour_id\` BIGINT UNSIGNED NOT NULL,
        \`start_date\` DATETIME NOT NULL,
        \`end_date\` DATETIME NOT NULL,
        \`price\` DECIMAL(12,2) NOT NULL,
        \`max_participants\` INT UNSIGNED NOT NULL,
        \`booked_count\` INT UNSIGNED NOT NULL DEFAULT 0,
        \`status\` ENUM('OPEN', 'FULL', 'CLOSED', 'COMPLETED') NOT NULL DEFAULT 'OPEN',
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`idx_tour_schedules_tour_start\` (\`tour_id\`, \`start_date\`),
        INDEX \`idx_tour_schedules_start_date\` (\`start_date\`),
        INDEX \`idx_tour_schedules_price\` (\`price\`),
        INDEX \`idx_tour_schedules_status\` (\`status\`),
        CONSTRAINT \`chk_tour_schedules_dates\` CHECK (\`end_date\` > \`start_date\`),
        CONSTRAINT \`chk_tour_schedules_price\` CHECK (\`price\` >= 0),
        CONSTRAINT \`chk_tour_schedules_capacity\` CHECK (\`max_participants\` >= 1 AND \`booked_count\` <= \`max_participants\`),
        CONSTRAINT \`fk_tour_schedules_tour\` FOREIGN KEY (\`tour_id\`) REFERENCES \`tours\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 6. vouchers
    await queryRunner.query(`
      CREATE TABLE \`vouchers\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`code\` VARCHAR(50) NOT NULL,
        \`discount_type\` ENUM('PERCENT', 'FIXED') NOT NULL,
        \`discount_value\` DECIMAL(12,2) NOT NULL,
        \`max_discount_amount\` DECIMAL(12,2) NULL,
        \`min_order_amount\` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        \`usage_limit\` INT UNSIGNED NOT NULL,
        \`used_count\` INT UNSIGNED NOT NULL DEFAULT 0,
        \`start_at\` DATETIME NOT NULL,
        \`end_at\` DATETIME NOT NULL,
        \`status\` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_vouchers_code\` (\`code\`),
        INDEX \`idx_vouchers_status_end_at\` (\`status\`, \`end_at\`),
        CONSTRAINT \`chk_vouchers_usage\` CHECK (\`used_count\` <= \`usage_limit\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 7. bookings
    await queryRunner.query(`
      CREATE TABLE \`bookings\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`booking_code\` VARCHAR(30) NOT NULL,
        \`user_id\` BIGINT UNSIGNED NOT NULL,
        \`tour_schedule_id\` BIGINT UNSIGNED NOT NULL,
        \`voucher_id\` BIGINT UNSIGNED NULL,
        \`num_people\` INT UNSIGNED NOT NULL,
        \`unit_price\` DECIMAL(12,2) NOT NULL,
        \`discount_amount\` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        \`total_amount\` DECIMAL(12,2) NOT NULL,
        \`deposit_amount\` DECIMAL(12,2) NOT NULL,
        \`paid_amount\` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        \`payment_option\` ENUM('DEPOSIT', 'FULL') NOT NULL,
        \`status\` ENUM('PENDING_PAYMENT', 'DEPOSITED', 'PAID', 'COMPLETED', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'PENDING_PAYMENT',
        \`hold_expires_at\` DATETIME NOT NULL,
        \`cancel_reason\` TEXT NULL,
        \`cancelled_at\` DATETIME NULL,
        \`note\` TEXT NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_bookings_code\` (\`booking_code\`),
        INDEX \`idx_bookings_user_status\` (\`user_id\`, \`status\`),
        INDEX \`idx_bookings_schedule_status\` (\`tour_schedule_id\`, \`status\`),
        INDEX \`idx_bookings_status_hold_expires\` (\`status\`, \`hold_expires_at\`),
        INDEX \`idx_bookings_voucher_id\` (\`voucher_id\`),
        INDEX \`idx_bookings_hold_expires_at\` (\`hold_expires_at\`),
        CONSTRAINT \`chk_bookings_num_people\` CHECK (\`num_people\` BETWEEN 1 AND 10),
        CONSTRAINT \`chk_bookings_paid_amount\` CHECK (\`paid_amount\` <= \`total_amount\`),
        CONSTRAINT \`fk_bookings_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_bookings_schedule\` FOREIGN KEY (\`tour_schedule_id\`) REFERENCES \`tour_schedules\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_bookings_voucher\` FOREIGN KEY (\`voucher_id\`) REFERENCES \`vouchers\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 8. payments
    await queryRunner.query(`
      CREATE TABLE \`payments\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`booking_id\` BIGINT UNSIGNED NOT NULL,
        \`payment_code\` VARCHAR(40) NOT NULL,
        \`payment_type\` ENUM('DEPOSIT', 'FINAL_PAYMENT', 'FULL_PAYMENT', 'REFUND') NOT NULL,
        \`payment_method\` ENUM('BANK_TRANSFER', 'CASH', 'MOCK_GATEWAY') NOT NULL,
        \`amount\` DECIMAL(12,2) NOT NULL,
        \`status\` ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
        \`idempotency_key\` VARCHAR(100) NULL,
        \`transaction_ref\` VARCHAR(120) NULL,
        \`note\` TEXT NULL,
        \`verified_by\` BIGINT UNSIGNED NULL,
        \`verified_at\` DATETIME NULL,
        \`paid_at\` DATETIME NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_payments_code\` (\`payment_code\`),
        UNIQUE INDEX \`idx_payments_idempotency_key\` (\`idempotency_key\`),
        INDEX \`idx_payments_booking_status\` (\`booking_id\`, \`status\`),
        INDEX \`idx_payments_status_paid_at\` (\`status\`, \`paid_at\`),
        INDEX \`idx_payments_type\` (\`payment_type\`),
        INDEX \`idx_payments_verified_by\` (\`verified_by\`),
        CONSTRAINT \`chk_payments_amount\` CHECK (\`amount\` > 0),
        CONSTRAINT \`fk_payments_booking\` FOREIGN KEY (\`booking_id\`) REFERENCES \`bookings\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_payments_verifier\` FOREIGN KEY (\`verified_by\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 9. reviews
    await queryRunner.query(`
      CREATE TABLE \`reviews\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        \`user_id\` BIGINT UNSIGNED NOT NULL,
        \`tour_id\` BIGINT UNSIGNED NOT NULL,
        \`booking_id\` BIGINT UNSIGNED NOT NULL,
        \`rating\` TINYINT UNSIGNED NOT NULL,
        \`comment\` TEXT NOT NULL,
        \`status\` ENUM('PENDING', 'APPROVED', 'HIDDEN') NOT NULL DEFAULT 'PENDING',
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`idx_reviews_user_tour_unique\` (\`user_id\`, \`tour_id\`),
        INDEX \`idx_reviews_tour_status\` (\`tour_id\`, \`status\`),
        CONSTRAINT \`chk_reviews_rating\` CHECK (\`rating\` BETWEEN 1 AND 5),
        CONSTRAINT \`fk_reviews_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_reviews_tour\` FOREIGN KEY (\`tour_id\`) REFERENCES \`tours\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_reviews_booking\` FOREIGN KEY (\`booking_id\`) REFERENCES \`bookings\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 10. user_favorites
    await queryRunner.query(`
      CREATE TABLE \`user_favorites\` (
        \`user_id\` BIGINT UNSIGNED NOT NULL,
        \`tour_id\` BIGINT UNSIGNED NOT NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`user_id\`, \`tour_id\`),
        CONSTRAINT \`fk_user_favorites_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_user_favorites_tour\` FOREIGN KEY (\`tour_id\`) REFERENCES \`tours\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 11. attachments
    await queryRunner.query(`
      CREATE TABLE \`attachments\` (
        \`id\` VARCHAR(36) NOT NULL,
        \`attachable_type\` ENUM('User', 'Tour', 'Payment') NOT NULL,
        \`attachable_id\` BIGINT UNSIGNED NOT NULL,
        \`url\` VARCHAR(500) NOT NULL,
        \`file_name\` VARCHAR(255) NOT NULL,
        \`file_type\` VARCHAR(100) NOT NULL,
        \`file_size\` INT UNSIGNED NOT NULL,
        \`created_at\` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        INDEX \`idx_attachments_polymorphic\` (\`attachable_type\`, \`attachable_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`attachments\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`user_favorites\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`reviews\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`payments\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`bookings\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`vouchers\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`tour_schedules\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`tours\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`categories\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`refresh_tokens\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`users\``);
  }
}
