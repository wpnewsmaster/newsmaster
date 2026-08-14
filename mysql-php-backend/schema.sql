-- ====================================================================
-- WP NewsMaster - MySQL Database Schema (Phase 1)
-- 5-Pillar Licensing Engine
-- ====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Users Table
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `firebase_uid` VARCHAR(128) DEFAULT NULL UNIQUE,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `display_name` VARCHAR(255) DEFAULT NULL,
  `role` ENUM('admin', 'customer') DEFAULT 'customer',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_email` (`email`),
  INDEX `idx_firebase_uid` (`firebase_uid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Orders Table (Payment / Renewal Control)
DROP TABLE IF EXISTS `orders`;
CREATE TABLE `orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `plan_id` VARCHAR(64) NOT NULL,
  `plan_name` VARCHAR(128) DEFAULT NULL,
  `amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `currency` VARCHAR(10) DEFAULT 'USD',
  `status` ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
  `gateway` VARCHAR(64) DEFAULT 'manual',
  `transaction_id` VARCHAR(128) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_id` (`user_id`),
  INDEX `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Licenses Table (License, Quota, Time/Expiry Controls)
DROP TABLE IF EXISTS `licenses`;
CREATE TABLE `licenses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `license_key` VARCHAR(64) NOT NULL UNIQUE,
  `user_id` INT NOT NULL,
  `plan_id` VARCHAR(64) NOT NULL,
  `status` ENUM('unactivated', 'active', 'expired', 'suspended', 'revoked') DEFAULT 'unactivated',
  `is_trial` TINYINT(1) DEFAULT 0,
  `total_quota` INT NOT NULL DEFAULT 500,
  `used_quota` INT NOT NULL DEFAULT 0,
  `initial_duration_days` INT DEFAULT 30,
  `expires_at` DATETIME NOT NULL,
  `is_trashed` TINYINT(1) NOT NULL DEFAULT 0,
  `trashed_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_license_key` (`license_key`),
  INDEX `idx_user_id` (`user_id`),
  INDEX `idx_status` (`status`),
  INDEX `idx_is_trashed` (`is_trashed`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. License Sites Table (Domain Control & Binding)
DROP TABLE IF EXISTS `license_sites`;
CREATE TABLE `license_sites` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `license_id` INT NOT NULL,
  `domain` VARCHAR(255) NOT NULL,
  `site_url` VARCHAR(255) NOT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `plugin_version` VARCHAR(32) DEFAULT NULL,
  `wp_version` VARCHAR(32) DEFAULT NULL,
  `is_active` TINYINT(1) DEFAULT 1,
  `activated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `deactivated_at` DATETIME DEFAULT NULL,
  FOREIGN KEY (`license_id`) REFERENCES `licenses`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uq_license_domain` (`license_id`, `domain`),
  INDEX `idx_license_id` (`license_id`),
  INDEX `idx_domain` (`domain`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Quota Usage Logs Table (Idempotent Quota Consumption)
DROP TABLE IF EXISTS `quota_usage_logs`;
CREATE TABLE `quota_usage_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `license_id` INT NOT NULL,
  `request_id` VARCHAR(128) NOT NULL UNIQUE,
  `domain` VARCHAR(255) DEFAULT NULL,
  `consumed_units` INT NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`license_id`) REFERENCES `licenses`(`id`) ON DELETE CASCADE,
  INDEX `idx_request_id` (`request_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Activation Logs Table
DROP TABLE IF EXISTS `activation_logs`;
CREATE TABLE `activation_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `license_key` VARCHAR(64) NOT NULL,
  `domain` VARCHAR(255) DEFAULT NULL,
  `action` VARCHAR(64) NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `details` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_license_key` (`license_key`),
  INDEX `idx_action` (`action`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Quota Adjustments Table
DROP TABLE IF EXISTS `quota_adjustments`;
CREATE TABLE `quota_adjustments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `license_id` INT NOT NULL,
  `admin_id` INT DEFAULT NULL,
  `adjustment_amount` INT NOT NULL,
  `reason` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`license_id`) REFERENCES `licenses`(`id`) ON DELETE CASCADE,
  INDEX `idx_license_id` (`license_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Renewal Requests Table
DROP TABLE IF EXISTS `renewal_requests`;
CREATE TABLE `renewal_requests` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `license_id` INT NOT NULL,
  `plan_id` VARCHAR(64) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `status` ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  `proof_note` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`license_id`) REFERENCES `licenses`(`id`) ON DELETE CASCADE,
  INDEX `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Admin Audit Logs Table
DROP TABLE IF EXISTS `admin_audit_logs`;
CREATE TABLE `admin_audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `admin_email` VARCHAR(255) NOT NULL,
  `action` VARCHAR(128) NOT NULL,
  `target_type` VARCHAR(64) NOT NULL,
  `target_id` VARCHAR(64) NOT NULL,
  `ip_address` VARCHAR(45) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_admin_email` (`admin_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Trial Domains History Table (Fraud Prevention)
DROP TABLE IF EXISTS `trial_domains_history`;
CREATE TABLE `trial_domains_history` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `domain` VARCHAR(255) NOT NULL UNIQUE,
  `license_key` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_domain` (`domain`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- Initial Seed Data (Default Admin User & Genuine Free Trial Key)
-- ====================================================================
INSERT INTO `users` (`id`, `email`, `display_name`, `role`) VALUES
(1, 'admin@wpnewsmaster.com', 'System Administrator', 'admin'),
(2, 'trial_user@example.com', 'Free Trial Customer', 'customer')
ON DUPLICATE KEY UPDATE `display_name` = VALUES(`display_name`);

-- Genuine Free Trial Key: WPMS-3DAY-PRO1-3333 (plan_id: 3day, is_trial: 1, total_quota: 30, used_quota: 0, 3 days duration)
INSERT INTO `licenses` (`id`, `license_key`, `user_id`, `plan_id`, `status`, `is_trial`, `total_quota`, `used_quota`, `initial_duration_days`, `expires_at`) VALUES
(1, 'WPMS-3DAY-PRO1-3333', 2, '3day', 'unactivated', 1, 30, 0, 3, DATE_ADD(NOW(), INTERVAL 3 DAY))
ON DUPLICATE KEY UPDATE 
  `plan_id` = '3day',
  `is_trial` = 1,
  `total_quota` = 30,
  `initial_duration_days` = 3;

SET FOREIGN_KEY_CHECKS = 1;
