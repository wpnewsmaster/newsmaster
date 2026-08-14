<?php
/**
 * WP NewsMaster - License Deactivation / Domain Unbind API
 * Endpoint: POST /api/v1/license/deactivate
 */

require_once __DIR__ . '/../../../db.php';

check_rate_limit('deactivate_request', 30, 60);

$raw_input = file_get_contents('php://input');
$data = json_decode($raw_input, true);

if (!$data || empty($data['license_key'])) {
    json_response(['success' => false, 'message' => 'License key is required.'], 400);
}

$license_key = strtoupper(trim($data['license_key']));
$domain = isset($data['domain']) ? trim($data['domain']) : '';
$client_ip = get_client_ip();

$db = get_db_connection();

try {
    $db->beginTransaction();

    $stmt = $db->prepare("SELECT * FROM licenses WHERE license_key = ? FOR UPDATE");
    $stmt->execute([$license_key]);
    $license = $stmt->fetch();

    if (!$license) {
        $db->rollBack();
        json_response(['success' => false, 'message' => 'License not found.'], 404);
    }

    if (!empty($domain)) {
        $db->prepare("UPDATE license_sites SET is_active = 0, deactivated_at = NOW() WHERE license_id = ? AND domain = ?")
           ->execute([$license['id'], $domain]);
    } else {
        $db->prepare("UPDATE license_sites SET is_active = 0, deactivated_at = NOW() WHERE license_id = ?")
           ->execute([$license['id']]);
    }

    // Note: total_quota, used_quota, and expires_at in licenses table remain completely unchanged.

    // Log deactivation
    $stmt_log = $db->prepare("INSERT INTO activation_logs (license_key, domain, action, status, ip_address, details) VALUES (?, ?, 'deactivate', 'success', ?, ?)");
    $stmt_log->execute([$license_key, $domain, $client_ip, "License deactivated on domain $domain. Remaining quota and validity preserved."]);

    $db->commit();

    $remaining_quota = max(0, intval($license['total_quota']) - intval($license['used_quota']));
    $remaining_days = max(0, ceil((strtotime($license['expires_at']) - time()) / 86400));

    json_response([
        'success' => true,
        'message' => 'License successfully deactivated. Remaining quota and validity preserved.',
        'remaining_quota' => $remaining_quota,
        'remaining_days' => $remaining_days
    ], 200);

} catch (\Exception $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    $err = (getenv('APP_ENV') === 'development') ? $e->getMessage() : 'Deactivation error.';
    json_response(['success' => false, 'message' => $err], 500);
}
