import fs from "fs";
import path from "path";

const sqlContent = `-- ====================================================================
-- WP NewsMaster - Complete Database Migration & Licensing Synchronization
-- Safe Non-Destructive Script for Live cPanel / phpMyAdmin
-- Preserves existing production records, users, activations & quotas
-- ====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Ensure \`is_trial\` column exists on \`licenses\` table
SET @exist := (
    SELECT COUNT(*) 
    FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'licenses' 
      AND COLUMN_NAME = 'is_trial'
);
SET @sql := IF(@exist = 0, 'ALTER TABLE \`licenses\` ADD COLUMN \`is_trial\` TINYINT(1) DEFAULT 0 AFTER \`status\`', 'SELECT "Column is_trial already exists"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Ensure \`bonus_quota\` column exists on \`licenses\` table
SET @exist := (
    SELECT COUNT(*) 
    FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'licenses' 
      AND COLUMN_NAME = 'bonus_quota'
);
SET @sql := IF(@exist = 0, 'ALTER TABLE \`licenses\` ADD COLUMN \`bonus_quota\` INT DEFAULT 0 AFTER \`total_quota\`', 'SELECT "Column bonus_quota already exists"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Ensure \`initial_duration_days\` column exists on \`licenses\` table
SET @exist := (
    SELECT COUNT(*) 
    FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'licenses' 
      AND COLUMN_NAME = 'initial_duration_days'
);
SET @sql := IF(@exist = 0, 'ALTER TABLE \`licenses\` ADD COLUMN \`initial_duration_days\` INT DEFAULT 30 AFTER \`used_quota\`', 'SELECT "Column initial_duration_days already exists"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Ensure \`firebase_uid\` column exists on \`users\` table
SET @exist := (
    SELECT COUNT(*) 
    FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'users' 
      AND COLUMN_NAME = 'firebase_uid'
);
SET @sql := IF(@exist = 0, 'ALTER TABLE \`users\` ADD COLUMN \`firebase_uid\` VARCHAR(128) DEFAULT NULL AFTER \`email\`', 'SELECT "Column firebase_uid already exists"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 5. Create \`quota_adjustments\` ledger table if not exists
CREATE TABLE IF NOT EXISTS \`quota_adjustments\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`license_id\` INT NOT NULL,
  \`adjustment_amount\` INT NOT NULL,
  \`reason\` VARCHAR(255) DEFAULT 'Admin adjustment',
  \`adjusted_by\` VARCHAR(128) DEFAULT 'admin',
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_license_id\` (\`license_id\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Create \`quota_usage_logs\` table if not exists
CREATE TABLE IF NOT EXISTS \`quota_usage_logs\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`license_id\` INT NOT NULL,
  \`domain\` VARCHAR(255) NOT NULL,
  \`units_consumed\` INT DEFAULT 1,
  \`request_id\` VARCHAR(128) DEFAULT NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY \`uniq_req\` (\`request_id\`),
  INDEX \`idx_lic_dom\` (\`license_id\`, \`domain\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Create \`activation_logs\` table if not exists
CREATE TABLE IF NOT EXISTS \`activation_logs\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`license_id\` INT DEFAULT NULL,
  \`license_key\` VARCHAR(128) DEFAULT NULL,
  \`domain\` VARCHAR(255) NOT NULL,
  \`action\` ENUM('activate', 'validate', 'deactivate', 'heartbeat', 'consume') NOT NULL,
  \`status\` ENUM('success', 'failed') NOT NULL,
  \`message\` VARCHAR(255) DEFAULT NULL,
  \`ip_address\` VARCHAR(45) DEFAULT NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_key_domain\` (\`license_key\`, \`domain\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Create \`admin_audit_logs\` table if not exists
CREATE TABLE IF NOT EXISTS \`admin_audit_logs\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`admin_email\` VARCHAR(255) NOT NULL,
  \`action\` VARCHAR(128) NOT NULL,
  \`target_type\` VARCHAR(64) NOT NULL,
  \`target_id\` VARCHAR(64) NOT NULL,
  \`ip_address\` VARCHAR(45) DEFAULT NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_admin_email\` (\`admin_email\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Create \`trial_domains_history\` table if not exists
CREATE TABLE IF NOT EXISTS \`trial_domains_history\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`domain\` VARCHAR(255) NOT NULL UNIQUE,
  \`license_key\` VARCHAR(128) NOT NULL,
  \`first_activated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Create \`renewal_requests\` table if not exists
CREATE TABLE IF NOT EXISTS \`renewal_requests\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`user_id\` INT NOT NULL,
  \`license_id\` INT NOT NULL,
  \`plan_id\` VARCHAR(64) NOT NULL,
  \`amount\` DECIMAL(10,2) NOT NULL,
  \`status\` ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  \`proof_note\` TEXT DEFAULT NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_status\` (\`status\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- SEED / MIGRATE USERS (Safe Upsert)
-- ====================================================================
INSERT INTO \`users\` (\`email\`, \`display_name\`, \`role\`, \`firebase_uid\`) VALUES
('admin@wpnewsmaster.com', 'System Administrator', 'admin', 'UNyzzCGeIMOH18IFEfv2pX622F22'),
('audit_admin@wpnewsmaster.com', 'Audit Admin', 'admin', 'K2JENPhBE5d3PxDmF6FQRaNrTUg1'),
('jeehadwp@gmail.com', 'Jeehad WP Admin', 'admin', 'GlZdE5tegMT5QAaNO4G8cLeTpXa2'),
('jeehadjeehan@gmail.com', 'Jeehad Jeehan', 'admin', 'PZ0cKSmgYIPLg4hgkf2iAc1h5po1'),
('admin@digantasomoy.com', 'Mintu (Diganta Somoy)', 'customer', '5OydWyRucWhReGoE6BfQyAJlVty2'),
('dailydikdarshon@gmail.com', 'Mir Alauddin', 'customer', '6PoVJRPkijW7ExZsgiiru7PQIPp1'),
('chayanews24@gmail.com', 'Chayanews Official', 'customer', 'nakqUuGCgTg8TFr5skJMlcxp9XU2'),
('mdtest@gmail.com', 'mdtest', 'customer', 'q3Da0A35GTYDJ4KHKjWO9VjD3Qf1'),
('shesbarta24@gmail.com', 'Solayman (Shesbarta)', 'customer', 'sFz6mABnORU0D7UQ8pT565FWDg53'),
('izahidul39@gmail.com', 'Zahidul Islam', 'customer', 'H0X55JUt72hl2F6JlCC9y6dOVBT2'),
('test@chayanews.com', 'Test Customer', 'customer', 'test_chayanews_uid'),
('test1mon@example.com', 'Test Customer 1Mon', 'customer', 'test1mon_uid'),
('test3day@example.com', 'Test Customer 3Day', 'customer', 'test3day_uid'),
('test-client@newsauto.com', 'NewsAuto Client', 'customer', 'newsauto_client_uid'),
('masum8007@gmail.com', 'Masum', 'customer', 'EPQGCc4HcYbt8OnmquEEDWIujmE3'),
('wpnews@gmail.com', 'Raki', 'customer', 'vuHYB8JI9FUJ9tq4q2Tf6LlY5np1')
ON DUPLICATE KEY UPDATE 
  \`display_name\` = VALUES(\`display_name\`),
  \`firebase_uid\` = IF(VALUES(\`firebase_uid\`) IS NOT NULL, VALUES(\`firebase_uid\`), \`firebase_uid\`);

-- ====================================================================
-- SEED / MIGRATE ALL EXISTING CUSTOMER LICENSES & AUTHORITATIVE PLANS
-- ====================================================================

-- 1. Authoritative Tier Sample Keys
INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-3DAY-PRO1-3333', id, '3day', 'unactivated', 1, 30, 0, 0, 3, DATE_ADD(NOW(), INTERVAL 3 DAY) FROM \`users\` WHERE \`email\` = 'test3day@example.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '3day', \`is_trial\` = 1, \`total_quota\` = 30, \`initial_duration_days\` = 3;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-PRO1-1111', id, '1month', 'unactivated', 0, 500, 0, 0, 30, DATE_ADD(NOW(), INTERVAL 30 DAY) FROM \`users\` WHERE \`email\` = 'test1mon@example.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500, \`initial_duration_days\` = 30;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-3MON-PRO1-2222', id, '3month', 'unactivated', 0, 2000, 0, 0, 90, DATE_ADD(NOW(), INTERVAL 90 DAY) FROM \`users\` WHERE \`email\` = 'test1mon@example.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '3month', \`is_trial\` = 0, \`total_quota\` = 2000, \`initial_duration_days\` = 90;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-6MON-PRO1-3333', id, '6month', 'unactivated', 0, 5000, 0, 0, 180, DATE_ADD(NOW(), INTERVAL 180 DAY) FROM \`users\` WHERE \`email\` = 'test1mon@example.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '6month', \`is_trial\` = 0, \`total_quota\` = 5000, \`initial_duration_days\` = 180;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1YER-PRO1-4444', id, '1year', 'unactivated', 0, 12000, 0, 0, 365, DATE_ADD(NOW(), INTERVAL 365 DAY) FROM \`users\` WHERE \`email\` = 'test1mon@example.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1year', \`is_trial\` = 0, \`total_quota\` = 12000, \`initial_duration_days\` = 365;

-- 2. Real Existing Paid Customer Licenses
INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-ATUI-GSJ9-900E', id, '1month', 'active', 0, 500, 0, 0, 30, '2026-09-08 21:46:37' FROM \`users\` WHERE \`email\` = 'admin@digantasomoy.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-FGU4-5SJS-59CD', id, '1month', 'active', 0, 500, 0, 0, 30, '2026-08-21 17:22:23' FROM \`users\` WHERE \`email\` = 'dailydikdarshon@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-7S5D-W4QA-C864', id, '1month', 'active', 0, 500, 0, 0, 30, '2026-08-15 05:51:46' FROM \`users\` WHERE \`email\` = 'chayanews24@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-QXLP-GJHN-B717', id, '1month', 'active', 0, 500, 0, 5, 30, '2026-09-06 09:46:08' FROM \`users\` WHERE \`email\` = 'mdtest@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-P5QS-CB8E-6290', id, '1month', 'active', 0, 500, 0, 0, 30, '2026-08-14 20:00:41' FROM \`users\` WHERE \`email\` = 'shesbarta24@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-EHK6-E9U3-00FB', id, '1month', 'active', 0, 500, 0, 0, 30, '2026-08-25 12:00:00' FROM \`users\` WHERE \`email\` = 'izahidul39@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-1MON-HF2T7SWA', id, '1month', 'active', 0, 500, 0, 0, 30, '2026-08-09 13:54:39' FROM \`users\` WHERE \`email\` = 'izahidul39@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '1month', \`is_trial\` = 0, \`total_quota\` = 500;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-3DAY-TRIAL-I57CDFGD1O', id, '3day', 'active', 1, 30, 0, 0, 3, '2026-07-13 12:51:42' FROM \`users\` WHERE \`email\` = 'jeehadjeehan@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '3day', \`is_trial\` = 1, \`total_quota\` = 30;

INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-3DAY-H73E-1JBU-F383', id, '3day', 'active', 1, 30, 0, 0, 3, '2026-08-20 12:00:00' FROM \`users\` WHERE \`email\` = 'jeehadjeehan@gmail.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '3day', \`is_trial\` = 1, \`total_quota\` = 30;

-- 3. Live Server Active Key
INSERT INTO \`licenses\` (\`license_key\`, \`user_id\`, \`plan_id\`, \`status\`, \`is_trial\`, \`total_quota\`, \`bonus_quota\`, \`used_quota\`, \`initial_duration_days\`, \`expires_at\`)
SELECT 'WPMS-TEST-KEY-100', id, '3day', 'active', 1, 30, 0, 1, 3, '2026-09-13 12:48:58' FROM \`users\` WHERE \`email\` = 'test@chayanews.com' LIMIT 1
ON DUPLICATE KEY UPDATE \`plan_id\` = '3day', \`is_trial\` = 1, \`total_quota\` = 30;

-- ====================================================================
-- SEED BOUND SITES FOR ACTIVE LICENSES
-- ====================================================================
INSERT INTO \`license_sites\` (\`license_id\`, \`domain\`, \`site_url\`, \`is_active\`, \`activated_at\`)
SELECT id, 'digantasomoy.com', 'https://digantasomoy.com', 1, NOW() FROM \`licenses\` WHERE \`license_key\` = 'WPMS-1MON-ATUI-GSJ9-900E'
ON DUPLICATE KEY UPDATE \`is_active\` = 1;

INSERT INTO \`license_sites\` (\`license_id\`, \`domain\`, \`site_url\`, \`is_active\`, \`activated_at\`)
SELECT id, 'dailydikdarshon.net', 'https://dailydikdarshon.net', 1, NOW() FROM \`licenses\` WHERE \`license_key\` = 'WPMS-1MON-FGU4-5SJS-59CD'
ON DUPLICATE KEY UPDATE \`is_active\` = 1;

INSERT INTO \`license_sites\` (\`license_id\`, \`domain\`, \`site_url\`, \`is_active\`, \`activated_at\`)
SELECT id, 'chayanews.com', 'https://chayanews.com', 1, NOW() FROM \`licenses\` WHERE \`license_key\` = 'WPMS-1MON-QXLP-GJHN-B717'
ON DUPLICATE KEY UPDATE \`is_active\` = 1;

INSERT INTO \`license_sites\` (\`license_id\`, \`domain\`, \`site_url\`, \`is_active\`, \`activated_at\`)
SELECT id, 'shesbarta.com', 'https://shesbarta.com', 1, NOW() FROM \`licenses\` WHERE \`license_key\` = 'WPMS-1MON-P5QS-CB8E-6290'
ON DUPLICATE KEY UPDATE \`is_active\` = 1;

INSERT INTO \`license_sites\` (\`license_id\`, \`domain\`, \`site_url\`, \`is_active\`, \`activated_at\`)
SELECT id, 'newshot24.com', 'https://newshot24.com', 1, NOW() FROM \`licenses\` WHERE \`license_key\` = 'WPMS-1MON-EHK6-E9U3-00FB'
ON DUPLICATE KEY UPDATE \`is_active\` = 1;

INSERT INTO \`license_sites\` (\`license_id\`, \`domain\`, \`site_url\`, \`is_active\`, \`activated_at\`)
SELECT id, 'chayanews.com', 'https://chayanews.com', 1, NOW() FROM \`licenses\` WHERE \`license_key\` = 'WPMS-TEST-KEY-100'
ON DUPLICATE KEY UPDATE \`is_active\` = 1;

SET FOREIGN_KEY_CHECKS = 1;
`;

fs.writeFileSync(path.join(process.cwd(), "public", "wp_newsmaster_licensing_update.sql"), sqlContent, "utf8");
fs.writeFileSync(path.join(process.cwd(), "mysql-php-backend", "wp_newsmaster_licensing_update.sql"), sqlContent, "utf8");
console.log("Migration SQL written to /public/wp_newsmaster_licensing_update.sql and /mysql-php-backend/wp_newsmaster_licensing_update.sql successfully!");
