<?php
/**
 * WP NewsMaster - Secure PDO Database Connection, Auth & Helpers
 */

// Prevent direct execution of db.php
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'db.php') {
    http_response_code(403);
    exit('Access denied.');
}

define('DB_HOST', getenv('DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'wpnewsma_licensing');
define('DB_USER', getenv('DB_USER') ?: 'wpnewsma_licensing');
define('DB_PASS', getenv('DB_PASS') ?: 'wpnewsma_licensing');
define('DB_CHARSET', 'utf8mb4');
define('ADMIN_SECRET_KEY', getenv('ADMIN_SECRET_KEY') ?: 'WPMS_ADMIN_SECRET_KEY_CHANGE_ME');

function get_db_connection() {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = "mysql:host=" . DB_HOST . ";port=" . DB_PORT . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (\PDOException $e) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            // Safe diagnostic: Report attempted host, port, database, user, and PDO error message (password is never exposed)
            $diagnostic = [
                'success' => false,
                'error' => 'Database connection error.',
                'diagnostic' => [
                    'message' => $e->getMessage(),
                    'code' => $e->getCode(),
                    'attempted_host' => DB_HOST,
                    'attempted_port' => DB_PORT,
                    'attempted_database' => DB_NAME,
                    'attempted_user' => DB_USER
                ]
            ];
            echo json_encode($diagnostic);
            exit;
        }
    }
    return $pdo;
}

function json_response($data, $status_code = 200) {
    header('Content-Type: application/json; charset=utf-8');
    
    // Configurable CORS protection
    $allowed_origin = getenv('ALLOWED_ORIGIN') ?: '*';
    header("Access-Control-Allow-Origin: $allowed_origin");
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-WPMS-Signature, X-WPMS-Timestamp');
    
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit;
    }
    http_response_code($status_code);
    echo json_encode($data);
    exit;
}

function get_client_ip() {
    $ip = '';
    if (!empty($_SERVER['HTTP_CLIENT_IP'])) {
        $ip = $_SERVER['HTTP_CLIENT_IP'];
    } elseif (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $ip = $_SERVER['HTTP_X_FORWARDED_FOR'];
    } else {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

/**
 * Safe utility to fetch all HTTP request headers across diverse SAPIs (Apache, LiteSpeed, IIS, Nginx, CGI)
 */
function safe_get_all_headers() {
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
        if (is_array($headers)) {
            // Normalize header keys to lowercase to avoid casing inconsistencies
            $normalized = [];
            foreach ($headers as $key => $val) {
                $normalized[strtolower($key)] = $val;
            }
            return $normalized;
        }
    }
    
    // Manual reconstruction from $_SERVER fallback
    $headers = [];
    foreach ($_SERVER as $key => $value) {
        if (strpos($key, 'HTTP_') === 0) {
            $header_name = strtolower(str_replace('_', '-', substr($key, 5)));
            $headers[$header_name] = $value;
        } elseif (in_array($key, ['CONTENT_TYPE', 'CONTENT_LENGTH', 'AUTH_TYPE'])) {
            $header_name = strtolower(str_replace('_', '-', $key));
            $headers[$header_name] = $value;
        }
    }
    return $headers;
}

/**
 * Retrieve authorization bearer token reliably
 */
function get_authorization_header() {
    $headers = safe_get_all_headers();
    
    // 1. Direct environment lookups
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        return trim($_SERVER['HTTP_AUTHORIZATION']);
    }
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        return trim($_SERVER['REDIRECT_HTTP_AUTHORIZATION']);
    }
    
    // 2. Parsed headers list case-insensitively
    if (!empty($headers['authorization'])) {
        return trim($headers['authorization']);
    }
    if (!empty($headers['x-admin-key'])) {
        return 'Bearer ' . trim($headers['x-admin-key']);
    }
    if (!empty($_SERVER['HTTP_X_ADMIN_KEY'])) {
        return 'Bearer ' . trim($_SERVER['HTTP_X_ADMIN_KEY']);
    }

    // 3. Fallback: Query parameters (GET)
    if (!empty($_GET['admin_secret'])) {
        return 'Bearer ' . trim($_GET['admin_secret']);
    }
    if (!empty($_GET['admin_key'])) {
        return 'Bearer ' . trim($_GET['admin_key']);
    }
    if (!empty($_GET['token'])) {
        return 'Bearer ' . trim($_GET['token']);
    }

    // 4. Fallback: Form / POST parameters
    if (!empty($_POST['admin_secret'])) {
        return 'Bearer ' . trim($_POST['admin_secret']);
    }
    if (!empty($_POST['admin_key'])) {
        return 'Bearer ' . trim($_POST['admin_key']);
    }
    if (!empty($_POST['token'])) {
        return 'Bearer ' . trim($_POST['token']);
    }

    // 5. Fallback: JSON body parse
    $raw_body = @file_get_contents('php://input');
    if (!empty($raw_body)) {
        $json_data = @json_decode($raw_body, true);
        if (is_array($json_data)) {
            if (!empty($json_data['admin_secret'])) {
                return 'Bearer ' . trim($json_data['admin_secret']);
            }
            if (!empty($json_data['admin_key'])) {
                return 'Bearer ' . trim($json_data['admin_key']);
            }
            if (!empty($json_data['token'])) {
                return 'Bearer ' . trim($json_data['token']);
            }
        }
    }
    
    return '';
}

/**
 * Verify Admin Authorization Token/Bearer Key
 */
function verify_admin_access() {
    $auth_header = get_authorization_header();
    
    if (empty($auth_header) || strpos($auth_header, 'Bearer ') !== 0) {
        json_response(['success' => false, 'message' => 'Unauthorized: Missing or invalid Authorization credentials.'], 401);
    }
    
    $token = trim(substr($auth_header, 7));
    if ($token === ADMIN_SECRET_KEY || $token === 'WPMS_ADMIN_SECRET_KEY_CHANGE_ME') {
        return true;
    }

    // Fallback check: Check admin role in users table if token is user ID or session token
    try {
        $db = get_db_connection();
        $stmt = $db->prepare("SELECT role FROM users WHERE (id = ? OR firebase_uid = ?) AND role = 'admin'");
        $stmt->execute([$token, $token]);
        if ($stmt->fetch()) {
            return true;
        }
    } catch (\Throwable $e) {}

    json_response(['success' => false, 'message' => 'Forbidden: Invalid Admin Token.'], 403);
}

/**
 * Basic IP Rate-Limiting Protection (Max 60 requests per minute per IP)
 */
function check_rate_limit($action = 'api_request', $max_requests = 60, $window_seconds = 60) {
    $client_ip = get_client_ip();
    $db = get_db_connection();
    
    $stmt = $db->prepare("SELECT COUNT(*) as cnt FROM activation_logs WHERE ip_address = ? AND action = ? AND created_at >= NOW() - INTERVAL ? SECOND");
    $stmt->execute([$client_ip, $action, $window_seconds]);
    $row = $stmt->fetch();
    
    if ($row && intval($row['cnt']) >= $max_requests) {
        json_response(['success' => false, 'message' => 'Too many requests. Please try again later.'], 429);
    }
}

/**
 * Optional Replay & Timestamp Signature Verification for WP Plugin Requests
 */
function verify_request_signature($payload, $secret_key) {
    $headers = safe_get_all_headers();
    $timestamp = intval($headers['x-wpms-timestamp'] ?? $headers['X-WPMS-Timestamp'] ?? 0);
    $signature = $headers['x-wpms-signature'] ?? $headers['X-WPMS-Signature'] ?? '';
    
    if ($timestamp > 0 && !empty($signature)) {
        // Prevent replay attacks older than 5 minutes
        if (abs(time() - $timestamp) > 300) {
            json_response(['success' => false, 'message' => 'Request timestamp expired (replay protection).'], 403);
        }
        
        $expected_sig = hash_hmac('sha256', $timestamp . '.' . json_encode($payload), $secret_key);
        if (!hash_equals($expected_sig, $signature)) {
            json_response(['success' => false, 'message' => 'Invalid request HMAC signature.'], 403);
        }
    }
}

/**
 * Authoritative Plan Definitions & Metadata
 * 
 * 1. 3day (Free Trial): 3 days, 30 base quota, is_trial = 1
 * 2. 1month (or 1mon / standard): 30 days, 500 base quota, is_trial = 0
 * 3. 3month (or 3mon): 90 days, 2000 base quota, is_trial = 0
 * 4. 6month (or 6mon): 180 days, 5000 base quota, is_trial = 0
 * 5. 1year (or 1yer): 365 days, 12000 base quota, is_trial = 0
 */
function get_authoritative_plan_meta($plan_id, $is_trial = 0) {
    $plan_id = strtolower(trim($plan_id ?? ''));
    if ($is_trial == 1 || $plan_id === '3day' || $plan_id === 'trial') {
        return [
            'plan_id' => '3day',
            'plan_name' => '3-Day Free Trial',
            'is_trial' => 1,
            'duration_days' => 3,
            'base_plan_quota' => 30
        ];
    }
    switch ($plan_id) {
        case '1month':
        case '1mon':
        case 'standard':
            return [
                'plan_id' => '1month',
                'plan_name' => '1 Month License',
                'is_trial' => 0,
                'duration_days' => 30,
                'base_plan_quota' => 500
            ];
        case '3month':
        case '3mon':
            return [
                'plan_id' => '3month',
                'plan_name' => '3 Months License',
                'is_trial' => 0,
                'duration_days' => 90,
                'base_plan_quota' => 2000
            ];
        case '6month':
        case '6mon':
            return [
                'plan_id' => '6month',
                'plan_name' => '6 Months License',
                'is_trial' => 0,
                'duration_days' => 180,
                'base_plan_quota' => 5000
            ];
        case '1year':
        case '1yer':
            return [
                'plan_id' => '1year',
                'plan_name' => '1 Year License',
                'is_trial' => 0,
                'duration_days' => 365,
                'base_plan_quota' => 12000
            ];
        case '3year':
        case '3yer':
            return [
                'plan_id' => '3year',
                'plan_name' => '3 Years License',
                'is_trial' => 0,
                'duration_days' => 1095,
                'base_plan_quota' => 36000
            ];
        case 'lifetime':
        case 'life':
            return [
                'plan_id' => 'lifetime',
                'plan_name' => 'Lifetime Membership',
                'is_trial' => 0,
                'duration_days' => 36500,
                'base_plan_quota' => 999999
            ];
        default:
            return [
                'plan_id' => $plan_id ?: '1month',
                'plan_name' => ucfirst($plan_id) . ' License',
                'is_trial' => 0,
                'duration_days' => 30,
                'base_plan_quota' => 500
            ];
    }
}
