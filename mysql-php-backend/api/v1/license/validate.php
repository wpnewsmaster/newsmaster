<?php
/**
 * WP NewsMaster - License Validation & Runtime Check API (READ-ONLY)
 * Endpoint: POST /api/v1/license/validate
 * 
 * Note: This endpoint ONLY performs validation checks and NEVER decrements quota.
 * To consume quota upon a successful news publish, use /api/v1/license/consume.
 */

require_once __DIR__ . '/../../../db.php';

check_rate_limit('validate_request', 120, 60);

$raw_input = file_get_contents('php://input');
$data = json_decode($raw_input, true);

if (!$data || empty($data['license_key'])) {
    json_response(['valid' => false, 'status' => 'INVALID', 'message' => 'License key is required.'], 400);
}

$license_key = strtoupper(trim($data['license_key']));
$domain = isset($data['domain']) ? trim($data['domain']) : '';

$db = get_db_connection();

try {
    // 1. Query license record
    $stmt = $db->prepare("SELECT * FROM licenses WHERE license_key = ?");
    $stmt->execute([$license_key]);
    $license = $stmt->fetch();

    if (!$license) {
        json_response(['valid' => false, 'status' => 'INVALID', 'message' => 'Invalid or inactive license key.'], 404);
    }

    // Compute authoritative plan & quota metrics
    $total = intval($license['total_quota']);
    $used = intval($license['used_quota']);
    $remaining = max(0, $total - $used);
    $plan_meta = get_authoritative_plan_meta($license['plan_id'], $license['is_trial']);
    $is_trial = $plan_meta['is_trial'];
    $plan_id = $plan_meta['plan_id'];
    $plan_name = $plan_meta['plan_name'];

    // Check if license is trashed
    if (isset($license['is_trashed']) && intval($license['is_trashed']) === 1) {
        json_response([
            'valid' => false,
            'status' => 'TRASHED',
            'message' => 'License is currently in Trash.',
            'is_trial' => $is_trial,
            'plan_id' => $plan_id,
            'plan_name' => $plan_name,
            'base_plan_quota' => $plan_meta['base_plan_quota'],
            'effective_quota' => $total,
            'total_quota' => $total,
            'used_quota' => $used,
            'remaining_quota' => $remaining,
            'expires_at' => $license['expires_at']
        ], 200);
    }

    // 2. Check status
    if ($license['status'] === 'revoked' || $license['status'] === 'suspended') {
        json_response([
            'valid' => false,
            'status' => strtoupper($license['status']),
            'message' => 'License is ' . $license['status'] . '.',
            'is_trial' => $is_trial,
            'plan_id' => $plan_id,
            'plan_name' => $plan_name,
            'base_plan_quota' => $plan_meta['base_plan_quota'],
            'effective_quota' => $total,
            'total_quota' => $total,
            'used_quota' => $used,
            'remaining_quota' => $remaining,
            'expires_at' => $license['expires_at']
        ], 200);
    }

    // 3. Check Expiry
    if (strtotime($license['expires_at']) < time() && $license['status'] !== 'unactivated') {
        $db->prepare("UPDATE licenses SET status = 'expired' WHERE id = ?")->execute([$license['id']]);
        json_response([
            'valid' => false,
            'status' => 'EXPIRED',
            'message' => 'License has expired.',
            'is_trial' => $is_trial,
            'plan_id' => $plan_id,
            'plan_name' => $plan_name,
            'base_plan_quota' => $plan_meta['base_plan_quota'],
            'effective_quota' => $total,
            'total_quota' => $total,
            'used_quota' => $used,
            'remaining_quota' => $remaining,
            'expires_at' => $license['expires_at']
        ], 200);
    }

    // 4. Check domain binding
    if (!empty($domain)) {
        $stmt_site = $db->prepare("SELECT * FROM license_sites WHERE license_id = ? AND domain = ? AND is_active = 1");
        $stmt_site->execute([$license['id'], $domain]);
        if (!$stmt_site->fetch()) {
            json_response([
                'valid' => false,
                'status' => 'DOMAIN_MISMATCH',
                'message' => 'License is not active on this domain.',
                'is_trial' => $is_trial,
                'plan_id' => $plan_id,
                'plan_name' => $plan_name,
                'base_plan_quota' => $plan_meta['base_plan_quota'],
                'effective_quota' => $total,
                'total_quota' => $total,
                'used_quota' => $used,
                'remaining_quota' => $remaining,
                'expires_at' => $license['expires_at']
            ], 200);
        }
    }

    // 5. Check remaining quota
    if ($used >= $total) {
        json_response([
            'valid' => false,
            'status' => 'QUOTA_EXHAUSTED',
            'message' => 'News generation quota exhausted.',
            'is_trial' => $is_trial,
            'plan_id' => $plan_id,
            'plan_name' => $plan_name,
            'base_plan_quota' => $plan_meta['base_plan_quota'],
            'effective_quota' => $total,
            'total_quota' => $total,
            'used_quota' => $used,
            'remaining_quota' => 0,
            'expires_at' => $license['expires_at']
        ], 200);
    }

    // Pure read-only response
    $plan_meta = get_authoritative_plan_meta($license['plan_id'], $license['is_trial']);
    $is_trial = $plan_meta['is_trial'];
    $plan_id = $plan_meta['plan_id'];
    $plan_name = $plan_meta['plan_name'];

    json_response([
        'valid' => true,
        'status' => 'ACTIVE',
        'message' => 'License is active and valid.',
        'is_trial' => $is_trial,
        'plan_id' => $plan_id,
        'plan_name' => $plan_name,
        'base_plan_quota' => $plan_meta['base_plan_quota'],
        'effective_quota' => $total,
        'total_quota' => $total,
        'used_quota' => $used,
        'remaining_quota' => $remaining,
        'expires_at' => $license['expires_at']
    ], 200);

} catch (\Exception $e) {
    $err = (getenv('APP_ENV') === 'development') ? $e->getMessage() : 'Validation system error.';
    json_response(['valid' => false, 'message' => 'Validation error: ' . $err], 500);
}
