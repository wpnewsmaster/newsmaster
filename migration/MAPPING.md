# Firebase Firestore → MySQL Migration Mapping Report

This document specifies the exact mapping between the existing Firebase Firestore collections and the normalized MySQL tables designed for the Phase 1 MySQL Licensing Architecture.

## 1. Collection Mapping Overview

| Firestore Collection | MySQL Target Table | Primary Key / Identifier |
| :--- | :--- | :--- |
| `users` | `users` | `id` (INT) ← Firebase UID / Auth ID |
| `orders` | `orders` | `id` (INT) ← Firestore Document ID |
| `licenses` | `licenses` | `id` (INT) ← License Key / Document ID |
| `license-sites` / `activations` | `license_sites` | `id` (INT) ← Domain Binding ID |
| `activation_logs` | `activation_logs` | `id` (INT) ← Log ID |
| `quota_adjustments` | `quota_adjustments` | `id` (INT) ← Adjustment ID |
| *New / Derived* | `renewal_requests` | `id` (INT) ← Renewal Request ID |
| *New / Derived* | `admin_audit_logs` | `id` (INT) ← Admin Action Log ID |

---

## 2. Detailed Field-by-Field Mapping

### A. `users`
- `firebase_uid` ← `uid` (string)
- `email` ← `email` (string)
- `display_name` ← `displayName` / `name` (string)
- `role` ← `role` ('admin' or 'customer')
- `created_at` ← `createdAt` (timestamp)

### B. `orders`
- `user_id` ← Foreign key resolved via `userId` (string UID matched to user record)
- `plan_id` ← `planId` (string)
- `amount` ← `amount` (number)
- `currency` ← `currency` (string, default 'USD')
- `status` ← `status` ('completed', 'pending', etc.)
- `created_at` ← `createdAt` (timestamp)

### C. `licenses`
- `license_key` ← `licenseKey` or document ID (string)
- `user_id` ← Foreign key resolved via `userId`
- `plan_id` ← `planId` (string)
- `status` ← `status` ('active', 'expired', 'suspended', 'revoked', 'unactivated')
- `is_trial` ← `isTrial` (boolean/int)
- `total_quota` ← `publishLimit` or `effectiveQuota` (int)
- `used_quota` ← `publishedCount` or `usedQuota` (int)
- `expires_at` ← `expiry` or `expiresAt` (datetime/timestamp)
- `created_at` ← `createdAt` (timestamp)

### D. `license_sites` (Domain Binding)
- `license_id` ← Foreign key resolved via license key lookup
- `domain` ← `domain` (string)
- `site_url` ← `siteUrl` (string)
- `ip_address` ← `ip` (string)
- `plugin_version` ← `pluginVersion` (string)
- `wp_version` ← `wpVersion` (string)
- `is_active` ← `isActive` (boolean/int)
- `activated_at` ← `activatedAt` (timestamp)

---

## 3. Migration Execution Safety

- **Non-Destructive:** The migration reads from Firestore and inserts into MySQL in batches. It does **not** delete or modify Firestore data during testing.
- **Verification:** After running the migration script, checksum and record count verifications are performed.
