-- ====================================================================
-- WP NewsMaster - Trash & Trial History Schema Migration
-- Safe, non-destructive migration for MySQL database
-- ====================================================================

-- 1. Add is_trashed and trashed_at columns to licenses table if missing
SET @dbname = DATABASE();
SET @tablename = "licenses";

-- Add is_trashed column
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = "is_trashed") > 0,
  "SELECT 1;",
  "ALTER TABLE licenses ADD COLUMN is_trashed TINYINT(1) NOT NULL DEFAULT 0 AFTER expires_at, ADD INDEX idx_is_trashed (is_trashed);"
));
PREPARE stmt FROM @preparedStatement;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Add trashed_at column
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = "trashed_at") > 0,
  "SELECT 1;",
  "ALTER TABLE licenses ADD COLUMN trashed_at DATETIME DEFAULT NULL AFTER is_trashed;"
));
PREPARE stmt FROM @preparedStatement;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Ensure trial_domains_history table exists for trial domain fraud prevention
CREATE TABLE IF NOT EXISTS `trial_domains_history` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `domain` VARCHAR(255) NOT NULL UNIQUE,
  `license_key` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_domain` (`domain`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
