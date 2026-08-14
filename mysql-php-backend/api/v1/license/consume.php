<?php
/**
 * WP NewsMaster - Idempotent Quota Consumption API
 * Endpoint: POST /api/v1/license/consume
 * 
 * Note: Decrements news quota exactly once per unique request_id.
 * Duplicate API retries or network timeouts with the same request_id are safely ignored.
 */

require_once __DIR__ . '/../../../db.php';

check_rate_limit('consume_request', 60, 60);

$raw_input = file_get_contents('php://input');
$data = json_decode($raw_input, true);

if (!$data || empty($data['license_key']) || empty($data['request_id'])) {
    json_response(['success' => false, 'message' => 'License key and unique request_id are required.'], 400);
}

$license_key = strtoupper(trim($data['license_key']));
$request_id = trim($data['request_id']);
$domain = isset($data['domain']) ? trim($data['domain']) : '';
$consume_units = max(1, intval($data['units'] ?? 1));

$db = get_db_connection();

try {
    $db->beginTransaction();

    // 1. Fetch license with row locking
    $stmt = $db->prepare("SELECT * FROM licenses WHERE license_key = ? FOR UPDATE");
    $stmt->execute([$license_key]);
    $license = $stmt->fetch();

    if (!$license) {
        $db->rollBack();
        json_response(['success' => false, 'message' => 'Invalid or inactive license key.'], 404);
    }

    if (isset($license['is_trashed']) && intval($license['is_trashed']) === 1) {
        $db->rollBack();
        json_response(['success' => false, 'message' => 'License is currently in Trash.'], 403);
    }

    if ($license['status'] === 'revoked' || $license['status'] === 'suspended' || $license['status'] === 'expired') {
        $db->rollBack();
        json_response(['success' => false, 'message' => 'License is ' . $license['status'] . '.'], 403);
    }

    if (strtotime($license['expires_at']) < time()) {
        $db->prepare("UPDATE licenses SET status = 'expired' WHERE id = ?")->execute([$license['id']]);
        $db->commit();
        json_response(['success' => false, 'message' => 'License has expired.'], 403);
    }

    // 2. Check Idempotency (Has this request_id already been processed?)
    $stmt_idem = $db->prepare("SELECT * FROM quota_usage_logs WHERE request_id = ?");
    $stmt_idem->execute([$request_id]);
    if ($stmt_idem->fetch()) {
        $db->commit();
        $total = intval($license['total_quota']);
        $used = intval($license['used_quota']);
        $is_trial = ($license['is_trial'] == 1 || $license['plan_id'] === '3day') ? 1 : 0;
        json_response([
            'success' => true,
            'idempotent_retry' => true,
            'message' => 'Request already processed previously (quota not double-consumed).',
            'is_trial' => $is_trial,
            'plan_id' => $license['plan_id'],
            'effective_quota' => $total,
            'used_quota' => $used,
            'remaining_quota' => max(0, $total - $used)
        ], 200);
    }

    // 3. Quota check
    $total = intval($license['total_quota']);
    $used = intval($license['used_quota']);
    if (($used + $consume_units) > $total) {
        $db->rollBack();
        json_response(['success' => false, 'message' => 'Insufficient news quota remaining.'], 400);
    }

    // 4. Update used_quota
    $stmt_upd = $db->prepare("UPDATE licenses SET used_quota = used_quota + ? WHERE id = ?");
    $stmt_upd->execute([$consume_units, $license['id']]);

    // 5. Log idempotency record
    $stmt_log = $db->prepare("INSERT INTO quota_usage_logs (license_id, request_id, domain, consumed_units) VALUES (?, ?, ?, ?)");
    $stmt_log->execute([$license['id'], $request_id, $domain, $consume_units]);

    $db->commit();

    $new_used = $used + $consume_units;
    $remaining = max(0, $total - $new_used);
    $plan_meta = get_authoritative_plan_meta($license['plan_id'], $license['is_trial']);
    $is_trial = $plan_meta['is_trial'];
    $plan_id = $plan_meta['plan_id'];
    $plan_name = $plan_meta['plan_name'];

    json_response([
        'success' => true,
        'idempotent_retry' => false,
        'message' => 'Quota consumed successfully.',
        'consumed_units' => $consume_units,
        'is_trial' => $is_trial,
        'plan_id' => $plan_id,
        'plan_name' => $plan_name,
        'base_plan_quota' => $plan_meta['base_plan_quota'],
        'effective_quota' => $total,
        'total_quota' => $total,
        'used_quota' => $new_used,
        'remaining_quota' => $remaining
    ], 200);

} catch (\Exception $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    $err = (getenv('APP_ENV') === 'development') ? $e->getMessage() : 'System error processing quota.';
    json_response(['success' => false, 'message' => $err], 500);
}
