<?php
/**
 * WP NewsMaster - Simulated admin-ajax.php
 */

require_once __DIR__ . '/mock-wp-bootstrap.php';

// Parse incoming stdin JSON for Node.js Express proxy compatibility
$input = file_get_contents('php://stdin');
if (!empty($input)) {
    $decoded = json_decode($input, true);
    if (is_array($decoded)) {
        $_POST = array_merge($_POST, $decoded);
        $_GET = array_merge($_GET, $decoded);
        $_REQUEST = array_merge($_REQUEST, $decoded);
    }
}

// Load active plugin
$plugin_entry = ABSPATH . 'wp-content/plugins/ai-news-auto-publisher/wp-newsmaster.php';
if ( file_exists( $plugin_entry ) ) {
    require_once $plugin_entry;
    // Trigger core hooks to initialize classes and register AJAX handlers
    do_action( 'plugins_loaded' );
    do_action( 'admin_init' );
} else {
    header('Content-Type: application/json');
    echo json_encode([ 'success' => false, 'data' => [ 'message' => 'Active plugin entry file not found at: ' . $plugin_entry ] ]);
    exit;
}

// Capture requested AJAX action
$action = isset($_POST['action']) ? $_POST['action'] : (isset($_GET['action']) ? $_GET['action'] : '');
if (empty($action)) {
    header('Content-Type: application/json');
    echo json_encode([ 'success' => false, 'data' => [ 'message' => 'No AJAX action specified.' ] ]);
    exit;
}

$tag = 'wp_ajax_' . $action;
global $wp_actions;

if ( isset( $wp_actions[$tag] ) ) {
    // Run callbacks
    foreach ( $wp_actions[$tag] as $callback ) {
        if ( is_array( $callback ) ) {
            $class_or_obj = $callback[0];
            $method = $callback[1];
            if ( is_string( $class_or_obj ) ) {
                $class_or_obj::$method();
            } else {
                $class_or_obj->$method();
            }
        } else {
            $callback();
        }
    }
} else {
    header('Content-Type: application/json');
    echo json_encode([ 'success' => false, 'data' => [ 'message' => 'AJAX action ' . $action . ' is not registered in the plugin.' ] ]);
    exit;
}
