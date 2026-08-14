<?php
/**
 * WP NewsMaster - License Activation API
 * Endpoint: POST /api/v1/license/activate
 */

require_once __DIR__ . '/../../../db.php';

check_rate_limit('activate_request', 30, 60);

$raw_input = file_get_contents('php://input');
$data = json_decode($raw_input, true);

if (!$data || empty($data['license_key'])) {
    json_response(['success' => false, 'message' => 'License key is required.'], 400);
}

$license_key = strtoupper(trim($data['license_key']));
$site_url = isset($data['site_url']) ? trim($data['site_url']) : '';
$domain = isset($data['domain']) ? trim($data['domain']) : parse_url($site_url, PHP_URL_HOST);
$plugin_version = isset($data['plugin_version']) ? trim($data['plugin_version']) : '2.0.7';
$wp_version = isset($data['wp_version']) ? trim($data['wp_version']) : '6.0';
$client_ip = get_client_ip();

if (empty($domain)) {
    $domain = 'localhost';
}

$db = get_db_connection();

try {
    $db->beginTransaction();

    // 1. Fetch license record with row locking to prevent race conditions
    $stmt = $db->prepare("SELECT * FROM licenses WHERE license_key = ? FOR UPDATE");
    $stmt->execute([$license_key]);
    $license = $stmt->fetch();

    if (!$license) {
        $db->rollBack();
        json_response(['success' => false, 'status' => 'INVALID', 'message' => 'Invalid or inactive license key.'], 404);
    }

    // Check if license is trashed
    if (isset($license['is_trashed']) && intval($license['is_trashed']) === 1) {
        $db->rollBack();
        json_response([
            'success' => false,
            'status' => 'TRASHED',
            'message' => 'License is in Trash. Please restore it from the Admin Licensing Portal.'
        ], 403);
    }

    // 2. Check if revoked or suspended
    if ($license['status'] === 'revoked' || $license['status'] === 'suspended') {
        $db->rollBack();
        json_response([
            'success' => false,
            'status' => strtoupper($license['status']),
            'message' => 'License is ' . $license['status'] . '.'
        ], 403);
    }

    // 3. Check Expiry
    if (strtotime($license['expires_at']) < time() && $license['status'] !== 'unactivated') {
        $db->prepare("UPDATE licenses SET status = 'expired' WHERE id = ?")->execute([$license['id']]);
        $db->commit();
        
        $plan_meta = get_authoritative_plan_meta($license['plan_id'], $license['is_trial']);
        $total = intval($license['total_quota']);
        $used = intval($license['used_quota']);
        $remaining = max(0, $total - $used);
        
        json_response([
            'success' => false,
            'valid' => false,
            'status' => 'EXPIRED',
            'message' => 'License has expired.',
            'is_trial' => $plan_meta['is_trial'],
            'plan_id' => $plan_meta['plan_id'],
            'plan_name' => $plan_meta['plan_name'],
            'base_plan_quota' => $plan_meta['base_plan_quota'],
            'effective_quota' => $total,
            'total_quota' => $total,
            'used_quota' => $used,
            'remaining_quota' => $remaining,
            'expires_at' => $license['expires_at'],
            'remaining_days' => 0
        ], 403);
    }

    // 4. Free Trial Protection & One-Time Per-Domain Enforcement
    if ($license['is_trial'] == 1 || $license['plan_id'] === '3day') {
        $clean_domain = strtolower($domain);

        // A. Check trial_domains_history table for any prior free trial activation on this domain
        $stmt_tdh = $db->prepare("SELECT * FROM trial_domains_history WHERE LOWER(domain) = ?");
        $stmt_tdh->execute([$clean_domain]);
        $tdh_records = $stmt_tdh->fetchAll();

        foreach ($tdh_records as $tdh) {
            if (strtoupper(trim($tdh['license_key'])) !== $license_key) {
                $db->rollBack();
                json_response([
                    'success' => false,
                    'status' => 'TRIAL_ALREADY_USED',
                    'message' => 'This domain has already used a free trial. Each domain is strictly limited to one free trial. Please upgrade to a standard or premium plan.'
                ], 403);
            }
        }

        // B. Check license_sites JOIN licenses for any prior free trial activation on this domain
        $stmt_past_trial = $db->prepare("
            SELECT ls.id, l.id as lic_id, l.license_key 
            FROM license_sites ls 
            JOIN licenses l ON ls.license_id = l.id 
            WHERE (l.is_trial = 1 OR l.plan_id = '3day') AND LOWER(ls.domain) = ?
        ");
        $stmt_past_trial->execute([$clean_domain]);
        $past_domain_trials = $stmt_past_trial->fetchAll();

        foreach ($past_domain_trials as $pdt) {
            if ($pdt['lic_id'] != $license['id']) {
                $db->rollBack();
                json_response([
                    'success' => false,
                    'status' => 'TRIAL_ALREADY_USED',
                    'message' => 'This domain has already used a free trial. Each domain is strictly limited to one free trial. Please upgrade to a standard or premium plan.'
                ], 403);
            }
        }

        // C. Check if THIS trial license has ever been bound to a different domain
        $stmt_trial_history = $db->prepare("SELECT domain FROM license_sites WHERE license_id = ?");
        $stmt_trial_history->execute([$license['id']]);
        $trial_sites = $stmt_trial_history->fetchAll();

        if (count($trial_sites) > 0) {
            $first_domain = strtolower($trial_sites[0]['domain']);
            if ($first_domain !== $clean_domain) {
                $db->rollBack();
                json_response([
                    'success' => false,
                    'status' => 'REJECTED',
                    'message' => 'Free trial license is strictly single-use and cannot be transferred to another domain.'
                ], 403);
            }
        }

        // Record trial domain activation into trial_domains_history table
        $db->prepare("INSERT IGNORE INTO trial_domains_history (domain, license_key, first_activated_at) VALUES (?, ?, NOW())")
           ->execute([$clean_domain, $license_key]);
    }

    // 5. Domain Binding & Domain Transfer
    $stmt_site = $db->prepare("SELECT * FROM license_sites WHERE license_id = ? AND domain = ?");
    $stmt_site->execute([$license['id'], $domain]);
    $existing_site = $stmt_site->fetch();

    if ($existing_site) {
        // Reactivate / refresh site binding for this domain
        $db->prepare("UPDATE license_sites SET is_active = 1, plugin_version = ?, wp_version = ?, ip_address = ? WHERE id = ?")
           ->execute([$plugin_version, $wp_version, $client_ip, $existing_site['id']]);
    } else {
        // Deactivate previous domain bindings for non-trial licenses (Domain Transfer)
        // Note: total_quota, used_quota, and expires_at remain UNTOUCHED (preserving remaining quota & validity)
        $db->prepare("UPDATE license_sites SET is_active = 0, deactivated_at = NOW() WHERE license_id = ? AND is_active = 1")
           ->execute([$license['id']]);

        // Insert new domain binding
        $stmt_insert = $db->prepare("INSERT INTO license_sites (license_id, domain, site_url, ip_address, plugin_version, wp_version, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)");
        $stmt_insert->execute([$license['id'], $domain, $site_url, $client_ip, $plugin_version, $wp_version]);
    }

    // Update license status to active (set expiration ONLY upon first activation if expires_at is empty, preserve on reactivation/transfer)
    if (empty($license['expires_at']) || $license['expires_at'] === '0000-00-00 00:00:00') {
        $duration = !empty($license['initial_duration_days']) ? intval($license['initial_duration_days']) : ($license['is_trial'] ? 3 : 30);
        $new_expires_at = date('Y-m-d H:i:s', time() + ($duration * 86400));
        $db->prepare("UPDATE licenses SET status = 'active', expires_at = ? WHERE id = ?")->execute([$new_expires_at, $license['id']]);
        $license['expires_at'] = $new_expires_at;
        $license['status'] = 'active';
    } else {
        $db->prepare("UPDATE licenses SET status = 'active' WHERE id = ?")->execute([$license['id']]);
        $license['status'] = 'active';
    }

    // Calculate preserved metrics
    $remaining_quota = max(0, intval($license['total_quota']) - intval($license['used_quota']));
    $remaining_days = max(0, ceil((strtotime($license['expires_at']) - time()) / 86400));

    // Log activation
    $stmt_log = $db->prepare("INSERT INTO activation_logs (license_key, domain, action, status, ip_address, details) VALUES (?, ?, 'activate', 'success', ?, ?)");
    $stmt_log->execute([$license_key, $domain, $client_ip, "Activated on $domain. Remaining quota: $remaining_quota, remaining days: $remaining_days"]);

    $db->commit();

    $plan_meta = get_authoritative_plan_meta($license['plan_id'], $license['is_trial']);
    $is_trial = $plan_meta['is_trial'];
    $plan_id = $plan_meta['plan_id'];
    $plan_name = $plan_meta['plan_name'];

    json_response([
        'success' => true,
        'valid' => true,
        'status' => 'ACTIVE',
        'message' => 'License activated successfully.',
        'bound_domain' => $domain,
        'is_trial' => $is_trial,
        'plan_id' => $plan_id,
        'plan_name' => $plan_name,
        'base_plan_quota' => $plan_meta['base_plan_quota'],
        'effective_quota' => intval($license['total_quota']),
        'total_quota' => intval($license['total_quota']),
        'used_quota' => intval($license['used_quota']),
        'remaining_quota' => $remaining_quota,
        'expires_at' => $license['expires_at'],
        'remaining_days' => $remaining_days
    ], 200);

} catch (\Exception $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    $err = (getenv('APP_ENV') === 'development') ? $e->getMessage() : 'Activation error.';
    json_response(['success' => false, 'message' => $err], 500);
}
