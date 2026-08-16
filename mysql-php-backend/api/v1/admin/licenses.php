<?php
/**
 * WP NewsMaster - Admin License Management API
 * Endpoint: /api/v1/admin/licenses
 */

require_once __DIR__ . '/../../../db.php';

// Strict Admin Authentication & Authorization
verify_admin_access();

$method = $_SERVER['REQUEST_METHOD'];
$db = get_db_connection();
$client_ip = get_client_ip();

// Ensure tables and columns exist
try {
    $db->exec("ALTER TABLE licenses ADD COLUMN is_trashed TINYINT(1) NOT NULL DEFAULT 0 AFTER expires_at, ADD COLUMN trashed_at DATETIME DEFAULT NULL AFTER is_trashed");
} catch (\Throwable $ignored) {}

try {
    $db->exec("CREATE TABLE IF NOT EXISTS trial_domains_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      domain VARCHAR(255) NOT NULL UNIQUE,
      license_key VARCHAR(64) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_domain (domain)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (\Throwable $ignored) {}

try {
    $db->exec("CREATE TABLE IF NOT EXISTS quota_adjustments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      license_id INT NOT NULL,
      admin_id INT DEFAULT NULL,
      adjustment_amount INT NOT NULL,
      reason VARCHAR(255) DEFAULT 'Admin adjustment',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_license_id (license_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (\Throwable $ignored) {}

try {
    $db->exec("CREATE TABLE IF NOT EXISTS license_sites (
      id INT AUTO_INCREMENT PRIMARY KEY,
      license_id INT NOT NULL,
      domain VARCHAR(255) NOT NULL,
      site_url VARCHAR(255) NOT NULL,
      ip_address VARCHAR(45) DEFAULT NULL,
      plugin_version VARCHAR(32) DEFAULT NULL,
      wp_version VARCHAR(32) DEFAULT NULL,
      is_active TINYINT(1) DEFAULT 1,
      activated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      deactivated_at DATETIME DEFAULT NULL,
      INDEX idx_license_id (license_id),
      INDEX idx_domain (domain)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (\Throwable $ignored) {}

try {
    $db->exec("CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      admin_email VARCHAR(255) DEFAULT 'admin_system',
      action VARCHAR(64) NOT NULL,
      target_type VARCHAR(64) DEFAULT 'license',
      target_id VARCHAR(128) DEFAULT NULL,
      details TEXT DEFAULT NULL,
      ip_address VARCHAR(45) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
} catch (\Throwable $ignored) {}

if ($method === 'GET') {
    try {
        $stmt = $db->query("SELECT l.*, u.email as user_email, u.display_name 
                            FROM licenses l 
                            LEFT JOIN users u ON l.user_id = u.id 
                            ORDER BY l.created_at DESC");
        $licenses = $stmt ? $stmt->fetchAll() : [];
        
        // Include bound sites and bonus quota calculation for each license
        foreach ($licenses as &$lic) {
            $lic['bound_sites'] = [];
            try {
                $stmt_sites = $db->prepare("SELECT domain, site_url, is_active, activated_at, deactivated_at FROM license_sites WHERE license_id = ?");
                $stmt_sites->execute([$lic['id']]);
                $lic['bound_sites'] = $stmt_sites->fetchAll() ?: [];
            } catch (\Throwable $e) {}

            $lic['bonus_quota'] = 0;
            try {
                $stmt_adj = $db->prepare("SELECT COALESCE(SUM(adjustment_amount), 0) as total_bonus FROM quota_adjustments WHERE license_id = ?");
                $stmt_adj->execute([$lic['id']]);
                $adj_row = $stmt_adj->fetch();
                $lic['bonus_quota'] = intval($adj_row['total_bonus'] ?? 0);
            } catch (\Throwable $e) {}
            $lic['admin_bonus_quota'] = $lic['bonus_quota'];

            // Determine authoritative plan metadata from centralized helper
            $plan_meta = get_authoritative_plan_meta($lic['plan_id'] ?? 'standard', $lic['is_trial'] ?? 0);
            $lic['plan_id'] = $plan_meta['plan_id'];
            $lic['plan_name'] = $plan_meta['plan_name'];
            $lic['is_trial'] = $plan_meta['is_trial'];
            $lic['base_plan_quota'] = $plan_meta['base_plan_quota'];
            $lic['effective_quota'] = intval($lic['total_quota'] ?? $plan_meta['base_plan_quota']);
            $lic['used_quota'] = intval($lic['used_quota'] ?? 0);
            $lic['remaining_quota'] = max(0, $lic['effective_quota'] - $lic['used_quota']);
            $lic['is_trashed'] = intval($lic['is_trashed'] ?? 0);
            $lic['trashed_at'] = $lic['trashed_at'] ?? null;
        }

        json_response(['success' => true, 'licenses' => $licenses], 200);
    } catch (\Throwable $e) {
        $err = $e->getMessage();
        json_response(['success' => false, 'message' => $err], 500);
    }
} elseif ($method === 'POST') {
    $raw_input = file_get_contents('php://input');
    $data = json_decode($raw_input, true);
    $action = $data['action'] ?? '';

    try {
        $db->beginTransaction();

        // Helper resolver to locate license by integer ID or string license_key case-insensitively
        $resolve_license = function($id_or_key) use ($db) {
            if (is_numeric($id_or_key) && intval($id_or_key) > 0) {
                $stmt = $db->prepare("SELECT * FROM licenses WHERE id = ? FOR UPDATE");
                $stmt->execute([intval($id_or_key)]);
                $lic = $stmt->fetch();
                if ($lic) return $lic;
            }
            if (!empty($id_or_key)) {
                $stmt = $db->prepare("SELECT * FROM licenses WHERE license_key = ? OR LOWER(license_key) = LOWER(?) FOR UPDATE");
                $stmt->execute([trim($id_or_key), trim($id_or_key)]);
                return $stmt->fetch();
            }
            return null;
        };

        if ($action === 'create' || $action === 'create_license') {
            $email = trim($data['email'] ?? $data['customer_email'] ?? '');
            $req_plan_id = trim($data['plan_id'] ?? '1month');
            $req_is_trial = (!empty($data['is_trial']) || $req_plan_id === '3day') ? 1 : 0;
            
            $plan_meta = get_authoritative_plan_meta($req_plan_id, $req_is_trial);
            $plan_id = $plan_meta['plan_id'];
            $is_trial = $plan_meta['is_trial'];
            $base_quota = $plan_meta['base_plan_quota'];
            $duration_days = intval($data['duration_days'] ?? $plan_meta['duration_days']);
            $total_quota = intval($data['total_quota'] ?? $base_quota);
            $custom_key = !empty($data['license_key']) ? strtoupper(trim($data['license_key'])) : '';
            $firebase_uid = trim($data['firebase_uid'] ?? $data['user_id'] ?? '');

            if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'Valid user email is required.'], 400);
            }

            // Find or create user
            $stmt_user = $db->prepare("SELECT id FROM users WHERE email = ?");
            $stmt_user->execute([$email]);
            $user = $stmt_user->fetch();

            if (!$user) {
                $db->prepare("INSERT INTO users (email, firebase_uid, role) VALUES (?, ?, 'customer')")->execute([$email, $firebase_uid ?: null]);
                $user_id = $db->lastInsertId();
            } else {
                $user_id = $user['id'];
                if (!empty($firebase_uid)) {
                    $db->prepare("UPDATE users SET firebase_uid = ? WHERE id = ? AND (firebase_uid IS NULL OR firebase_uid = '')")->execute([$firebase_uid, $user_id]);
                }
            }

            if ($is_trial == 1 || $plan_id === '3day') {
                $license_key = 'WPMS-3DAY-PRO1-3333';
            } else {
                $license_key = $custom_key ?: ('WPMS-' . strtoupper(substr(md5(uniqid(mt_rand(), true)), 0, 12)));
            }
            $expires_at = date('Y-m-d H:i:s', time() + ($duration_days * 86400));

            $stmt_ins = $db->prepare("INSERT INTO licenses (license_key, user_id, plan_id, status, is_trial, total_quota, used_quota, initial_duration_days, expires_at) 
                VALUES (?, ?, ?, 'unactivated', ?, ?, 0, ?, ?)
                ON DUPLICATE KEY UPDATE 
                  plan_id = VALUES(plan_id),
                  is_trial = VALUES(is_trial),
                  total_quota = VALUES(total_quota),
                  initial_duration_days = VALUES(initial_duration_days),
                  expires_at = VALUES(expires_at)");
            $stmt_ins->execute([$license_key, $user_id, $plan_id, $is_trial, $total_quota, $duration_days, $expires_at]);
            
            // Get actual license id
            $stmt_check = $db->prepare("SELECT id FROM licenses WHERE license_key = ?");
            $stmt_check->execute([$license_key]);
            $lic_row = $stmt_check->fetch();
            $license_id = $lic_row ? $lic_row['id'] : $db->lastInsertId();

            // Admin Audit Log
            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'create_license', 'license', ?, ?)")
               ->execute([$license_key, $client_ip]);

            $db->commit();

            json_response([
                'success' => true,
                'license_key' => $license_key,
                'license_id' => $license_id,
                'plan_id' => $plan_id,
                'plan_name' => $plan_meta['plan_name'],
                'is_trial' => $is_trial,
                'total_quota' => $total_quota,
                'duration_days' => $duration_days,
                'expires_at' => $expires_at,
                'message' => 'License created successfully in central database.'
            ], 201);

        } elseif ($action === 'update_status') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            $new_status = strtolower(trim($data['status'] ?? ''));
            if (!in_array($new_status, ['active', 'suspended', 'revoked', 'expired', 'unactivated'])) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'Invalid status.'], 400);
            }

            $db->prepare("UPDATE licenses SET status = ? WHERE id = ?")->execute([$new_status, $lic['id']]);

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', ?, 'license', ?, ?)")
               ->execute(["update_status_$new_status", $lic['id'], $client_ip]);

            $db->commit();
            json_response(['success' => true, 'message' => 'License status updated to ' . strtoupper($new_status) . '.'], 200);

        } elseif ($action === 'adjust_quota') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            $adjustment = intval($data['adjustment'] ?? 0);
            $reason = trim($data['reason'] ?? 'Admin adjustment');

            $current_total = intval($lic['total_quota']);
            $current_used = intval($lic['used_quota']);
            $new_total = $current_total + $adjustment;

            // Safe reduction rule: cannot reduce total effective quota below already used quota
            if ($new_total < $current_used) {
                $db->rollBack();
                json_response([
                    'success' => false, 
                    'message' => "Cannot reduce effective quota ($new_total) below currently consumed news ($current_used)."
                ], 400);
            }

            $db->prepare("UPDATE licenses SET total_quota = ? WHERE id = ?")->execute([$new_total, $lic['id']]);
            
            $db->prepare("INSERT INTO quota_adjustments (license_id, adjustment_amount, reason) VALUES (?, ?, ?)")
               ->execute([$lic['id'], $adjustment, $reason]);

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'adjust_quota', 'license', ?, ?)")
               ->execute([$lic['id'], $client_ip]);

            $db->commit();

            json_response([
                'success' => true, 
                'message' => 'Quota adjusted successfully.',
                'new_effective_quota' => $new_total,
                'remaining_quota' => max(0, $new_total - $current_used),
                'used_quota' => $current_used
            ], 200);

        } elseif ($action === 'extend_expiry') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            $additional_days = intval($data['days'] ?? 30);
            $current_exp_ts = max(time(), strtotime($lic['expires_at']));
            $new_exp_ts = $current_exp_ts + ($additional_days * 86400);
            $new_expires_at = date('Y-m-d H:i:s', $new_exp_ts);

            $db->prepare("UPDATE licenses SET expires_at = ?, status = CASE WHEN status = 'expired' THEN 'active' ELSE status END WHERE id = ?")
               ->execute([$new_expires_at, $lic['id']]);

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'extend_expiry', 'license', ?, ?)")
               ->execute([$lic['id'], $client_ip]);

            $db->commit();
            json_response([
                'success' => true, 
                'message' => 'License expiry extended by ' . $additional_days . ' days.',
                'new_expires_at' => $new_expires_at
            ], 200);

        } elseif ($action === 'unbind_domain') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            $domain = trim($data['domain'] ?? '');

            if (!empty($domain)) {
                $db->prepare("UPDATE license_sites SET is_active = 0, deactivated_at = NOW() WHERE license_id = ? AND LOWER(domain) = LOWER(?)")
                   ->execute([$lic['id'], $domain]);
            } else {
                $db->prepare("UPDATE license_sites SET is_active = 0, deactivated_at = NOW() WHERE license_id = ?")
                   ->execute([$lic['id']]);
            }

            // Set license to unactivated if all sites deactivated
            $stmt_active_sites = $db->prepare("SELECT COUNT(*) as active_cnt FROM license_sites WHERE license_id = ? AND is_active = 1");
            $stmt_active_sites->execute([$lic['id']]);
            $active_res = $stmt_active_sites->fetch();
            if (intval($active_res['active_cnt'] ?? 0) === 0 && $lic['status'] === 'active') {
                $db->prepare("UPDATE licenses SET status = 'unactivated' WHERE id = ?")->execute([$lic['id']]);
            }

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'admin_unbind_domain', 'license', ?, ?)")
               ->execute([$lic['id'], $client_ip]);

            $db->commit();
            json_response(['success' => true, 'message' => 'Domain unbound successfully.'], 200);

        } elseif ($action === 'trash' || $action === 'move_to_trash') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            $db->prepare("UPDATE licenses SET is_trashed = 1, trashed_at = NOW() WHERE id = ?")->execute([$lic['id']]);

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'MOVE_TO_TRASH', 'license', ?, ?)")
               ->execute([$lic['license_key'], $client_ip]);

            $db->commit();
            json_response(['success' => true, 'message' => 'License moved to Trash successfully.'], 200);

        } elseif ($action === 'restore') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            $db->prepare("UPDATE licenses SET is_trashed = 0, trashed_at = NULL WHERE id = ?")->execute([$lic['id']]);

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'RESTORE', 'license', ?, ?)")
               ->execute([$lic['license_key'], $client_ip]);

            $db->commit();
            json_response(['success' => true, 'message' => 'License restored from Trash successfully.'], 200);

        } elseif ($action === 'permanent_delete' || $action === 'delete') {
            $license_target = $data['license_id'] ?? $data['license_key'] ?? '';
            $lic = $resolve_license($license_target);
            if (!$lic) {
                $db->rollBack();
                json_response(['success' => false, 'message' => 'License not found.'], 404);
            }

            // Preserve trial domain history if it's a trial license before deletion
            if (intval($lic['is_trial']) === 1 || $lic['plan_id'] === '3day' || strpos($lic['license_key'], '3DAY') !== false) {
                $stmt_sites = $db->prepare("SELECT domain FROM license_sites WHERE license_id = ?");
                $stmt_sites->execute([$lic['id']]);
                $bound_domains = $stmt_sites->fetchAll(PDO::FETCH_COLUMN);

                foreach ($bound_domains as $b_domain) {
                    if (!empty($b_domain)) {
                        $db->prepare("INSERT IGNORE INTO trial_domains_history (domain, license_key) VALUES (?, ?)")
                           ->execute([strtolower(trim($b_domain)), $lic['license_key']]);
                    }
                }
            }

            // Delete license (Foreign Keys with CASCADE will safely clear license_sites, quota_usage_logs, etc.)
            $db->prepare("DELETE FROM licenses WHERE id = ?")->execute([$lic['id']]);

            $db->prepare("INSERT INTO admin_audit_logs (admin_email, action, target_type, target_id, ip_address) VALUES ('admin_system', 'PERMANENT_DELETE', 'license', ?, ?)")
               ->execute([$lic['license_key'], $client_ip]);

            $db->commit();
            json_response(['success' => true, 'message' => 'License permanently deleted.'], 200);

        } else {
            $db->rollBack();
            json_response(['success' => false, 'message' => 'Invalid action.'], 400);
        }

    } catch (\Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        $err = $e->getMessage();
        json_response(['success' => false, 'message' => $err], 500);
    }
}
